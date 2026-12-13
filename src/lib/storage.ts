"use client";

import { useSyncExternalStore } from "react";
import type { PendingTibo } from "@/types/tibo";

const DISCOVERED_KEY = "tiboverse:discovered:v1";
const QUOTA_KEY = "tiboverse:quota:v1";
const PENDING_KEY = "tiboverse:pending:v1";
const STORAGE_EVENT = "tiboverse:storage-change";

const EMPTY_LIST: string[] = [];
const EMPTY_PENDING: PendingTibo[] = [];
let cachedRawDiscovered: string | null = null;
let cachedParsedDiscovered: string[] = EMPTY_LIST;
let cachedRawPending: string | null = null;
let cachedParsedPending: PendingTibo[] = EMPTY_PENDING;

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

export function loadTiboQuota(): number {
  if (typeof window === "undefined") return 100;
  try {
    const raw = window.localStorage.getItem(QUOTA_KEY);
    if (raw === null) return 100;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 100;
  } catch {
    return 100;
  }
}

export function useTiboQuota(): number {
  return useSyncExternalStore(subscribeStorage, loadTiboQuota, () => 100);
}

export function consumeTiboQuota(step = 5): number {
  if (typeof window === "undefined") return 100;
  const next = Math.max(0, loadTiboQuota() - step);
  try {
    window.localStorage.setItem(QUOTA_KEY, String(next));
    emitStorageChange();
  } catch {
    // ignore
  }
  return next;
}

export function resetTiboQuota(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(QUOTA_KEY, "100");
    emitStorageChange();
  } catch {
    // ignore
  }
}

export function updateTiboFavicon(imageUrl: string): void {
  if (typeof document === "undefined") return;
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
    let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.href = dataUrl;
  };
  img.src = imageUrl;
}
