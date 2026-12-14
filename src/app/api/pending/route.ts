import { NextResponse } from "next/server";
import {
  getRepoConfig,
  githubApi,
  isValidGitHubHandle,
  sanitizeTextInput,
  slugifyTiboName,
} from "@/lib/github";
import { TIBOS } from "@/lib/tibos";
import type { PendingTibo, Tibo } from "@/types/tibo";

export const revalidate = 120;

interface PullRequestItem {
  number: number;
  title: string;
  html_url: string;
  created_at: string;
  head: {
    ref: string;
    repo?: { full_name?: string } | null;
  };
}

export async function GET() {
  const cfg = getRepoConfig();
  if (!cfg) {
    return NextResponse.json(
      { pending: [] },
      {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
        },
      }
    );
  }

  const openPrPromise = githubApi<PullRequestItem[]>(
    `/repos/${cfg.owner}/${cfg.repo}/pulls?state=open&base=${encodeURIComponent(cfg.baseBranch)}&sort=created&direction=desc&per_page=100`,
    cfg.token,
    { next: { revalidate: 120 } }
  );

  const stagingCatalogPromise =
    cfg.baseBranch !== "main"
      ? githubApi<{ content?: string }>(
          `/repos/${cfg.owner}/${cfg.repo}/contents/src/data/tibos.json?ref=${encodeURIComponent(cfg.baseBranch)}`,
          cfg.token,
          { next: { revalidate: 120 } }
        )
      : Promise.resolve(null);

  const [res, stagingRes] = await Promise.all([openPrPromise, stagingCatalogPromise]);

  const expectedRepoFullName = `${cfg.owner}/${cfg.repo}`.toLowerCase();
  const prUrlPrefix = `https://github.com/${cfg.owner}/${cfg.repo}/pull/`;
  const liveSlugs = new Set(TIBOS.map((t) => t.slug));
  const seenSlugs = new Set<string>();
  const pending: PendingTibo[] = [];

  // 1. Approved entries already merged to staging, queued for next batch release
  if (stagingRes?.ok && stagingRes.data?.content) {
    try {
      const parsed = JSON.parse(
        Buffer.from(stagingRes.data.content, "base64").toString("utf8")
      );
      if (Array.isArray(parsed)) {
        for (const item of parsed as Tibo[]) {
          if (
            item &&
            typeof item.slug === "string" &&
            !liveSlugs.has(item.slug) &&
            !seenSlugs.has(item.slug)
          ) {
            seenSlugs.add(item.slug);
            const safeName = sanitizeTextInput(String(item.name ?? "")).slice(0, 28) || "Queued Tibo";
            const safeContributor =
              typeof item.contributor === "string" && isValidGitHubHandle(item.contributor)
                ? item.contributor
                : "community";
            pending.push({
              id: `queued-${item.slug}`,
              name: safeName,
              slug: item.slug,
              contributor: safeContributor,
              prUrl: `https://github.com/${cfg.owner}/${cfg.repo}/blob/${encodeURIComponent(cfg.baseBranch)}/public/tibos/${encodeURIComponent(item.slug)}.webp`,
              status: "queued",
            });
          }
        }
      }
    } catch {
      // ignore malformed staging catalog
    }
  }

  // 2. Open PRs awaiting review
  if (res.ok && Array.isArray(res.data)) {
    for (const pr of res.data) {
      const sameOriginBranch =
        pr.head?.repo?.full_name?.toLowerCase() === expectedRepoFullName;
      const validBranch = pr.head?.ref?.startsWith("tibo/") ?? false;
      const match = /^Add Tibo:\s*(.+?)\s*\(@([^)]+)\)$/.exec(pr.title);
      const validUrl =
        typeof pr.html_url === "string" && pr.html_url.startsWith(prUrlPrefix);
      if (!sameOriginBranch || !validBranch || !match || !validUrl) continue;

      const name = sanitizeTextInput(match[1]).slice(0, 28) || "Pending Tibo";
      const slug = slugifyTiboName(name) || `pr-${pr.number}`;
      if (liveSlugs.has(slug) || seenSlugs.has(slug)) continue;
      seenSlugs.add(slug);

      const rawUser = match[2].trim();
      const contributor = isValidGitHubHandle(rawUser) ? rawUser : "community";
      pending.push({
        id: `pr-${pr.number}`,
        name,
        slug,
        contributor,
        prUrl: pr.html_url,
        prNumber: pr.number,
        createdAt: pr.created_at,
        status: "waiting",
      });
    }
  }

  return NextResponse.json(
    { pending },
    {
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
      },
    }
  );
}
