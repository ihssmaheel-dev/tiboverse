import type { NextRequest } from "next/server";

export interface RepoConfig {
  owner: string;
  repo: string;
  token: string;
  baseBranch: string;
}

const REPO_SEGMENT_RE = /^[a-zA-Z0-9._-]+$/;
const GITHUB_HANDLE_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

export const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "about",
  "auth",
  "favicon",
  "icon",
  "index",
  "login",
  "logout",
  "new",
  "null",
  "opengraph-image",
  "pending",
  "public",
  "robots",
  "sitemap",
  "tibo",
  "tibos",
  "undefined",
]);

/** Enforce same-origin + Sec-Fetch-Site CSRF protection on state-changing requests */
export function isSameOriginRequest(request: NextRequest): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    return false;
  }

  const originHeader = request.headers.get("origin");
  if (!originHeader) {
    return true;
  }

  try {
    const originHost = new URL(originHeader).host;
    const forwardedHost = request.headers
      .get("x-forwarded-host")
      ?.split(",")[0]
      ?.trim();
    const expectedHost =
      forwardedHost || request.headers.get("host") || request.nextUrl.host;
    return originHost === expectedHost;
  } catch {
    return false;
  }
}

export function getRepoConfig(): RepoConfig | null {
  const full = process.env.GITHUB_REPO?.trim();
  const token = process.env.GITHUB_REPO_TOKEN?.trim();
  if (!full || !token || !full.includes("/")) return null;
  const parts = full.split("/");
  if (parts.length !== 2) return null;
  const [owner, repo] = parts;
  if (!REPO_SEGMENT_RE.test(owner) || !REPO_SEGMENT_RE.test(repo)) return null;
  return {
    owner,
    repo,
    token,
    baseBranch: process.env.GITHUB_BASE_BRANCH?.trim() || "main",
  };
}

export async function githubApi<T>(
  path: string,
  token: string,
  init?: RequestInit & { next?: { revalidate?: number } }
): Promise<{ ok: boolean; status: number; data: T }> {
  try {
    const res = await fetch(`https://api.github.com${path}`, {
      ...init,
      signal: init?.signal ?? AbortSignal.timeout(15_000),
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
    });
    const text = await res.text();
    let data = {} as T;
    try {
      data = text ? (JSON.parse(text) as T) : ({} as T);
    } catch {
      // leave empty on non-JSON response
    }
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 502, data: {} as T };
  }
}

export function slugifyTiboName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

/** Strip control chars, angle brackets, and collapse whitespace to prevent markdown/HTML injection */
export function sanitizeTextInput(value: string): string {
  return value
    .replace(/[\u0000-\u001F\u007F<>`]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isValidGitHubHandle(handle: string): boolean {
  return GITHUB_HANDLE_RE.test(handle);
}

/** Verify RIFF....WEBP container header */
export function isValidWebpBuffer(buf: Buffer): boolean {
  if (buf.length < 16) return false;
  return (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  );
}
