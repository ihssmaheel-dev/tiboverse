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

export function formatTiboDate(createdAt?: string): string | null {
  if (!createdAt) return null;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(createdAt)
    ? `${createdAt}T00:00:00Z`
    : createdAt;
  const ts = Date.parse(normalized);
  if (!Number.isFinite(ts)) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(ts));
}

export function getTiboBySlug(slug: string): Tibo | undefined {
  return TIBOS.find((t) => t.slug === slug);
}
