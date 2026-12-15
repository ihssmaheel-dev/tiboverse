import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  getBlockedGitHubHandles,
  getRepoConfig,
  githubApi,
  isSameOriginRequest,
  isValidGitHubHandle,
} from "@/lib/github";
import {
  acquireInFlightLock,
  checkRateLimit,
  releaseInFlightLock,
} from "@/lib/rate-limit";

interface PullDetail {
  number: number;
  state: string;
  title: string;
  base?: { ref?: string };
  head?: {
    ref?: string;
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

  const user = await getSessionUser();
  if (!user || !isValidGitHubHandle(user.login)) {
    return noStoreError("Please sign in with GitHub.", 401);
  }

  const normalizedLogin = user.login.toLowerCase();
  if (getBlockedGitHubHandles().has(normalizedLogin)) {
    return noStoreError("This GitHub account is not permitted.", 403);
  }

  const repoCfg = getRepoConfig();
  if (!repoCfg) {
    return noStoreError("Withdrawals are temporarily unavailable.", 503);
  }

  const rate = await checkRateLimit(`withdraw:user:${normalizedLogin}`, 15, 10 * 60_000);
  if (!rate.allowed) {
    return noStoreError(
      `Too many withdrawal requests. Please wait ${rate.retryAfterSec}s.`,
      429
    );
  }

  let body: { prNumber?: unknown };
  try {
    body = (await request.json()) as { prNumber?: unknown };
  } catch {
    return noStoreError("Invalid request body.", 400);
  }

  const prNumber = Number(body?.prNumber);
  if (!Number.isInteger(prNumber) || prNumber <= 0 || prNumber > 10_000_000) {
    return noStoreError("Invalid submission reference.", 400);
  }

  const lockKey = `withdraw:${normalizedLogin}:${prNumber}`;
  const locked = await acquireInFlightLock(lockKey, 15_000);
  if (!locked) {
    return noStoreError("Withdrawal already in progress.", 429);
  }

  try {
    const { owner, repo, token, baseBranch } = repoCfg;
    const expectedRepoFullName = `${owner}/${repo}`.toLowerCase();

    const prRes = await githubApi<PullDetail>(
      `/repos/${owner}/${repo}/pulls/${prNumber}`,
      token
    );
    if (!prRes.ok || !prRes.data?.number) {
      return noStoreError("Submission could not be found.", 404);
    }

    const pr = prRes.data;
    const sameOriginBranch =
      pr.head?.repo?.full_name?.toLowerCase() === expectedRepoFullName;
    const refMatch = /^tibo\/(.+?)-\d+(?:-[a-f0-9]+)?$/.exec(pr.head?.ref ?? "");
    if (!sameOriginBranch || !refMatch || pr.base?.ref !== baseBranch) {
      return noStoreError("This Pull Request cannot be withdrawn here.", 403);
    }

    if (pr.state !== "open") {
      return noStoreError("This submission is no longer pending.", 409);
    }

    const expectedAuthorTag = `(@${normalizedLogin})`;
    if (!pr.title.toLowerCase().endsWith(expectedAuthorTag)) {
      return noStoreError(
        "You can only withdraw your own pending submissions.",
        403
      );
    }

    const withdrawnTitle = pr.title.toLowerCase().startsWith("[withdrawn]")
      ? pr.title
      : `[Withdrawn] ${pr.title}`;

    const closeRes = await githubApi(
      `/repos/${owner}/${repo}/pulls/${prNumber}`,
      token,
      {
        method: "PATCH",
        body: JSON.stringify({
          title: withdrawnTitle,
          state: "closed",
        }),
      }
    );

    if (!closeRes.ok) {
      console.error("withdraw-tibo: Failed to close PR:", closeRes.status);
      return noStoreError("Could not withdraw submission on GitHub.", 502);
    }

    const headRef = pr.head?.ref;
    if (headRef) {
      await githubApi(
        `/repos/${owner}/${repo}/git/refs/heads/${encodeURIComponent(headRef)}`,
        token,
        { method: "DELETE" }
      );
    }

    return NextResponse.json(
      { ok: true, prNumber, slug: refMatch[1] },
      { headers: { "Cache-Control": "no-store" } }
    );
  } finally {
    await releaseInFlightLock(lockKey);
  }
}
