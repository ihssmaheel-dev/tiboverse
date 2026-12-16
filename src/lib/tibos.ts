import tibosData from "@/data/tibos.json";
import type { Tibo } from "@/types/tibo";

const configuredRepo = process.env.NEXT_PUBLIC_GITHUB_REPO?.trim();
export const GITHUB_REPO_URL =
  configuredRepo && /^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(configuredRepo)
    ? `https://github.com/${configuredRepo}`
    : "https://github.com/ihssmaheel-dev/tiboverse";

export const CONTACT_EMAIL = "contacttiboverse@gmail.com";
export const CONTACT_X_HANDLE = "ihssmaheel";
export const CONTACT_X_URL = `https://x.com/${CONTACT_X_HANDLE}`;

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

export type TiboSortOrder = "newest" | "oldest";

export function isValidGitHubHandle(handle: string): boolean {
  return GITHUB_HANDLE_RE.test(handle);
}

export function isSafeHttpUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {
    // ignore malformed URL
  }
  return null;
}

/**
 * Keep #001 Prime first and featured/sponsored Tibos pinned immediately after,
 * sorting all remaining community entries either newest-first or oldest-first.
 */
export function sortTibosForDisplay(
  tibos: Tibo[],
  order: TiboSortOrder = "newest"
): Tibo[] {
  const isPrime = (t: Tibo) => t.slug === "prime" || t.id === 1;
  return [...tibos].sort((a, b) => {
    const aPrime = isPrime(a);
    const bPrime = isPrime(b);
    if (aPrime !== bPrime) return aPrime ? -1 : 1;

    const aFeatured = Boolean(a.featured);
    const bFeatured = Boolean(b.featured);
    if (aFeatured !== bFeatured) return aFeatured ? -1 : 1;
    if (aFeatured && bFeatured) return a.id - b.id;

    return order === "newest" ? b.id - a.id : a.id - b.id;
  });
}

/**
 * Cap build-time static params (Prime + featured + newest entries) so builds
 * stay fast even at 10,000+ Tibos while older pages cache on-demand via ISR.
 */
export function getPreRenderedSlugs(
  tibos: Tibo[] = TIBOS,
  maxTotal = 150
): string[] {
  const ordered = sortTibosForDisplay(tibos, "newest");
  const seen = new Set<string>();
  const result: string[] = [];
  for (const tibo of ordered) {
    if (seen.has(tibo.slug)) continue;
    seen.add(tibo.slug);
    result.push(tibo.slug);
    if (result.length >= maxTotal) break;
  }
  return result;
}

export function getGitHubAvatarUrl(handle: string, size = 96): string {
  const safeSize = Math.max(32, Math.min(256, Math.round(size)));
  return `https://avatars.githubusercontent.com/${encodeURIComponent(handle)}?s=${safeSize}`;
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

export const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "about",
  "auth",
  "contributors",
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

export function slugifyTiboName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

/** Normalize Tibo display name for duplicate/confusable checks */
export function normalizeTiboNameKey(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

const URL_OR_DOMAIN_RE =
  /https?:\/\/|\bwww\.[^\s]+|\b[a-z0-9-]{2,}\.(?:com|net|org|io|ai|dev|app|co|me|xyz|gg|tv|info|biz|uk|in|de|fr|us)\b/i;
const EMAIL_RE = /\S+@\S+\.\S+/;
const REPEATED_CHAR_RE = /(.)\1{3,}/i;
const MENTION_OR_HASHTAG_RE = /(?:^|\s)[@#][a-z0-9_]+/i;
const LOW_EFFORT_VALUES = new Set([
  "test",
  "testing",
  "asdf",
  "qwerty",
  "sample",
  "example",
  "untitled",
  "none",
  "null",
  "undefined",
  "description",
]);

/** Validate a Tibo display name; returns an error message or null when valid */
export function validateTiboName(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length < 2) {
    return "Tibo name must be at least 2 characters.";
  }
  if (trimmed.length > 28) {
    return "Tibo name must be 28 characters or fewer.";
  }
  if (!/[a-zA-Z]/.test(trimmed)) {
    return "Include at least one letter in the Tibo name.";
  }
  if (trimmed.split(/\s+/).length > 4) {
    return "Keep the Tibo name concise (max 4 words).";
  }
  if (
    URL_OR_DOMAIN_RE.test(trimmed) ||
    EMAIL_RE.test(trimmed) ||
    MENTION_OR_HASHTAG_RE.test(trimmed)
  ) {
    return "Links, emails, @mentions, and hashtags are not allowed in names.";
  }
  if (REPEATED_CHAR_RE.test(trimmed)) {
    return "Avoid repeated characters like \"aaaa\" in the Tibo name.";
  }
  const slug = slugifyTiboName(trimmed);
  const key = normalizeTiboNameKey(trimmed);
  if (slug.length < 2 || key.length < 2) {
    return "Use letters or numbers in the name.";
  }
  if (RESERVED_SLUGS.has(slug) || key === "tibo" || LOW_EFFORT_VALUES.has(key)) {
    return "Please choose a more specific Tibo name.";
  }
  return null;
}

/** Validate a Tibo short description; returns an error message or null when valid */
export function validateTiboDescription(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length < 4) {
    return "Description must be at least 4 characters.";
  }
  if (trimmed.length > 80) {
    return "Description must be 80 characters or fewer.";
  }
  const letters = trimmed.match(/\p{L}/gu) ?? [];
  if (letters.length < 2) {
    return "Description must contain real words.";
  }
  if (
    URL_OR_DOMAIN_RE.test(trimmed) ||
    EMAIL_RE.test(trimmed) ||
    MENTION_OR_HASHTAG_RE.test(trimmed)
  ) {
    return "Links, emails, @mentions, and hashtags are not allowed in descriptions.";
  }
  if (REPEATED_CHAR_RE.test(trimmed)) {
    return "Avoid repeated characters or punctuation spam in the description.";
  }
  const normalizedKey = normalizeTiboNameKey(trimmed);
  if (LOW_EFFORT_VALUES.has(normalizedKey)) {
    return "Write a fun short caption describing this Tibo.";
  }
  return null;
}

export function getTiboBySlug(slug: string): Tibo | undefined {
  return TIBOS.find((t) => t.slug === slug);
}

/** Extract UTC calendar date key (YYYY-MM-DD) from a Tibo createdAt value */
export function getTiboDateKey(createdAt?: string): string | null {
  if (!createdAt) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(createdAt)) {
    return createdAt;
  }
  const ts = Date.parse(createdAt);
  if (!Number.isFinite(ts)) return null;
  return new Date(ts).toISOString().slice(0, 10);
}

