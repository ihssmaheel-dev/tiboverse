import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { getSessionUser } from "@/lib/auth";
import {
  RESERVED_SLUGS,
  escapeGitHubMarkdown,
  getBlockedGitHubHandles,
  getRepoConfig,
  githubApi,
  isAdminSubmitter,
  isSameOriginRequest,
  isValidGitHubHandle,
  isValidWebpBuffer,
  normalizeTiboNameKey,
  sanitizeTextInput,
  slugifyTiboName,
  validateTiboDescription,
  validateTiboName,
} from "@/lib/github";
import {
  acquireInFlightLock,
  checkRateLimit,
  getClientIp,
  releaseInFlightLock,
  verifyTurnstileToken,
} from "@/lib/rate-limit";
import type { Tibo } from "@/types/tibo";

const MAX_IMAGE_BYTES = 500 * 1024; // 500 KB upload limit
const MAX_REQUEST_BYTES = 768 * 1024; // Reject oversized multipart bodies early
const MAX_OPEN_PRS_PER_USER = 2;
const MAX_DAILY_SUBMISSIONS_PER_USER = 3;
const MAX_GLOBAL_OPEN_PRS = 50;
const MAX_RECENT_REJECTED_PRS = 3;
const DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;
const COOLDOWN_MS = 45_000;
const IP_WINDOW_MS = 10 * 60 * 1000;
const IP_MAX_SUBMISSIONS = 10;

interface PrSummary {
  title: string;
  created_at: string;
  updated_at?: string;
  merged_at?: string | null;
  head: {
    ref: string;
    repo?: { full_name?: string } | null;
  };
}

