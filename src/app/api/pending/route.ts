import { NextResponse } from "next/server";
import {
  getRepoConfig,
  githubApi,
  isValidGitHubHandle,
  sanitizeTextInput,
  slugifyTiboName,
} from "@/lib/github";
import type { PendingTibo } from "@/types/tibo";

interface PullRequestItem {
  number: number;
  title: string;
  html_url: string;
  created_at: string;
  head: { ref: string };
}

export async function GET() {
  const cfg = getRepoConfig();
  if (!cfg) {
    return NextResponse.json({ pending: [] });
  }

  const res = await githubApi<PullRequestItem[]>(
    `/repos/${cfg.owner}/${cfg.repo}/pulls?state=open&per_page=30`,
    cfg.token,
    { next: { revalidate: 60 } }
  );

  if (!res.ok || !Array.isArray(res.data)) {
    return NextResponse.json({ pending: [] });
  }

  const prUrlPrefix = `https://github.com/${cfg.owner}/${cfg.repo}/pull/`;
  const pending: PendingTibo[] = res.data
    .filter(
      (pr) =>
        (pr.head?.ref?.startsWith("tibo/") || pr.title.startsWith("Add Tibo:")) &&
        typeof pr.html_url === "string" &&
        pr.html_url.startsWith(prUrlPrefix)
    )
    .map((pr) => {
      const match = /^Add Tibo:\s*(.+?)\s*\(@([^)]+)\)$/.exec(pr.title);
      const rawName = match?.[1] ?? pr.title.replace(/^Add Tibo:\s*/i, "");
      const name = sanitizeTextInput(rawName).slice(0, 28) || "Pending Tibo";
      const rawUser = match?.[2]?.trim() ?? "";
      const contributor = isValidGitHubHandle(rawUser) ? rawUser : "community";
      return {
        id: `pr-${pr.number}`,
        name,
        slug: slugifyTiboName(name) || `pr-${pr.number}`,
        contributor,
        prUrl: pr.html_url,
        prNumber: pr.number,
        createdAt: pr.created_at,
      };
    });

  return NextResponse.json({ pending });
}
