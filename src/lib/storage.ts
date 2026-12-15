"use client";

import { useSyncExternalStore } from "react";
import type { PendingTibo } from "@/types/tibo";

const DISCOVERED_KEY = "tiboverse:discovered:v1";
const PENDING_KEY = "tiboverse:pending:v1";
const WITHDRAWN_KEY = "tiboverse:withdrawn:v1";
const BEST_PRIME_KEY = "tiboverse:find-prime-best:v1";
const STORAGE_EVENT = "tiboverse:storage-change";

const EMPTY_LIST: string[] = [];
const EMPTY_PENDING: PendingTibo[] = [];
let cachedRawDiscovered: string | null = null;
let cachedParsedDiscovered: string[] = EMPTY_LIST;
let cachedRawPending: string | null = null;
let cachedParsedPending: PendingTibo[] = EMPTY_PENDING;
let cachedRawWithdrawn: string | null = null;
let cachedParsedWithdrawn: string[] = EMPTY_LIST;

function emitStorageChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(STORAGE_EVENT));
  }
}

function subscribeStorage(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(STORAGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(STORAGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function loadDiscoveredSlugs(): string[] {
  if (typeof window === "undefined") return EMPTY_LIST;
  try {
    const raw = window.localStorage.getItem(DISCOVERED_KEY);
    if (raw === cachedRawDiscovered) return cachedParsedDiscovered;
    cachedRawDiscovered = raw;
    if (!raw) {
      cachedParsedDiscovered = EMPTY_LIST;
      return cachedParsedDiscovered;
    }
    const parsed = JSON.parse(raw);
    cachedParsedDiscovered = Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : EMPTY_LIST;
    return cachedParsedDiscovered;
  } catch {
    return EMPTY_LIST;
  }
}

export function useDiscoveredSlugs(): string[] {
  return useSyncExternalStore(
    subscribeStorage,
    loadDiscoveredSlugs,
    () => EMPTY_LIST
  );
}

export function saveDiscoveredSlug(slug: string): string[] {
  if (typeof window === "undefined") return EMPTY_LIST;
  const current = new Set(loadDiscoveredSlugs());
  if (current.has(slug)) return Array.from(current);
  current.add(slug);
  const next = Array.from(current);
  try {
    const raw = JSON.stringify(next);
    cachedRawDiscovered = raw;
    cachedParsedDiscovered = next;
    window.localStorage.setItem(DISCOVERED_KEY, raw);
    emitStorageChange();
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function loadLocalPendingTibos(): PendingTibo[] {
  if (typeof window === "undefined") return EMPTY_PENDING;
  try {
    const raw = window.localStorage.getItem(PENDING_KEY);
    if (raw === cachedRawPending) return cachedParsedPending;
    cachedRawPending = raw;
    if (!raw) {
      cachedParsedPending = EMPTY_PENDING;
      return cachedParsedPending;
    }
    const parsed = JSON.parse(raw);
    cachedParsedPending = Array.isArray(parsed)
      ? parsed.filter(
          (item): item is PendingTibo =>
            Boolean(item) &&
            typeof item.id === "string" &&
            typeof item.name === "string" &&
            typeof item.slug === "string" &&
            typeof item.contributor === "string" &&
            typeof item.prUrl === "string" &&
            item.prUrl.startsWith("https://github.com/")
        )
      : EMPTY_PENDING;
    return cachedParsedPending;
  } catch {
    return EMPTY_PENDING;
  }
}

export function useLocalPendingTibos(): PendingTibo[] {
  return useSyncExternalStore(
    subscribeStorage,
    loadLocalPendingTibos,
    () => EMPTY_PENDING
  );
}

export function saveLocalPendingTibo(item: PendingTibo): void {
  if (typeof window === "undefined") return;
  const existing = loadLocalPendingTibos().filter((p) => p.slug !== item.slug);
  const next = [item, ...existing].slice(0, 20);
  try {
    const raw = JSON.stringify(next);
    cachedRawPending = raw;
    cachedParsedPending = next;
    window.localStorage.setItem(PENDING_KEY, raw);
    emitStorageChange();
  } catch {
    // ignore
  }
}

export function removeLocalPendingTibo(slug: string): void {
  if (typeof window === "undefined") return;
  const existing = loadLocalPendingTibos();
  const next = existing.filter((p) => p.slug !== slug);
  if (next.length === existing.length) return;
  try {
    const raw = JSON.stringify(next);
    cachedRawPending = raw;
    cachedParsedPending = next;
    window.localStorage.setItem(PENDING_KEY, raw);
    emitStorageChange();
  } catch {
    // ignore
  }
}

interface WithdrawnEntry {
  slug: string;
  until: number;
}

function readWithdrawnEntries(): WithdrawnEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(WITHDRAWN_KEY);
    if (!raw) return [];
    const now = Date.now();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(
          (e): e is WithdrawnEntry =>
            Boolean(e) &&
            typeof e.slug === "string" &&
            typeof e.until === "number" &&
            e.until > now
        )
      : [];
  } catch {
    return [];
  }
}

export function loadWithdrawnSlugs(): string[] {
  if (typeof window === "undefined") return EMPTY_LIST;
  try {
    const raw = window.localStorage.getItem(WITHDRAWN_KEY);
    if (raw === cachedRawWithdrawn) return cachedParsedWithdrawn;
    cachedRawWithdrawn = raw;
    if (!raw) {
      cachedParsedWithdrawn = EMPTY_LIST;
      return cachedParsedWithdrawn;
    }
    const entries = readWithdrawnEntries();
    cachedParsedWithdrawn = entries.length > 0 ? entries.map((e) => e.slug) : EMPTY_LIST;
    return cachedParsedWithdrawn;
  } catch {
    return EMPTY_LIST;
  }
}

export function useWithdrawnSlugs(): string[] {
  return useSyncExternalStore(
    subscribeStorage,
    loadWithdrawnSlugs,
    () => EMPTY_LIST
  );
}

/** Hide a withdrawn slug briefly while /api/pending's edge cache refreshes */
export function markSlugWithdrawn(slug: string): void {
  if (typeof window === "undefined") return;
  const until = Date.now() + 5 * 60 * 1000;
  const existing = readWithdrawnEntries().filter((e) => e.slug !== slug);
  const next = [{ slug, until }, ...existing].slice(0, 20);
  try {
    const raw = JSON.stringify(next);
    cachedRawWithdrawn = raw;
    cachedParsedWithdrawn = next.map((e) => e.slug);
    window.localStorage.setItem(WITHDRAWN_KEY, raw);
    emitStorageChange();
  } catch {
    // ignore
  }
}

export function loadBestPrimeMs(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BEST_PRIME_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function useBestPrimeMs(): number | null {
  return useSyncExternalStore(
    subscribeStorage,
    loadBestPrimeMs,
    () => null
  );
}

/** Returns true if elapsedMs set a new personal best */
export function saveBestPrimeMs(elapsedMs: number): boolean {
  if (typeof window === "undefined" || !Number.isFinite(elapsedMs) || elapsedMs <= 0) {
    return false;
  }
  const current = loadBestPrimeMs();
  if (current !== null && elapsedMs >= current) {
    return false;
  }
  try {
    window.localStorage.setItem(BEST_PRIME_KEY, String(Math.round(elapsedMs)));
    emitStorageChange();
    return true;
  } catch {
    return false;
  }
}

let defaultFaviconHref: string | null = null;

export function updateTiboFavicon(imageUrl: string | null): void {
  if (typeof document === "undefined") return;
  let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
  if (defaultFaviconHref === null) {
    defaultFaviconHref = link?.href || "/icon";
  }

  if (!imageUrl) {
    if (link && defaultFaviconHref) {
      link.href = defaultFaviconHref;
    }
    return;
  }

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, 64, 64);
    const dataUrl = canvas.toDataURL("image/png");
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.href = dataUrl;
  };
  img.src = imageUrl;
}