function noStoreError(error: string, status: number) {
  return NextResponse.json(
    { error },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return noStoreError("Forbidden origin.", 403);
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    return noStoreError("Request payload is too large.", 413);
  }

  const user = await getSessionUser();
  if (!user || !isValidGitHubHandle(user.login)) {
    return noStoreError("Please sign in with GitHub before submitting a Tibo.", 401);
  }

  const normalizedLogin = user.login.toLowerCase();
  if (getBlockedGitHubHandles().has(normalizedLogin)) {
    return noStoreError("This GitHub account is not permitted to submit.", 403);
  }

  const repoCfg = getRepoConfig();
  if (!repoCfg) {
    console.error("submit-tibo: Missing GITHUB_REPO or GITHUB_REPO_TOKEN.");
    return noStoreError("Submissions are temporarily unavailable.", 503);
  }

  const ip = getClientIp(request);
  const isBypassedAdmin = isAdminSubmitter(user.login, repoCfg.owner);

  if (!isBypassedAdmin) {
    const ipLimit = await checkRateLimit(
      `submit:ip:${ip}`,
      IP_MAX_SUBMISSIONS,
      IP_WINDOW_MS
    );
    if (!ipLimit.allowed) {
      return noStoreError(
        `Too many submissions from this network. Please wait ${ipLimit.retryAfterSec}s.`,
        429
      );
    }

    const userCooldown = await checkRateLimit(
      `submit:user:${normalizedLogin}`,
      1,
      COOLDOWN_MS
    );
    if (!userCooldown.allowed) {
      return noStoreError(
        `Please wait ${userCooldown.retryAfterSec}s before submitting another Tibo.`,
        429
      );
    }
  }

  const lockAcquired = await acquireInFlightLock(`submit:${normalizedLogin}`, 30_000);
  if (!lockAcquired) {
    return noStoreError("A submission is already in progress for your account.", 429);
  }

  try {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return noStoreError("Invalid form payload.", 400);
    }

    const turnstileField = form.get("cf-turnstile-response");
    const turnstileToken =
      typeof turnstileField === "string"
        ? turnstileField
        : request.headers.get("x-turnstile-token");
    if (
      !(await verifyTurnstileToken(
        turnstileToken,
        ip,
        "submit_tibo",
        request.nextUrl.hostname
      ))
    ) {
      return noStoreError("Verification check failed. Please try again.", 400);
    }

    const rawName = form.get("name");
    const rawDescription = form.get("description");
    const file = form.get("image");

    if (typeof rawName !== "string" || typeof rawDescription !== "string") {
      return noStoreError("Invalid text fields.", 400);
    }

    const name = sanitizeTextInput(rawName);
    const description = sanitizeTextInput(rawDescription);

    const nameError = validateTiboName(name);
    if (nameError) {
      return noStoreError(nameError, 400);
    }
    const descriptionError = validateTiboDescription(description);
    if (descriptionError) {
      return noStoreError(descriptionError, 400);
    }
    if (!(file instanceof File)) {
      return noStoreError("Please attach a 1:1 WebP image.", 400);
    }
    if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
      return noStoreError("Image must be under 500 KB.", 400);
    }

    const rawBuf = Buffer.from(await file.arrayBuffer());
    if (!isValidWebpBuffer(rawBuf)) {
      return noStoreError("Uploaded image must be a valid WebP file.", 400);
    }

    // Decode with strict pixel bounds, reject animated WebP, flatten alpha, strip metadata, re-encode 640x640
    let cleanWebpBuf: Buffer;
    try {
      const meta = await sharp(rawBuf, {
        limitInputPixels: 4096 * 4096,
      }).metadata();
      if (
        meta.format !== "webp" ||
        (meta.pages && meta.pages > 1) ||
        !meta.width ||
        !meta.height ||
        meta.width < 128 ||
        meta.height < 128 ||
        meta.width > 4096 ||
        meta.height > 4096
      ) {
        return noStoreError(
          "Image must be a static WebP between 128px and 4096px.",
          400
        );
      }
      cleanWebpBuf = await sharp(rawBuf, { limitInputPixels: 4096 * 4096 })
        .rotate()
        .flatten({ background: "#EFECE5" })
        .resize(640, 640, { fit: "cover" })
        .webp({ quality: 88 })
        .toBuffer();
    } catch {
      return noStoreError("Uploaded file could not be decoded as a valid image.", 400);
    }

    const baseSlug = slugifyTiboName(name);
    if (baseSlug.length < 2 || RESERVED_SLUGS.has(baseSlug)) {
      return noStoreError("Please choose a different Tibo name.", 400);
    }

    const { owner, repo, token, baseBranch } = repoCfg;
    const expectedRepoFullName = `${owner}/${repo}`.toLowerCase();

    // 1. Fail-closed check of open PRs on GitHub (global cap, per-user cap, durable cooldown, pending slugs/names)
    const openPrsRes = await githubApi<PrSummary[]>(
      `/repos/${owner}/${repo}/pulls?state=open&sort=created&direction=desc&per_page=100`,
      token
    );
    if (!openPrsRes.ok || !Array.isArray(openPrsRes.data)) {
      console.error("submit-tibo: Failed to query open PRs:", openPrsRes.status);
      return noStoreError("Could not verify submission queue. Please try again.", 502);
    }

    const pendingSlugs = new Set<string>();
    const pendingNameKeys = new Set<string>();
    const userTagLower = `(@${normalizedLogin})`;
    const nowMs = Date.now();
    const cutoff24h = nowMs - DAILY_WINDOW_MS;
    const userRecentCreatedMs: number[] = [];
    const seenUserPrRefs = new Set<string>();
    let userOpenCount = 0;
    let totalTiboOpenCount = 0;
    let latestUserPrMs = 0;

    for (const pr of openPrsRes.data) {
      const sameOriginBranch =
        pr.head?.repo?.full_name?.toLowerCase() === expectedRepoFullName;
      const refMatch = /^tibo\/(.+?)-\d+(?:-[a-f0-9]+)?$/.exec(pr.head?.ref ?? "");
      if (!sameOriginBranch || !refMatch) continue;

      totalTiboOpenCount += 1;
      if (refMatch[1]) pendingSlugs.add(refMatch[1]);

      const titleMatch = /^Add Tibo:\s*(.+?)\s*\(@([^)]+)\)$/.exec(pr.title);
      if (titleMatch?.[1]) {
        pendingNameKeys.add(normalizeTiboNameKey(titleMatch[1]));
      }

      if (pr.title.toLowerCase().endsWith(userTagLower)) {
        userOpenCount += 1;
        seenUserPrRefs.add(pr.head.ref);
        const createdMs = Date.parse(pr.created_at);
        if (Number.isFinite(createdMs)) {
          if (createdMs > latestUserPrMs) latestUserPrMs = createdMs;
          if (createdMs >= cutoff24h) userRecentCreatedMs.push(createdMs);
        }
      }
    }

    if (totalTiboOpenCount >= MAX_GLOBAL_OPEN_PRS) {
      return noStoreError(
        "The review queue is currently full. Please try again once pending Tibos are reviewed.",
        429
      );
    }

    if (!isBypassedAdmin) {
      if (userOpenCount >= MAX_OPEN_PRS_PER_USER) {
        return noStoreError(
          `You already have ${MAX_OPEN_PRS_PER_USER} Tibos waiting for approval.`,
          429
        );
      }
      if (latestUserPrMs > 0 && nowMs - latestUserPrMs < COOLDOWN_MS) {
        const waitSec = Math.ceil((COOLDOWN_MS - (nowMs - latestUserPrMs)) / 1000);
        return noStoreError(
          `Please wait ${waitSec}s before submitting another Tibo.`,
          429
        );
      }

      // 2. Enforce 3 submissions per 24h per user + check rapid rejected-PR spam
      const closedPrsRes = await githubApi<PrSummary[]>(
        `/repos/${owner}/${repo}/pulls?state=closed&sort=updated&direction=desc&per_page=100`,
        token
      );
      if (!closedPrsRes.ok || !Array.isArray(closedPrsRes.data)) {
        console.error("submit-tibo: Failed to query closed PRs:", closedPrsRes.status);
        return noStoreError("Could not verify daily submission quota. Please try again.", 502);
      }

      let rejectedRecent = 0;
      for (const pr of closedPrsRes.data) {
        const sameOriginBranch =
          pr.head?.repo?.full_name?.toLowerCase() === expectedRepoFullName;
        if (
          !sameOriginBranch ||
          !pr.head?.ref?.startsWith("tibo/") ||
          !pr.title.toLowerCase().endsWith(userTagLower)
        ) {
          continue;
        }

        const prRef = pr.head?.ref ?? "";
        if (seenUserPrRefs.has(prRef)) continue;
        seenUserPrRefs.add(prRef);

        const createdMs = Date.parse(pr.created_at);
        if (Number.isFinite(createdMs) && createdMs >= cutoff24h) {
          userRecentCreatedMs.push(createdMs);
        }

        const isSelfWithdrawn = pr.title.toLowerCase().startsWith("[withdrawn]");
        if (pr.merged_at === null && !isSelfWithdrawn) {
          const updatedMs = Date.parse(pr.updated_at ?? pr.created_at);
          if (Number.isFinite(updatedMs) && updatedMs >= cutoff24h) {
            rejectedRecent += 1;
          }
        }
      }

      if (rejectedRecent >= MAX_RECENT_REJECTED_PRS) {
        return noStoreError(
          "Your recent submissions were not approved. Please try again tomorrow.",
          429
        );
      }

      if (userRecentCreatedMs.length >= MAX_DAILY_SUBMISSIONS_PER_USER) {
        userRecentCreatedMs.sort((a, b) => b - a);
        const nthMostRecentMs = userRecentCreatedMs[MAX_DAILY_SUBMISSIONS_PER_USER - 1];
        const remainingMs = Math.max(60_000, nthMostRecentMs + DAILY_WINDOW_MS - nowMs);
        const remainingHours = Math.ceil(remainingMs / (60 * 60 * 1000));
        return noStoreError(
          `Daily limit reached (${MAX_DAILY_SUBMISSIONS_PER_USER} submissions per 24 hours). Try again in ~${remainingHours}h.`,
          429
        );
      }
    }

    // 2. Fetch base branch SHA
    const refRes = await githubApi<{ object?: { sha: string } }>(
      `/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(baseBranch)}`,
      token
    );
    const baseSha = refRes.data?.object?.sha;
    if (!refRes.ok || !baseSha) {
      return noStoreError("Failed to read repository base branch.", 502);
    }

    // 3. Read current src/data/tibos.json and any uncompiled submissions on baseBranch
    const [jsonRes, submissionsDirRes] = await Promise.all([
      githubApi<{ content?: string }>(
        `/repos/${owner}/${repo}/contents/src/data/tibos.json?ref=${encodeURIComponent(baseBranch)}`,
        token
      ),
      githubApi<Array<{ name?: string }>>(
        `/repos/${owner}/${repo}/contents/src/data/submissions?ref=${encodeURIComponent(baseBranch)}`,
        token
      ),
    ]);
    if (!jsonRes.ok || !jsonRes.data?.content) {
      return noStoreError("Failed to read catalog from repository.", 502);
    }

    let existingTibos: Tibo[];
    try {
      const parsed = JSON.parse(
        Buffer.from(jsonRes.data.content, "base64").toString("utf8")
      );
      if (!Array.isArray(parsed)) throw new Error("Expected array");
      existingTibos = parsed as Tibo[];
    } catch {
      return noStoreError("Repository catalog is malformed.", 502);
    }

    // Reject duplicate display names across live and pending Tibos
    const requestedNameKey = normalizeTiboNameKey(name);
    const liveNameKeys = new Set(existingTibos.map((t) => normalizeTiboNameKey(t.name)));
    if (
      requestedNameKey.length < 2 ||
      liveNameKeys.has(requestedNameKey) ||
      pendingNameKeys.has(requestedNameKey)
    ) {
      return noStoreError(
        "A Tibo with this name already exists or is waiting for approval.",
        409
      );
    }

    const uncompiledSlugs: string[] = [];
    if (submissionsDirRes.ok && Array.isArray(submissionsDirRes.data)) {
      for (const item of submissionsDirRes.data) {
        if (typeof item?.name === "string" && item.name.endsWith(".json")) {
          uncompiledSlugs.push(item.name.slice(0, -5));
        }
      }
    }

    const existingSlugs = new Set([
      ...existingTibos.map((t) => t.slug),
      ...uncompiledSlugs,
      ...pendingSlugs,
    ]);
    let slug = baseSlug;
    let suffix = 2;
    while (existingSlugs.has(slug) || RESERVED_SLUGS.has(slug)) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const submissionRecord = {
      slug,
      name,
      description,
      image: `/tibos/${slug}.webp`,
      contributor: user.login,
      submittedAt: new Date().toISOString(),
    };
    const branchRand = crypto.randomBytes(3).toString("hex");
    const branchName = `tibo/${slug}-${Date.now()}-${branchRand}`;

    const cleanupBranch = async () => {
      await githubApi(
        `/repos/${owner}/${repo}/git/refs/heads/${encodeURIComponent(branchName)}`,
        token,
        { method: "DELETE" }
      ).catch(() => {});
    };

    const githubWriteError = (status: number, fallback: string) => {
      console.error(`submit-tibo GitHub error (${status}): ${fallback}`);
      return noStoreError(fallback, 502);
    };

    // 4. Create new branch
    const createBranchRes = await githubApi(
      `/repos/${owner}/${repo}/git/refs`,
      token,
      {
        method: "POST",
        body: JSON.stringify({
          ref: `refs/heads/${branchName}`,
          sha: baseSha,
        }),
      }
    );
    if (!createBranchRes.ok) {
      return githubWriteError(
        createBranchRes.status,
        "Could not create submission branch on GitHub."
      );
    }

    // 5. Commit sanitized WebP image
    const imgCommitRes = await githubApi(
      `/repos/${owner}/${repo}/contents/public/tibos/${slug}.webp`,
      token,
      {
        method: "PUT",
        body: JSON.stringify({
          message: `Add ${name} image by @${user.login}`,
          content: cleanWebpBuf.toString("base64"),
          branch: branchName,
        }),
      }
    );
    if (!imgCommitRes.ok) {
      await cleanupBranch();
      return githubWriteError(
        imgCommitRes.status,
        "Could not commit Tibo image to branch."
      );
    }

    // 6. Commit standalone submission metadata (compiled to tibos.json by GitHub Action on merge)
    const submissionCommitRes = await githubApi(
      `/repos/${owner}/${repo}/contents/src/data/submissions/${slug}.json`,
      token,
      {
        method: "PUT",
        body: JSON.stringify({
          message: `Register ${name} by @${user.login}`,
          content: Buffer.from(
            JSON.stringify(submissionRecord, null, 2) + "\n",
            "utf8"
          ).toString("base64"),
          branch: branchName,
        }),
      }
    );
    if (!submissionCommitRes.ok) {
      await cleanupBranch();
      return githubWriteError(
        submissionCommitRes.status,
        "Could not save submission metadata on branch. Please try again."
      );
    }

    // 7. Open Pull Request with Markdown-escaped fields
    const prBody = [
      `### New Tibo Submission`,
      `- **Name:** ${escapeGitHubMarkdown(name)}`,
      `- **Description:** ${escapeGitHubMarkdown(description)}`,
      `- **Submitted by:** @${user.login}`,
      `- **File:** \`public/tibos/${slug}.webp\``,
      ``,
      `Inspect \`public/tibos/${slug}.webp\` in **Files changed** to verify the beige wall, black T-shirt, head tilt, and smile before merging into \`${baseBranch}\`.`,
    ].join("\n");

    const prRes = await githubApi<{ html_url?: string; number?: number }>(
      `/repos/${owner}/${repo}/pulls`,
      token,
      {
        method: "POST",
        body: JSON.stringify({
          title: `Add Tibo: ${name} (@${user.login})`,
          head: branchName,
          base: baseBranch,
          body: prBody,
        }),
      }
    );

    const expectedPrPrefix = `https://github.com/${owner}/${repo}/pull/`;
    if (!prRes.ok || !prRes.data?.html_url?.startsWith(expectedPrPrefix)) {
      await cleanupBranch();
      return githubWriteError(
        prRes.status,
        "Failed to open Pull Request on GitHub."
      );
    }

    // Best-effort label attachment (ignore errors if label doesn't exist)
    if (prRes.data.number) {
      await githubApi(
        `/repos/${owner}/${repo}/issues/${prRes.data.number}/labels`,
        token,
        {
          method: "POST",
          body: JSON.stringify({ labels: ["tibo-submission"] }),
        }
      ).catch(() => {});
    }

    return NextResponse.json(
      {
        status: "pending",
        slug,
        name,
        contributor: user.login,
        prUrl: prRes.data.html_url,
        prNumber: prRes.data.number,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } finally {
    await releaseInFlightLock(`submit:${normalizedLogin}`);
  }
}
