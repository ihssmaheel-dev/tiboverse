"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpDown, Plus, Search, X } from "lucide-react";
import type { PendingTibo, Tibo } from "@/types/tibo";
import {
  TIBOS,
  type TiboSortOrder,
  formatTiboNumber,
  isTiboAddedToday,
  isValidGitHubHandle,
  sortTibosForDisplay,
} from "@/lib/tibos";
import { BrandLogo } from "./BrandLogo";
import { GalleryImage } from "./GalleryImage";
import { MobileNavMenu } from "./MobileNavMenu";
import {
  saveBestPrimeMs,
  saveDiscoveredSlug,
  updateTiboFavicon,
  useBestPrimeMs,
  useLocalPendingTibos,
  useWithdrawnSlugs,
} from "@/lib/storage";
import { TiboModal } from "./TiboModal";
import { AddTiboModal } from "./AddTiboModal";
import { SiteFooter } from "./SiteFooter";

interface TiboverseAppProps {
  initialSlug?: string | null;
  initialAddOpen?: boolean;
  initialAuthError?: string | null;
}

function UrlParamSync({
  onContributorParam,
  onAddOpenParam,
  onAuthErrorParam,
}: {
  onContributorParam: (handle: string | null) => void;
  onAddOpenParam: () => void;
  onAuthErrorParam: (err: string) => void;
}) {
  const searchParams = useSearchParams();
  const contributorRaw = searchParams.get("contributor");
  const addTiboRaw = searchParams.get("add_tibo");
  const authErrorRaw = searchParams.get("auth_error");

  useEffect(() => {
    let cancelled = false;
    const cleanHandle = contributorRaw?.trim().replace(/^@/, "") ?? "";
    const validHandle =
      cleanHandle && isValidGitHubHandle(cleanHandle) ? cleanHandle : null;

    Promise.resolve().then(() => {
      if (cancelled) return;
      onContributorParam(validHandle);
      if (authErrorRaw) {
        onAuthErrorParam(authErrorRaw);
        onAddOpenParam();
      } else if (addTiboRaw === "1") {
        onAddOpenParam();
      }

      if (authErrorRaw || addTiboRaw === "1") {
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.delete("add_tibo");
        nextUrl.searchParams.delete("auth_error");
        window.history.replaceState(
          {},
          "",
          `${nextUrl.pathname}${nextUrl.search}`
        );
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    addTiboRaw,
    authErrorRaw,
    contributorRaw,
    onAddOpenParam,
    onAuthErrorParam,
    onContributorParam,
  ]);

  return null;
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

const GRID_BATCH_SIZE = 150;

export function TiboverseApp({
  initialSlug = null,
  initialAddOpen = false,
  initialAuthError = null,
}: TiboverseAppProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [contributorFilter, setContributorFilter] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<TiboSortOrder>("newest");
  const [visibleLimit, setVisibleLimit] = useState<number>(GRID_BATCH_SIZE);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const localPending = useLocalPendingTibos();
  const withdrawnSlugs = useWithdrawnSlugs();
  const [serverPending, setServerPending] = useState<PendingTibo[]>([]);

  const [selectedSlug, setSelectedSlug] = useState<string | null>(initialSlug);
  const [addModalOpen, setAddModalOpen] = useState(initialAddOpen);
  const [authError, setAuthError] = useState<string | null>(initialAuthError);
  const [shuffledOrder, setShuffledOrder] = useState<number[] | null>(null);
  const [desktopCols, setDesktopCols] = useState<number>(14);
  const [viewportGrid, setViewportGrid] = useState<{ cols: number; rows: number } | null>(null);
  const [todayDateKey, setTodayDateKey] = useState<string | null>(null);

  // Roulette spotlight state
  const [rouletteSlug, setRouletteSlug] = useState<string | null>(null);
  const rouletteTimerRef = useRef<number | null>(null);

  // Find the Original (Tibo Prime) mode
  const [findPrimeActive, setFindPrimeActive] = useState(false);
  const findPrimeStartRef = useRef<number>(0);
  const [findPrimeElapsed, setFindPrimeElapsed] = useState<number>(0);
  const [findPrimeMisses, setFindPrimeMisses] = useState<number>(0);
  const [findPrimeMessage, setFindPrimeMessage] = useState<string | null>(null);
  const [findPrimeWon, setFindPrimeWon] = useState<number | null>(null);
  const [findPrimeNewBest, setFindPrimeNewBest] = useState(false);
  const bestPrimeMs = useBestPrimeMs();

  // Compute UTC today date key on client mount so "/" stays statically cacheable.
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setTodayDateKey(new Date().toISOString().slice(0, 10));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleOpenAddFromQuery = useCallback(() => {
    setAddModalOpen(true);
  }, []);

  const handleAuthErrorFromQuery = useCallback((err: string) => {
    setAuthError(err);
  }, []);

  const clearContributorUrl = useCallback(() => {
    setContributorFilter(null);
    if (window.location.search.includes("contributor=")) {
      router.replace("/", { scroll: false });
    }
  }, [router]);

  const applyContributorFilter = useCallback(
    (handle: string) => {
      setSelectedSlug(null);
      setContributorFilter(handle);
      setQuery("");
      router.replace(`/?contributor=${encodeURIComponent(handle)}`, {
        scroll: false,
      });
    },
    [router]
  );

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
      const chromeHeight = 114;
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

  // Global "/" shortcut to focus Search cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (selectedSlug || addModalOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      setSearchOpen(true);
      window.requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedSlug, addModalOpen]);

  useEffect(() => {
    return () => {
      if (rouletteTimerRef.current) {
        window.clearTimeout(rouletteTimerRef.current);
      }
    };
  }, []);

  const visibleTibos = useMemo(() => {
    let base = TIBOS;
    if (contributorFilter) {
      const targetHandle = contributorFilter.toLowerCase();
      base = base.filter((t) => t.contributor?.toLowerCase() === targetHandle);
    }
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
      return [...base].sort(
        (a, b) => (orderMap.get(a.id) ?? a.id) - (orderMap.get(b.id) ?? b.id)
      );
    }

    return sortTibosForDisplay(base, sortOrder);
  }, [contributorFilter, query, shuffledOrder, sortOrder]);

  const displayedTibos = useMemo(
    () =>
      findPrimeActive
        ? visibleTibos
        : visibleTibos.slice(0, visibleLimit),
    [findPrimeActive, visibleLimit, visibleTibos]
  );

  const hasMoreTibos = !findPrimeActive && visibleTibos.length > displayedTibos.length;

  // All merged pending/queued items excluding live or freshly withdrawn slugs
  const allPendingTibos = useMemo(() => {
    const liveSlugs = new Set(TIBOS.map((t) => t.slug));
    const withdrawnSet = new Set(withdrawnSlugs);
    const seen = new Set<string>();
    const merged: PendingTibo[] = [];
    for (const item of [...serverPending, ...localPending]) {
      if (
        !liveSlugs.has(item.slug) &&
        !withdrawnSet.has(item.slug) &&
        !seen.has(item.slug)
      ) {
        seen.add(item.slug);
        merged.push(item);
      }
    }
    return merged;
  }, [localPending, serverPending, withdrawnSlugs]);

  // Filter pending Tibos alongside live Tibos during search / contributor filter
  const pendingTibos = useMemo(() => {
    if (findPrimeActive) return [];
    let list = allPendingTibos;
    if (contributorFilter) {
      const targetHandle = contributorFilter.toLowerCase();
      list = list.filter((p) => p.contributor.toLowerCase() === targetHandle);
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      const qHandle = q.replace(/^@/, "");
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q) ||
          (qHandle.length > 0 && p.contributor.toLowerCase().includes(qHandle))
      );
    }
    return list;
  }, [allPendingTibos, contributorFilter, findPrimeActive, query]);

  // Fill remaining row + viewport height + at least 1 extra open silhouette row
  const openSlotCount = useMemo(() => {
    if (query.trim() || contributorFilter || findPrimeActive || hasMoreTibos) {
      return 0;
    }
    const cols = viewportGrid?.cols ?? desktopCols;
    const viewportRows = viewportGrid?.rows ?? 6;
    const filled = displayedTibos.length + pendingTibos.length;
    const minRowsForContent = Math.ceil((filled + cols) / cols);
    const targetRows = Math.max(viewportRows, minRowsForContent);
    return Math.max(0, targetRows * cols - filled);
  }, [
    contributorFilter,
    desktopCols,
    displayedTibos.length,
    findPrimeActive,
    hasMoreTibos,
    pendingTibos.length,
    query,
    viewportGrid,
  ]);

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
    if (!selectedTibo) {
      updateTiboFavicon(null);
      return;
    }
    saveDiscoveredSlug(selectedTibo.slug);
    updateTiboFavicon(selectedTibo.image);
  }, [selectedTibo]);

  const stopRoulette = useCallback(() => {
    if (rouletteTimerRef.current) {
      window.clearTimeout(rouletteTimerRef.current);
      rouletteTimerRef.current = null;
    }
    setRouletteSlug(null);
  }, []);

  const handleOpenTibo = useCallback(
    (tibo: Tibo) => {
      stopRoulette();
      if (findPrimeActive && findPrimeWon === null) {
        if (tibo.slug === "prime") {
          const elapsed = Date.now() - findPrimeStartRef.current;
          const isNewBest = saveBestPrimeMs(elapsed);
          setFindPrimeElapsed(elapsed);
          setFindPrimeWon(elapsed);
          setFindPrimeNewBest(isNewBest);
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
    [findPrimeActive, findPrimeWon, stopRoulette]
  );

  const handleRandom = () => {
    stopRoulette();
    const pool = visibleTibos.length > 0 ? visibleTibos : TIBOS;
    if (pool.length === 0) return;
    if (pool.length === 1) {
      setSelectedSlug(pool[0].slug);
      return;
    }

    const winner = pool[Math.floor(Math.random() * pool.length)];
    const steps = Math.min(7, Math.max(4, pool.length * 2));
    const delays = [60, 70, 85, 100, 120, 145, 175];
    let step = 0;
    let lastSlug = "";

    const tick = () => {
      if (step >= steps) {
        setRouletteSlug(null);
        rouletteTimerRef.current = null;
        setSelectedSlug(winner.slug);
        return;
      }
      const candidates = pool.filter((t) => t.slug !== lastSlug);
      const next =
        candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0];
      lastSlug = next.slug;
      setRouletteSlug(next.slug);
      const wait = delays[Math.min(step, delays.length - 1)];
      step += 1;
      rouletteTimerRef.current = window.setTimeout(tick, wait);
    };

    tick();
  };

  const handleShuffle = () => {
    stopRoulette();
    const ids = TIBOS.map((t) => t.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledOrder(ids);
  };

  const startFindPrime = () => {
    stopRoulette();
    setQuery("");
    clearContributorUrl();
    handleShuffle();
    setFindPrimeActive(true);
    setFindPrimeWon(null);
    setFindPrimeNewBest(false);
    setFindPrimeMisses(0);
    setFindPrimeMessage("Find #001 Tibo Prime");
    findPrimeStartRef.current = Date.now();
    setFindPrimeElapsed(0);
  };

  const exitFindPrime = () => {
    setFindPrimeActive(false);
    setFindPrimeWon(null);
    setFindPrimeNewBest(false);
    setFindPrimeMessage(null);
  };

  const handleResetHome = () => {
    stopRoulette();
    setShuffledOrder(null);
    setQuery("");
    clearContributorUrl();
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

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F5F0] text-[#171614]">
      <Suspense fallback={null}>
        <UrlParamSync
          onContributorParam={setContributorFilter}
          onAddOpenParam={handleOpenAddFromQuery}
          onAuthErrorParam={handleAuthErrorFromQuery}
        />
      </Suspense>
      {/* Minimal Single-Row Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[#171614]/10 bg-[#F7F5F0]/92 backdrop-blur-md">
        <div className="flex h-14 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={handleResetHome}
              className="inline-flex shrink-0 items-center hover:opacity-85 transition-opacity cursor-pointer"
            >
              <BrandLogo />
            </button>
            <span className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[11px] leading-none text-[#737069] tabular-nums">
              <span>
                {totalCount} {totalCount === 1 ? "Tibo" : "Tibos"}
              </span>
              {allPendingTibos.length > 0 && (
                <>
                  <span className="text-[#171614]/25" aria-hidden="true">·</span>
                  <span>{allPendingTibos.length} waiting</span>
                </>
              )}
            </span>
          </div>

          <nav className="flex items-center gap-1 sm:gap-2 text-[13px] font-medium">
            <AnimatePresence mode="wait" initial={false}>
              {searchOpen ? (
                <motion.div
                  key="search-input"
                  initial={{ opacity: 0, width: 32 }}
                  animate={{ opacity: 1, width: "auto" }}
                  exit={{ opacity: 0, width: 32 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="flex h-8 items-center gap-1.5 overflow-hidden rounded-[2px] border border-[#171614]/15 bg-[#EFECE5] px-2.5"
                >
                  <Search className="h-3.5 w-3.5 shrink-0 text-[#7A766D]" />
                  <input
                    ref={searchInputRef}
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
                    placeholder="Search... (/)"
                    className="w-24 sm:w-36 bg-transparent text-xs text-[#171614] placeholder:text-[#7A766D] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setSearchOpen(false);
                    }}
                    aria-label="Clear search"
                    className="rounded-[2px] text-[#7A766D] hover:text-[#171614] transition-colors cursor-pointer"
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
                  title="Search (/)"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] text-[#6B675F] hover:bg-[#171614]/5 hover:text-[#171614] transition-colors cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5" />
                </motion.button>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={handleShuffle}
              className="hidden sm:inline-flex h-8 items-center rounded-[2px] px-2.5 text-[#6B675F] hover:text-[#171614] transition-colors cursor-pointer"
            >
              Shuffle
            </button>
            <button
              type="button"
              onClick={findPrimeActive ? exitFindPrime : startFindPrime}
              className={`hidden md:inline-flex h-8 items-center rounded-[2px] px-2.5 transition-colors cursor-pointer ${
                findPrimeActive
                  ? "bg-[#171614] text-[#FCFBF8]"
                  : "text-[#6B675F] hover:text-[#171614]"
              }`}
            >
              Find Prime
            </button>
            <button
              type="button"
              onClick={handleRandom}
              className="hidden sm:inline-flex h-8 items-center rounded-[2px] px-2.5 text-[#6B675F] hover:text-[#171614] transition-colors cursor-pointer"
            >
              Random
            </button>
            <Link
              href="/contributors"
              className="hidden md:inline-flex h-8 items-center rounded-[2px] px-2.5 text-[#6B675F] hover:text-[#171614] transition-colors"
            >
              Contributors
            </Link>
            <Link
              href="/about"
              className="hidden sm:inline-flex h-8 items-center rounded-[2px] px-2.5 text-[#6B675F] hover:text-[#171614] transition-colors"
            >
              About
            </Link>

            <button
              type="button"
              onClick={() => {
                stopRoulette();
                setShuffledOrder(null);
                setSortOrder((prev) => (prev === "newest" ? "oldest" : "newest"));
              }}
              title={
                sortOrder === "newest"
                  ? "Showing newest first (after Prime & Featured) — click for oldest first"
                  : "Showing oldest first (after Prime & Featured) — click for newest first"
              }
              className="hidden sm:inline-flex h-8 items-center gap-1 rounded-[2px] px-2 text-[#6B675F] hover:text-[#171614] transition-colors cursor-pointer"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              <span>{sortOrder === "newest" ? "Newest" : "Oldest"}</span>
            </button>

            <div className="hidden lg:flex h-8 items-center overflow-hidden rounded-[2px] border border-[#171614]/12 bg-[#FAF8F4] text-xs text-[#6B675F]">
              <button
                type="button"
                onClick={() => setDesktopCols((c) => Math.min(16, c + 1))}
                aria-label="Zoom out grid"
                title="Smaller tiles"
                className="h-full px-2 hover:bg-[#171614]/5 hover:text-[#171614] transition-colors cursor-pointer"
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
                className="h-full px-2 hover:bg-[#171614]/5 hover:text-[#171614] transition-colors cursor-pointer"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              aria-label="Add Tibo"
              className="ml-0.5 sm:ml-1 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[2px] bg-[#171614] px-2.5 sm:px-3 text-xs font-medium text-[#FAF8F4] hover:bg-[#2B2926] transition-all active:scale-[0.98] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className={searchOpen ? "hidden sm:inline" : ""}>Add Tibo</span>
            </button>

            <MobileNavMenu
              className="md:hidden"
              items={[
                {
                  label: sortOrder === "newest" ? "Sort: Newest" : "Sort: Oldest",
                  onClick: () => {
                    stopRoulette();
                    setShuffledOrder(null);
                    setSortOrder((prev) => (prev === "newest" ? "oldest" : "newest"));
                  },
                },
                { label: "Random", onClick: handleRandom },
                { label: "Shuffle", onClick: handleShuffle },
                {
                  label: findPrimeActive ? "Exit Find Prime" : "Find Prime",
                  onClick: findPrimeActive ? exitFindPrime : startFindPrime,
                  active: findPrimeActive,
                },
                { label: "Contributors", href: "/contributors" },
                { label: "About", href: "/about" },
              ]}
            />
          </nav>
        </div>

        <AnimatePresence>
          {contributorFilter && !findPrimeActive && (
            <motion.div
              key="contributor-filter-banner"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-[#171614]/10 bg-[#EFECE5] text-xs text-[#171614]"
            >
              <div className="flex items-center justify-between px-4 py-1.5 sm:px-6 lg:px-8">
                <span className="font-mono text-[11px] text-[#5F5C55]">
                  Showing Tibos by{" "}
                  <strong className="font-semibold text-[#171614]">
                    @{contributorFilter}
                  </strong>{" "}
                  ({visibleTibos.length} live
                  {pendingTibos.length > 0 ? `, ${pendingTibos.length} waiting` : ""})
                </span>
                <button
                  type="button"
                  onClick={clearContributorUrl}
                  className="inline-flex items-center gap-1 rounded-[2px] border border-[#171614]/15 bg-[#FAF8F4] px-2 py-0.5 text-[11px] font-medium hover:border-[#171614]/40 transition-colors cursor-pointer"
                >
                  <span>Clear</span>
                  <X className="h-3 w-3" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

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
                <div className="flex flex-wrap items-center gap-4">
                  <span className="font-medium">{findPrimeMessage}</span>
                  <span className="font-mono opacity-75 tabular-nums">
                    {(findPrimeElapsed / 1000).toFixed(2)}s
                  </span>
                  <span className="hidden sm:inline font-mono opacity-75 tabular-nums">
                    Misses: {findPrimeMisses}
                  </span>
                  {bestPrimeMs !== null && (
                    <span className="font-mono opacity-85 tabular-nums">
                      {findPrimeNewBest
                        ? `New best: ${(bestPrimeMs / 1000).toFixed(2)}s`
                        : `Best: ${(bestPrimeMs / 1000).toFixed(2)}s`}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={exitFindPrime}
                  className="rounded-[2px] border border-[#FCFBF8]/30 px-2.5 py-0.5 text-xs hover:bg-[#FCFBF8] hover:text-[#171614] transition-colors cursor-pointer"
                >
                  Exit
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Live Tibos + Pending Approval + Open Silhouette Slots */}
      <main className="flex-1 bg-[#E3DED2] p-[2px]">
        {visibleTibos.length === 0 && pendingTibos.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[2px] bg-[#F7F5F0] py-32 text-center">
            <p className="text-sm text-[#737069]">
              {contributorFilter
                ? `No Tibos found for @${contributorFilter}.`
                : `No Tibos matched "${query}".`}
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                clearContributorUrl();
              }}
              className="mt-3 rounded-[2px] bg-[#171614] px-4 py-1.5 text-xs font-medium text-[#FCFBF8] hover:opacity-85 transition-opacity cursor-pointer"
            >
              Show all
            </button>
          </div>
        ) : (
          <div
            style={{ "--tibo-cols-desktop": String(desktopCols) } as React.CSSProperties}
            className="grid grid-cols-3 gap-[2px] sm:grid-cols-5 md:grid-cols-6 lg:[grid-template-columns:repeat(var(--tibo-cols-desktop,14),minmax(0,1fr))]"
          >
            {/* Live Approved Tibos */}
            {displayedTibos.map((tibo, index) => (
              <motion.button
                key={tibo.slug}
                layout={displayedTibos.length <= 120 ? "position" : false}
                transition={{
                  layout: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
                }}
                type="button"
                onClick={() => handleOpenTibo(tibo)}
                className={`group relative aspect-square w-full overflow-hidden rounded-[2px] bg-[#E8E4DA] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#171614] cursor-pointer ${
                  rouletteSlug === tibo.slug
                    ? "z-10 ring-2 ring-[#171614] scale-[1.03]"
                    : ""
                }`}
              >
                <GalleryImage
                  src={tibo.image}
                  alt={findPrimeActive ? "Tibo variation" : tibo.name}
                  loading={index < 42 ? "eager" : "lazy"}
                  wrapperClassName="transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                />
                {!findPrimeActive && tibo.featured && (
                  <span className="pointer-events-none absolute top-1.5 left-1.5 rounded-[2px] bg-[#171614]/88 px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wider text-[#FAF8F4]">
                    {tibo.sponsorLabel?.trim() || "Featured"}
                  </span>
                )}
                {!findPrimeActive && !tibo.featured && isTiboAddedToday(tibo.createdAt, todayDateKey) && (
                  <span className="pointer-events-none absolute top-1.5 left-1.5 rounded-[2px] bg-[#171614]/84 px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wider text-[#FAF8F4]">
                    Today
                  </span>
                )}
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
                className="group relative aspect-square w-full overflow-hidden rounded-[2px] bg-[#EFECE4] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#171614]"
              >
                <TiboSilhouette variant="pending" eager />
                <span className="absolute top-1.5 left-1.5 rounded-[2px] bg-[#171614]/88 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wider text-[#FAF8F4]">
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

            {/* Open Silhouettes (+ Add Tibo, no slot reservation numbers) */}
            {Array.from({ length: openSlotCount }).map((_, idx) => (
              <button
                key={`open-slot-${idx}`}
                type="button"
                onClick={() => setAddModalOpen(true)}
                aria-label="Add a Tibo"
                className="group relative aspect-square w-full overflow-hidden rounded-[2px] bg-[#F3F0E9] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#171614] cursor-pointer"
              >
                <div className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.02]">
                  <TiboSilhouette eager={idx < 48} />
                </div>
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-all duration-200 ease-out group-hover:opacity-100">
                  <span className="inline-flex scale-95 items-center gap-1 rounded-[2px] bg-[#171614] px-2 py-1 text-[10.5px] font-medium text-[#FAF8F4] shadow-sm transition-transform duration-200 ease-out group-hover:scale-100">
                    <Plus className="h-3 w-3" />
                    Add
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}

        {hasMoreTibos && (
          <div className="flex justify-center bg-[#F7F5F0] py-6">
            <button
              type="button"
              onClick={() => setVisibleLimit((n) => n + GRID_BATCH_SIZE)}
              className="inline-flex h-9 items-center gap-2 rounded-[2px] border border-[#171614]/15 bg-[#FFFEFB] px-5 text-xs font-medium text-[#171614] hover:border-[#171614]/40 hover:bg-[#EFECE4] transition-colors cursor-pointer"
            >
              <span>
                Load more ({visibleTibos.length - displayedTibos.length} remaining)
              </span>
            </button>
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
        isToday={Boolean(
          selectedTibo && isTiboAddedToday(selectedTibo.createdAt, todayDateKey)
        )}
        onFilterContributor={applyContributorFilter}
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
        onWithdrawn={(slug) => {
          setServerPending((prev) => prev.filter((p) => p.slug !== slug));
        }}
        pendingTibos={allPendingTibos}
        authError={authError}
      />
    </div>
  );
}