/** True for every Tibo added on the specified UTC calendar day (any count per day) */
export function isTiboAddedToday(
  createdAt?: string,
  todayKey: string | null = new Date().toISOString().slice(0, 10)
): boolean {
  if (!todayKey) return false;
  return getTiboDateKey(createdAt) === todayKey;
}

export interface ContributorSummary {
  handle: string;
  count: number;
  tibos: Tibo[];
  latestTibo: Tibo;
}

export function getContributorsSummary(tibos: Tibo[] = TIBOS): ContributorSummary[] {
  const byHandle = new Map<string, Tibo[]>();
  for (const tibo of tibos) {
    const handle = tibo.contributor?.trim();
    if (!handle || !isValidGitHubHandle(handle)) continue;
    const list = byHandle.get(handle) ?? [];
    list.push(tibo);
    byHandle.set(handle, list);
  }

  return Array.from(byHandle.entries())
    .map(([handle, list]) => {
      const sorted = [...list].sort((a, b) => a.id - b.id);
      return {
        handle,
        count: sorted.length,
        tibos: sorted,
        latestTibo: sorted[sorted.length - 1],
      };
    })
    .sort((a, b) => b.count - a.count || a.tibos[0].id - b.tibos[0].id);
}

export function buildShareOnXUrl(tibo: Pick<Tibo, "id" | "name" | "slug">, origin?: string): string {
  const base = origin || getPublicSiteOrigin();
  const tiboUrl = `${base.replace(/\/+$/, "")}/tibo/${tibo.slug}`;
  const text = `${formatTiboNumber(tibo.id)} ${tibo.name} in the tiboverse.`;
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(tiboUrl)}`;
}

export const TIBO_PROMPT_PLACEHOLDER =
  "[DESCRIBE YOUR VARIATION — e.g., completely bald head, tiny round glasses, or a subtle astronaut suit]";

/**
 * Builds a structured image-editing + copy prompt that locks the Golden Rule
 * framing, wall, lighting, and likeness while generating ready-to-paste submission text.
 */
export function buildTiboGenerationPrompt(idea?: string): string {
  const variation = idea?.trim() || TIBO_PROMPT_PLACEHOLDER;
  return [
    "Edit the attached reference portrait photo into a clean Tiboverse variation.",
    "",
    `VARIATION TO APPLY: ${variation}`,
    "",
    "STRICTLY LOCK THESE INVARIANTS (DO NOT CHANGE):",
    "- Background & Lighting: Keep the exact same plain warm beige indoor wall, soft ambient room light, and natural wall shadow.",
    "- Framing & Pose: Keep the exact same 1:1 square selfie crop, camera distance, eye contact, slight head tilt, shoulder posture, and friendly smile.",
    "- Outfit: Keep the matte black crew-neck T-shirt by default; only change the shirt/costume if the variation asks for it, and keep any outfit change subtle, clean, and fitted to the same bust-up silhouette.",
    "- Likeness & Realism: Keep his face unmistakably recognizable as the same person. Match the casual, candid webcam/selfie photo quality — no studio gloss, no cluttered background, no heavy color grading, no text overlays, and no watermarks.",
    "",
    "READY-TO-PASTE SUBMISSION TEXT (reply right below the image):",
    'Tibo Name: <2-28 chars, 1-2 words tailored directly to the variation and ending in "-bo" or "Tibo" (e.g., "Grandpabo", "Baldibo", "Chubibo", "Cyber Tibo") — plain text only, no quotes, links, or #>',
    'Short Description: <4-80 chars, clever dry one-liner matching both the visual variation and Tibo\'s calm, playful dev-culture personality (e.g., "Less hair. More compute." or "Remembering when prompts took three business days.") — plain text only, no generic filler, no quotes, links, @mentions, or #>',
  ].join("\n");
}
