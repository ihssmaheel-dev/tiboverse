import type { NextRequest } from "next/server";
import {
  RESERVED_SLUGS,
  isValidGitHubHandle,
  normalizeTiboNameKey,
  slugifyTiboName,
  validateTiboDescription,
  validateTiboName,
} from "@/lib/tibos";

export {
  RESERVED_SLUGS,
  isValidGitHubHandle,
  normalizeTiboNameKey,
  slugifyTiboName,
  validateTiboDescription,
  validateTiboName,
};

export interface RepoConfig {
  owner: string;
  repo: string;
  token: string;
  baseBranch: string;
}

const REPO_SEGMENT_RE = /^[a-zA-Z0-9._-]+$/;

function getConfiguredSiteUrl(): URL | null {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed;
    }
  } catch {
    // ignore malformed env URL
  }
  return null;
}

/** Resolve canonical app origin for OAuth redirects (prefers NEXT_PUBLIC_SITE_URL in production) */
export function getAppOrigin(request: NextRequest): string {
  const configured = getConfiguredSiteUrl();
  if (configured && process.env.NODE_ENV === "production") {
    return configured.origin;
  }
  return request.nextUrl.origin;
}

/** Enforce strict same-origin + Sec-Fetch-Site CSRF protection on state-changing requests */
export function isSameOriginRequest(request: NextRequest): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite !== "same-origin") {
    return false;
  }

  const allowedHosts = new Set<string>([request.nextUrl.host]);
  const configured = getConfiguredSiteUrl();
  if (configured) {
    allowedHosts.add(configured.host);
  }

  const originHeader = request.headers.get("origin");
  if (originHeader) {
    try {
      const originUrl = new URL(originHeader);
      return (
        (originUrl.protocol === "https:" || originUrl.protocol === "http:") &&
        allowedHosts.has(originUrl.host)
      );
    } catch {
      return false;
    }
  }

  const refererHeader = request.headers.get("referer");
  if (refererHeader) {
    try {
      const refererUrl = new URL(refererHeader);
      return (
        (refererUrl.protocol === "https:" || refererUrl.protocol === "http:") &&
        allowedHosts.has(refererUrl.host)
      );
    } catch {
      return false;
    }
  }

  return false;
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
        "User-Agent": "tiboverse-app",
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

/** Strip control chars, bidi overrides, zero-width chars, angle brackets, and collapse whitespace */
export function sanitizeTextInput(value: string): string {
  return value
    .replace(
      /[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF<>`]/g,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();
}

/** Escape Markdown meta-characters to prevent links, mentions, and issue references in PR bodies */
export function escapeGitHubMarkdown(value: string): string {
  return value.replace(/([\\[\]()*_~#@!|])/g, "\\$1");
}

export function isValidGitHubAvatarUrl(url: string): boolean {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === "avatars.githubusercontent.com" ||
        parsed.hostname.endsWith(".githubusercontent.com"))
    );
  } catch {
    return false;
  }
}

export function getBlockedGitHubHandles(): Set<string> {
  const raw = process.env.BLOCKED_GITHUB_HANDLES?.trim();
  if (!raw) return new Set();
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter((s) => isValidGitHubHandle(s))
  );
}

/** Repo owner + optional ADMIN_GITHUB_HANDLES bypass submission rate caps */
export function isAdminSubmitter(login: string, repoOwner: string): boolean {
  const normalized = login.trim().toLowerCase();
  if (!normalized) return false;
  if (normalized === repoOwner.trim().toLowerCase()) return true;

  const raw = process.env.ADMIN_GITHUB_HANDLES?.trim();
  if (!raw) return false;
  return raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .some((handle) => isValidGitHubHandle(handle) && handle === normalized);
}

/** Verify RIFF....WEBP container header */
export function isValidWebpBuffer(buf: Buffer): boolean {
  if (buf.length < 16) return false;
  return (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  );
}
