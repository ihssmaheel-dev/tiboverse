"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Plus, Search, X } from "lucide-react";
import type { PendingTibo, Tibo } from "@/types/tibo";
import {
  GITHUB_REPO_URL,
  TIBOS,
  formatTiboNumber,
  isValidGitHubHandle,
} from "@/lib/tibos";
import { BrandLogo } from "./BrandLogo";
import { GalleryImage } from "./GalleryImage";
import { GitHubIcon } from "./GitHubIcon";
import {
  saveDiscoveredSlug,
  updateTiboFavicon,
  useDiscoveredSlugs,
  useLocalPendingTibos,
} from "@/lib/storage";
import { TiboModal } from "./TiboModal";
import { AddTiboModal } from "./AddTiboModal";
import { SiteFooter } from "./SiteFooter";

interface TiboverseAppProps {
  initialSlug?: string | null;
  initialAddOpen?: boolean;
  initialAuthError?: string | null;
}

function TiboSilhouette({
  variant = "open",
  eager = false,
}: {
  variant?: "open" | "pending";
  eager?: boolean;
}) {
  return (
    <GalleryImage
      src="/silhouette.webp"
      alt=""
      ariaHidden
      shimmer={false}
      loading={eager ? "eager" : "lazy"}
      wrapperClassName="bg-[#F3F0E9]"
      className={
        variant === "pending"
          ? "opacity-35 grayscale contrast-90"
          : "opacity-[0.13] grayscale contrast-75 transition-opacity duration-200 group-hover:opacity-[0.32]"
      }
    />
  );
}

