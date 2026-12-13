import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { getSessionUser } from "@/lib/auth";
import {
  RESERVED_SLUGS,
  getRepoConfig,
  githubApi,
  isSameOriginRequest,
  isValidGitHubHandle,
  isValidWebpBuffer,
  sanitizeTextInput,
  slugifyTiboName,
} from "@/lib/github";
import type { Tibo } from "@/types/tibo";

const MAX_IMAGE_BYTES = 500 * 1024; // 500 KB upload limit
const MAX_OPEN_PRS_PER_USER = 3;
const COOLDOWN_MS = 45_000;

const lastSubmitByUser = new Map<string, number>();

interface OpenPrSummary {
  title: string;
  head: { ref: string };
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: "Forbidden origin." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const user = await getSessionUser();
  if (!user || !isValidGitHubHandle(user.login)) {
    return NextResponse.json(
      { error: "Please sign in with GitHub before submitting a Tibo." },
      { status: 401 }
    );
  }

  const repoCfg = getRepoConfig();
  if (!repoCfg) {
    return NextResponse.json(
      {
        error:
          "Repository submission is not configured yet (set GITHUB_REPO and GITHUB_REPO_TOKEN).",
      },
      { status: 503 }
    );
  }

  // Per-instance cooldown check (prune stale entries if map grows)
  const now = Date.now();
  if (lastSubmitByUser.size > 500) {
    for (const [k, ts] of lastSubmitByUser) {
      if (now - ts >= COOLDOWN_MS) lastSubmitByUser.delete(k);
    }
  }
  const lastAt = lastSubmitByUser.get(user.login) ?? 0;
  if (now - lastAt < COOLDOWN_MS) {
    const waitSec = Math.ceil((COOLDOWN_MS - (now - lastAt)) / 1000);
    return NextResponse.json(
      { error: `Please wait ${waitSec}s before submitting another Tibo.` },
      { status: 429 }
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form payload." }, { status: 400 });
  }

  const rawName = form.get("name");
  const rawDescription = form.get("description");
  const rawVariationNote = form.get("variationNote");
  const file = form.get("image");

  if (
    typeof rawName !== "string" ||
    typeof rawDescription !== "string" ||
    typeof rawVariationNote !== "string"
  ) {
    return NextResponse.json(
      { error: "Invalid text fields." },
      { status: 400 }
    );
  }

  const name = sanitizeTextInput(rawName);
  const description = sanitizeTextInput(rawDescription);
  const variationNote = sanitizeTextInput(rawVariationNote);

  if (name.length < 2 || name.length > 28) {
    return NextResponse.json(
      { error: "Tibo name must be between 2 and 28 characters." },
      { status: 400 }
    );
  }
  if (description.length < 4 || description.length > 80) {
    return NextResponse.json(
      { error: "Description must be between 4 and 80 characters." },
      { status: 400 }
    );
  }
  if (variationNote.length < 2 || variationNote.length > 36) {
    return NextResponse.json(
      { error: "Variation must be between 2 and 36 characters." },
      { status: 400 }
    );
  }
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Please attach a 1:1 WebP image." },
      { status: 400 }
    );
  }
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "Image must be under 500 KB." },
      { status: 400 }
    );
  }

  const rawBuf = Buffer.from(await file.arrayBuffer());
  if (!isValidWebpBuffer(rawBuf)) {
    return NextResponse.json(
      { error: "Uploaded image must be a valid WebP file." },
      { status: 400 }
    );
  }

  // Decode, validate bounds (prevent decompression bombs), strip EXIF/metadata, and re-encode 640x640 WebP
  let cleanWebpBuf: Buffer;
  try {
    const meta = await sharp(rawBuf, { limitInputPixels: 4096 * 4096 }).metadata();
    if (
      meta.format !== "webp" ||
      !meta.width ||
      !meta.height ||
      meta.width < 128 ||
      meta.height < 128 ||
      meta.width > 4096 ||
      meta.height > 4096
    ) {
      return NextResponse.json(
        { error: "Image dimensions must be between 128px and 4096px." },
        { status: 400 }
      );
    }
    cleanWebpBuf = await sharp(rawBuf)
      .rotate()
      .resize(640, 640, { fit: "cover" })
      .webp({ quality: 88 })
      .toBuffer();
  } catch {
    return NextResponse.json(
      { error: "Uploaded file could not be decoded as a valid image." },
      { status: 400 }
    );
  }

  const baseSlug = slugifyTiboName(name);
  if (baseSlug.length < 2 || RESERVED_SLUGS.has(baseSlug)) {
    return NextResponse.json(
      { error: "Please choose a different Tibo name." },
      { status: 400 }
    );
  }

  const { owner, repo, token, baseBranch } = repoCfg;

  // Enforce per-user open PR limit on GitHub and collect pending slugs to avoid file collisions
  const pendingSlugs = new Set<string>();
  const openPrsRes = await githubApi<OpenPrSummary[]>(
    `/repos/${owner}/${repo}/pulls?state=open&per_page=100`,
    token
  );
  if (openPrsRes.ok && Array.isArray(openPrsRes.data)) {
    const userTag = `(@${user.login})`;
    let userOpenCount = 0;
    for (const pr of openPrsRes.data) {
      if (pr.title.endsWith(userTag)) userOpenCount++;
      const refMatch = /^tibo\/(.+)-\d+$/.exec(pr.head?.ref ?? "");
      if (refMatch?.[1]) pendingSlugs.add(refMatch[1]);
    }
    if (userOpenCount >= MAX_OPEN_PRS_PER_USER) {
      return NextResponse.json(
        {
          error: `You already have ${MAX_OPEN_PRS_PER_USER} Tibos waiting for approval.`,
        },
        { status: 429 }
      );
    }
  }

  // 1. Fetch base branch SHA
  const refRes = await githubApi<{ object?: { sha: string } }>(
    `/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(baseBranch)}`,
    token
  );
  const baseSha = refRes.data?.object?.sha;
  if (!refRes.ok || !baseSha) {
    return NextResponse.json(
      { error: "Failed to read repository base branch." },
      { status: 502 }
    );
  }

  // 2. Read current src/data/tibos.json from base branch
  const jsonRes = await githubApi<{ content?: string; sha?: string }>(
    `/repos/${owner}/${repo}/contents/src/data/tibos.json?ref=${encodeURIComponent(baseBranch)}`,
    token
  );
  if (!jsonRes.ok || !jsonRes.data?.content || !jsonRes.data?.sha) {
    return NextResponse.json(
      { error: "Failed to read tibos.json from repository." },
      { status: 502 }
    );
  }

  let existingTibos: Tibo[];
  try {
    const parsed = JSON.parse(
      Buffer.from(jsonRes.data.content, "base64").toString("utf8")
    );
    if (!Array.isArray(parsed)) throw new Error("Expected array");
    existingTibos = parsed as Tibo[];
  } catch {
    return NextResponse.json(
      { error: "Repository tibos.json is malformed." },
      { status: 502 }
    );
  }

  const existingSlugs = new Set([
    ...existingTibos.map((t) => t.slug),
    ...pendingSlugs,
  ]);
  let slug = baseSlug;
  let suffix = 2;
  while (existingSlugs.has(slug) || RESERVED_SLUGS.has(slug)) {
    slug = `${baseSlug}-${suffix++}`;
  }

  const nextId =
    existingTibos.reduce((max, t) => (t.id > max ? t.id : max), 0) + 1;

  const newEntry: Tibo = {
    id: nextId,
    slug,
    name,
    description,
    variationNote,
    image: `/tibos/${slug}.webp`,
    contributor: user.login,
  };

  const updatedTibos = [...existingTibos, newEntry];
  const branchName = `tibo/${slug}-${Date.now()}`;

  const cleanupBranch = async () => {
    await githubApi(
      `/repos/${owner}/${repo}/git/refs/heads/${encodeURIComponent(branchName)}`,
      token,
      { method: "DELETE" }
    ).catch(() => {});
  };

  const githubWriteError = (status: number, fallback: string) => {
    const msg =
      status === 401 || status === 403
        ? "Submission token lacks GitHub write permission (403). Enable Contents (Read & write) and Pull requests (Read & write) on GITHUB_REPO_TOKEN."
        : fallback;
    return NextResponse.json({ error: msg }, { status: 502 });
  };

  // 3. Create new branch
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

  // 4. Commit sanitized WebP image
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

  // 5. Commit updated tibos.json
  const jsonCommitRes = await githubApi(
    `/repos/${owner}/${repo}/contents/src/data/tibos.json`,
    token,
    {
      method: "PUT",
      body: JSON.stringify({
        message: `Register #${String(nextId).padStart(3, "0")} ${name} by @${user.login}`,
        content: Buffer.from(
          JSON.stringify(updatedTibos, null, 2) + "\n",
          "utf8"
        ).toString("base64"),
        sha: jsonRes.data.sha,
        branch: branchName,
      }),
    }
  );
  if (!jsonCommitRes.ok) {
    await cleanupBranch();
    return githubWriteError(
      jsonCommitRes.status,
      "Could not update tibos.json on branch."
    );
  }

  // 6. Open Pull Request
  const prBody = [
    `### New Tibo Submission`,
    `- **Name:** ${name}`,
    `- **Variation:** ${variationNote}`,
    `- **Description:** ${description}`,
    `- **Submitted by:** @${user.login}`,
    `- **File:** \`public/tibos/${slug}.webp\``,
    ``,
    `Check the Vercel preview deployment to verify the beige wall, black T-shirt, head tilt, and smile before merging.`,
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

  lastSubmitByUser.set(user.login, now);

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
}
