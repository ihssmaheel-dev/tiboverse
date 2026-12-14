import tibosData from "@/data/tibos.json";
import type { Tibo } from "@/types/tibo";

const configuredRepo = process.env.NEXT_PUBLIC_GITHUB_REPO?.trim();
export const GITHUB_REPO_URL =
  configuredRepo && /^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(configuredRepo)
    ? `https://github.com/${configuredRepo}`
    : "https://github.com/ihssmaheel-dev/tiboverse";

export const TIBOS: Tibo[] = tibosData as Tibo[];

const GITHUB_HANDLE_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

export function getPublicSiteOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.origin;
      }
    } catch {
      // ignore invalid URL
    }
  }
  return "http://localhost:3000";
}

export function isValidGitHubHandle(handle: string): boolean {
  return GITHUB_HANDLE_RE.test(handle);
}

export function formatTiboNumber(id: number): string {
  return `#${String(id).padStart(3, "0")}`;
}

export function getTiboBySlug(slug: string): Tibo | undefined {
  return TIBOS.find((t) => t.slug === slug);
}