export function TiboverseApp({
  initialSlug = null,
  initialAddOpen = false,
  initialAuthError = null,
}: TiboverseAppProps) {
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

  const discovered = useDiscoveredSlugs();
  const localPending = useLocalPendingTibos();
  const [serverPending, setServerPending] = useState<PendingTibo[]>([]);

  const [selectedSlug, setSelectedSlug] = useState<string | null>(initialSlug);
  const [addModalOpen, setAddModalOpen] = useState(initialAddOpen);
  const [authError, setAuthError] = useState<string | null>(initialAuthError);
  const [shuffledOrder, setShuffledOrder] = useState<number[] | null>(null);
  const [desktopCols, setDesktopCols] = useState<number>(14);
  const [viewportGrid, setViewportGrid] = useState<{ cols: number; rows: number } | null>(null);

  // Find the Original (Tibo Prime) mode
  const [findPrimeActive, setFindPrimeActive] = useState(false);
  const findPrimeStartRef = useRef<number>(0);
  const [findPrimeElapsed, setFindPrimeElapsed] = useState<number>(0);
  const [findPrimeMisses, setFindPrimeMisses] = useState<number>(0);
  const [findPrimeMessage, setFindPrimeMessage] = useState<string | null>(null);
  const [findPrimeWon, setFindPrimeWon] = useState<number | null>(null);

  // Clean up OAuth callback query params from URL bar without re-rendering
  useEffect(() => {
    if (initialAddOpen || initialAuthError) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, [initialAddOpen, initialAuthError]);

  // Fetch open GitHub PRs representing pending community Tibos
  useEffect(() => {
    let active = true;
    fetch("/api/pending")
      .then((r) => r.json())
      .then((data: { pending?: PendingTibo[] }) => {
        if (active && Array.isArray(data.pending)) {
          setServerPending(data.pending);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!findPrimeActive || findPrimeWon !== null) return;
    const id = window.setInterval(() => {
      setFindPrimeElapsed(Date.now() - findPrimeStartRef.current);
    }, 80);
    return () => window.clearInterval(id);
  }, [findPrimeActive, findPrimeWon]);

  // Measure viewport so silhouette slots fill the page cleanly with zero orphan cells
  useEffect(() => {
    const computeGrid = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const cols = w >= 1024 ? desktopCols : w >= 768 ? 6 : w >= 640 ? 5 : 3;
      const tileSize = Math.max(48, (w - 2 - (cols - 1)) / cols);
      const chromeHeight = w >= 768 ? 186 : 216;
      const availableHeight = Math.max(320, h - chromeHeight);
      const rows = Math.min(16, Math.max(3, Math.ceil(availableHeight / (tileSize + 1))));
      setViewportGrid((prev) =>
        prev && prev.cols === cols && prev.rows === rows ? prev : { cols, rows }
      );
    };

    computeGrid();
    window.addEventListener("resize", computeGrid);
    return () => window.removeEventListener("resize", computeGrid);
  }, [desktopCols]);

  const visibleTibos = useMemo(() => {
    let base = TIBOS;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      const qHandle = q.replace(/^@/, "");
      base = base.filter((t) => {
        const num = formatTiboNumber(t.id).toLowerCase();
        return (
          t.name.toLowerCase().includes(q) ||
          t.slug.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          (qHandle.length > 0 && (t.contributor?.toLowerCase().includes(qHandle) ?? false)) ||
          num.includes(q)
        );
      });
    }

    if (shuffledOrder) {
      const orderMap = new Map(shuffledOrder.map((id, idx) => [id, idx]));
      base = [...base].sort(
        (a, b) => (orderMap.get(a.id) ?? a.id) - (orderMap.get(b.id) ?? b.id)
      );
    }

    return base;
  }, [query, shuffledOrder]);

  // Merge server pending/queued items & local optimistic submissions, excluding any already live
  const pendingTibos = useMemo(() => {
    if (query.trim() || findPrimeActive) return [];
    const liveSlugs = new Set(TIBOS.map((t) => t.slug));
    const seen = new Set<string>();
    const merged: PendingTibo[] = [];
    for (const item of [...serverPending, ...localPending]) {
      if (!liveSlugs.has(item.slug) && !seen.has(item.slug)) {
        seen.add(item.slug);
        merged.push(item);
      }
    }
    return merged;
  }, [findPrimeActive, localPending, query, serverPending]);

  // Fill remaining row + viewport height + at least 1 extra open silhouette row
  const openSlotCount = useMemo(() => {
    if (query.trim() || findPrimeActive) return 0;
    const cols = viewportGrid?.cols ?? desktopCols;
    const viewportRows = viewportGrid?.rows ?? 6;
    const filled = visibleTibos.length + pendingTibos.length;
    const minRowsForContent = Math.ceil((filled + cols) / cols);
    const targetRows = Math.max(viewportRows, minRowsForContent);
    return Math.max(0, targetRows * cols - filled);
  }, [desktopCols, findPrimeActive, pendingTibos.length, query, viewportGrid, visibleTibos.length]);

  const selectedTibo = useMemo(
    () => (selectedSlug ? TIBOS.find((t) => t.slug === selectedSlug) ?? null : null),
    [selectedSlug]
  );

  const selectedIndex = useMemo(
    () =>
      selectedTibo
        ? visibleTibos.findIndex((t) => t.slug === selectedTibo.slug)
        : -1,
    [selectedTibo, visibleTibos]
  );

  const prevImage = useMemo(() => {
    if (selectedIndex < 0 || visibleTibos.length === 0) return undefined;
    const idx = selectedIndex <= 0 ? visibleTibos.length - 1 : selectedIndex - 1;
    return visibleTibos[idx]?.image;
  }, [selectedIndex, visibleTibos]);

  const nextImage = useMemo(() => {
    if (selectedIndex < 0 || visibleTibos.length === 0) return undefined;
    const idx = selectedIndex >= visibleTibos.length - 1 ? 0 : selectedIndex + 1;
    return visibleTibos[idx]?.image;
  }, [selectedIndex, visibleTibos]);

  useEffect(() => {
    if (!selectedTibo) return;
    saveDiscoveredSlug(selectedTibo.slug);
    updateTiboFavicon(selectedTibo.image);
  }, [selectedTibo]);

  const handleOpenTibo = useCallback(
    (tibo: Tibo) => {
      if (findPrimeActive && findPrimeWon === null) {
        if (tibo.slug === "prime") {
          const elapsed = Date.now() - findPrimeStartRef.current;
          setFindPrimeElapsed(elapsed);
          setFindPrimeWon(elapsed);
          setFindPrimeMessage(`Found Tibo Prime in ${(elapsed / 1000).toFixed(2)}s`);
          setSelectedSlug("prime");
          return;
        }
        setFindPrimeMisses((m) => m + 1);
        setFindPrimeMessage(`${formatTiboNumber(tibo.id)} ${tibo.name} — not Prime`);
        return;
      }
      setSelectedSlug(tibo.slug);
    },
    [findPrimeActive, findPrimeWon]
  );

  const handleRandom = () => {
    const pool = visibleTibos.length > 0 ? visibleTibos : TIBOS;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) setSelectedSlug(pick.slug);
  };

  const handleShuffle = () => {
    const ids = TIBOS.map((t) => t.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledOrder(ids);
  };

  const startFindPrime = () => {
    setQuery("");
    handleShuffle();
    setFindPrimeActive(true);
    setFindPrimeWon(null);
    setFindPrimeMisses(0);
    setFindPrimeMessage("Find #001 Tibo Prime");
    findPrimeStartRef.current = Date.now();
    setFindPrimeElapsed(0);
  };

  const exitFindPrime = () => {
    setFindPrimeActive(false);
    setFindPrimeWon(null);
    setFindPrimeMessage(null);
  };

  const handleResetHome = () => {
    setShuffledOrder(null);
    setQuery("");
    setSearchOpen(false);
    exitFindPrime();
  };

  const handlePrevModal = () => {
    if (!selectedTibo || visibleTibos.length === 0) return;
    const idx = visibleTibos.findIndex((t) => t.slug === selectedTibo.slug);
    const prevIdx = idx <= 0 ? visibleTibos.length - 1 : idx - 1;
    setSelectedSlug(visibleTibos[prevIdx].slug);
  };

  const handleNextModal = () => {
    if (!selectedTibo || visibleTibos.length === 0) return;
    const idx = visibleTibos.findIndex((t) => t.slug === selectedTibo.slug);
    const nextIdx = idx === -1 || idx >= visibleTibos.length - 1 ? 0 : idx + 1;
    setSelectedSlug(visibleTibos[nextIdx].slug);
  };

  const totalCount = TIBOS.length;
  const discoveredCount = discovered.filter((slug) =>
    TIBOS.some((t) => t.slug === slug)
  ).length;

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F5F0] text-[#171614]">
      {/* Clean Single-Row Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[#171614]/10 bg-[#F7F5F0]/92 backdrop-blur-md">
        <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleResetHome}
              className="hover:opacity-85 transition-opacity cursor-pointer"
            >
              <BrandLogo />
            </button>
            <span className="hidden sm:inline-flex items-center gap-1.5 border border-[#171614]/10 bg-[#EFECE5]/80 px-2 py-0.5 font-mono text-[11px] text-[#5F5C55] tabular-nums">
              <span>
                {totalCount} live
              </span>
              <span className="hidden md:inline text-[#171614]/25">·</span>
              <span className="hidden md:inline text-[#737069]">
                {discoveredCount}/{totalCount} seen
              </span>
            </span>
          </div>

          <nav className="flex items-center gap-1 sm:gap-1.5 text-[13px] font-medium">
            <AnimatePresence mode="wait" initial={false}>
              {searchOpen ? (
                <motion.div
                  key="search-input"
                  initial={{ opacity: 0, width: 32 }}
                  animate={{ opacity: 1, width: "auto" }}
                  exit={{ opacity: 0, width: 32 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="flex items-center gap-1.5 overflow-hidden border border-[#171614]/15 bg-[#EFECE5] px-2.5 py-1"
                >
                  <Search className="h-3.5 w-3.5 shrink-0 text-[#7A766D]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        setQuery("");
                        setSearchOpen(false);
                      }
                    }}
                    autoFocus
                    aria-label="Search Tibos"
                    placeholder="Search Tibo..."
                    className="w-24 sm:w-36 bg-transparent text-xs text-[#171614] placeholder:text-[#7A766D] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setSearchOpen(false);
                    }}
                    aria-label="Clear search"
                    className="text-[#7A766D] hover:text-[#171614] transition-colors cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </motion.div>
              ) : (
                <motion.button
                  key="search-trigger"
                  type="button"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.12 }}
                  onClick={() => setSearchOpen(true)}
                  aria-label="Search Tibos"
                  className="inline-flex h-8 w-8 items-center justify-center text-[#6B675F] hover:bg-[#171614]/6 hover:text-[#171614] transition-colors cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5" />
                </motion.button>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={handleShuffle}
              className="hidden sm:inline-block px-2.5 py-1.5 text-[#6B675F] hover:text-[#171614] transition-colors cursor-pointer"
            >
              Shuffle
            </button>
            <button
              type="button"
              onClick={findPrimeActive ? exitFindPrime : startFindPrime}
              className={`hidden md:inline-block px-2.5 py-1.5 transition-colors cursor-pointer ${
                findPrimeActive
                  ? "bg-[#171614] text-[#FCFBF8]"
                  : "text-[#6B675F] hover:text-[#171614]"
              }`}
            >
              Find Prime
            </button>
            <Link
              href="/about"
              className="hidden sm:inline-block px-2.5 py-1.5 text-[#6B675F] hover:text-[#171614] transition-colors"
            >
              About
            </Link>
            <button
              type="button"
              onClick={handleRandom}
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-[#6B675F] hover:text-[#171614] transition-colors cursor-pointer"
            >
              <span>Random</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub repository"
              title="GitHub repository"
              className="inline-flex h-8 w-8 items-center justify-center text-[#6B675F] hover:bg-[#171614]/6 hover:text-[#171614] transition-colors"
            >
              <GitHubIcon className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 bg-[#171614] px-3 sm:px-3.5 text-xs font-medium text-[#FAF8F4] hover:bg-[#2B2926] transition-all active:scale-[0.98] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Tibo</span>
            </button>

            <div className="hidden lg:flex h-8 items-center border border-[#171614]/14 bg-[#EFECE5]/80 text-xs text-[#6B675F]">
              <button
                type="button"
                onClick={() => setDesktopCols((c) => Math.min(16, c + 1))}
                aria-label="Zoom out grid"
                title="Smaller tiles"
                className="px-2 py-1 hover:bg-[#171614]/8 hover:text-[#171614] transition-colors cursor-pointer"
              >
                −
              </button>
              <span className="w-8 text-center font-mono text-[11px] text-[#171614] tabular-nums">
                {desktopCols}×
              </span>
              <button
                type="button"
                onClick={() => setDesktopCols((c) => Math.max(5, c - 1))}
                aria-label="Zoom in grid"
                title="Larger tiles"
                className="px-2 py-1 hover:bg-[#171614]/8 hover:text-[#171614] transition-colors cursor-pointer"
              >
                +
              </button>
            </div>
          </nav>
        </div>

        {/* Compact Mobile Controls Strip */}
        <div className="flex items-center justify-between border-t border-[#171614]/8 px-4 py-1.5 text-xs font-medium md:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleShuffle}
              className="py-1 text-[#6B675F] hover:text-[#171614] transition-colors cursor-pointer sm:hidden"
            >
              Shuffle
            </button>
            <button
              type="button"
              onClick={findPrimeActive ? exitFindPrime : startFindPrime}
              className={`px-2 py-0.5 transition-colors cursor-pointer ${
                findPrimeActive
                  ? "bg-[#171614] text-[#FCFBF8]"
                  : "text-[#6B675F] hover:text-[#171614]"
              }`}
            >
              Find Prime
            </button>
          </div>
          <Link
            href="/about"
            className="py-1 text-[#6B675F] hover:text-[#171614] transition-colors sm:hidden"
          >
            About
          </Link>
        </div>

        <AnimatePresence>
          {findPrimeActive && (
            <motion.div
              key="find-prime-banner"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-[#171614]/10 bg-[#171614] text-xs text-[#FCFBF8]"
            >
              <div className="flex items-center justify-between px-4 py-2 sm:px-6 lg:px-8">
                <div className="flex items-center gap-4">
                  <span className="font-medium">{findPrimeMessage}</span>
                  <span className="font-mono opacity-75 tabular-nums">
                    {(findPrimeElapsed / 1000).toFixed(2)}s
                  </span>
                  <span className="hidden sm:inline font-mono opacity-75 tabular-nums">
                    Misses: {findPrimeMisses}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={exitFindPrime}
                  className="border border-[#FCFBF8]/30 px-2.5 py-0.5 text-xs hover:bg-[#FCFBF8] hover:text-[#171614] transition-colors cursor-pointer"
                >
                  Exit
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Editorial Context Bar */}
      <div className="border-b border-[#171614]/10 bg-[#FAF8F4]/75 px-4 py-2 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
          <p className="text-[#5F5C55]">
            <span className="font-medium text-[#171614]">
              One Tibo. Infinite possibilities.
            </span>{" "}
            <span className="hidden sm:inline text-[#737069]">
              — Same warm beige wall, black T-shirt &amp; smile. Click any open slot to submit yours via PR.
            </span>
          </p>
          <Link
            href="/about"
            className="inline-flex items-center gap-1 font-mono text-[11px] text-[#5F5C55] hover:text-[#171614] transition-colors"
          >
            <span>The Golden Rule</span>
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Live Tibos + Pending Approval + Open Silhouette Slots */}
      <main className="flex-1 bg-[#E3DED2] p-[1px]">
        {visibleTibos.length === 0 ? (
          <div className="flex flex-col items-center justify-center bg-[#F7F5F0] py-32 text-center">
            <p className="text-sm text-[#737069]">
              No Tibos matched &ldquo;{query}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="mt-3 bg-[#171614] px-4 py-1.5 text-xs font-medium text-[#FCFBF8] hover:opacity-85 transition-opacity cursor-pointer"
            >
              Show all
            </button>
          </div>
        ) : (
          <div
            style={{ "--tibo-cols-desktop": String(desktopCols) } as React.CSSProperties}
            className="grid grid-cols-3 gap-[1px] sm:grid-cols-5 md:grid-cols-6 lg:[grid-template-columns:repeat(var(--tibo-cols-desktop,14),minmax(0,1fr))]"
          >
            {/* Live Approved Tibos */}
            {visibleTibos.map((tibo, index) => (
              <motion.button
                key={tibo.slug}
                layout="position"
                transition={{
                  layout: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
                }}
                type="button"
                onClick={() => handleOpenTibo(tibo)}
                className="group relative aspect-square w-full overflow-hidden bg-[#E8E4DA] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#171614] cursor-pointer"
              >
                <GalleryImage
                  src={tibo.image}
                  alt={findPrimeActive ? "Tibo variation" : tibo.name}
                  loading={index < 42 ? "eager" : "lazy"}
                  wrapperClassName="transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                />
                {!findPrimeActive && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-1 bg-[#171614]/88 px-2 py-1.5 text-[#FCFBF8] opacity-0 transition-all duration-200 ease-out group-hover:translate-y-0 group-hover:opacity-100">
                    <div className="flex items-baseline justify-between gap-1.5">
                      <span className="truncate text-[11.5px] font-medium leading-tight">
                        {tibo.name}
                      </span>
                      <span className="shrink-0 font-mono text-[9.5px] leading-tight text-[#FCFBF8]/60 tabular-nums">
                        {formatTiboNumber(tibo.id)}
                      </span>
                    </div>
                    {tibo.contributor && (
                      <div className="mt-0.5 truncate font-mono text-[9.5px] leading-tight text-[#FCFBF8]/70">
                        @{tibo.contributor}
                      </div>
                    )}
                  </div>
                )}
              </motion.button>
            ))}

            {/* Pending Community Submissions (Waiting for Approval / Queued for Release) */}
            {pendingTibos
              .filter((item) => item.prUrl.startsWith("https://github.com/"))
              .map((item) => {
                const safeHandle = isValidGitHubHandle(item.contributor)
                  ? item.contributor
                  : "community";
                const isQueued = item.status === "queued";
                const statusLabel = isQueued ? "Queued" : "Waiting";
                const titleText = isQueued
                  ? `Approved & queued for next deploy — ${item.name} by @${safeHandle}`
                  : `Waiting for approval — ${item.name} by @${safeHandle}`;
                return (
              <a
                key={item.id}
                href={item.prUrl}
                target="_blank"
                rel="noreferrer"
                title={titleText}
                className="group relative aspect-square w-full overflow-hidden bg-[#EFECE4] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#171614]"
              >
                <TiboSilhouette variant="pending" eager />
                <span className="absolute top-1.5 left-1.5 bg-[#171614]/88 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wider text-[#FAF8F4]">
                  {statusLabel}
                </span>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#171614]/84 px-2 py-1 text-[#FCFBF8]">
                  <div className="truncate text-[11px] font-medium">
                    {item.name}
                  </div>
                  <div className="truncate text-[10px] opacity-75">
                    {statusLabel} · @{safeHandle}
                  </div>
                </div>
              </a>
                );
              })}

            {/* Open Silhouette Slots (+ Add Tibo) */}
            {Array.from({ length: openSlotCount }).map((_, idx) => {
              const slotNum = formatTiboNumber(
                visibleTibos.length + pendingTibos.length + idx + 1
              );
              return (
                <button
                  key={`open-slot-${idx}`}
                  type="button"
                  onClick={() => setAddModalOpen(true)}
                  aria-label={`Claim open slot ${slotNum}`}
                  className="group relative aspect-square w-full overflow-hidden bg-[#F3F0E9] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#171614] cursor-pointer"
                >
                  <div className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.02]">
                    <TiboSilhouette eager={idx < 48} />
                  </div>
                  <span className="pointer-events-none absolute top-1.5 left-1.5 font-mono text-[9px] text-[#8E897E]/55 tabular-nums transition-opacity duration-150 group-hover:opacity-0">
                    {slotNum}
                  </span>
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-all duration-200 ease-out group-hover:opacity-100">
                    <span className="inline-flex scale-95 items-center gap-1 bg-[#171614] px-2 py-1 text-[10.5px] font-medium text-[#FAF8F4] shadow-sm transition-transform duration-200 ease-out group-hover:scale-100">
                      <Plus className="h-3 w-3" />
                      Claim
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </main>

      <SiteFooter
        onAddTibo={() => setAddModalOpen(true)}
        showHomeLink={false}
      />

      <TiboModal
        tibo={selectedTibo}
        prevImage={prevImage}
        nextImage={nextImage}
        currentIndex={selectedIndex >= 0 ? selectedIndex : undefined}
        totalCount={visibleTibos.length}
        onClose={() => setSelectedSlug(null)}
        onPrev={handlePrevModal}
        onNext={handleNextModal}
      />

      <AddTiboModal
        open={addModalOpen}
        onClose={() => {
          setAddModalOpen(false);
          setAuthError(null);
        }}
        onSubmitted={(item) => {
          setServerPending((prev) => [item, ...prev.filter((p) => p.slug !== item.slug)]);
        }}
        authError={authError}
      />
    </div>
  );
}
