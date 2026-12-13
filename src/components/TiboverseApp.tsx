"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus, Search, X } from "lucide-react";
import type { PendingTibo, Tibo } from "@/types/tibo";
import { GITHUB_REPO_URL, TIBOS, formatTiboNumber } from "@/lib/tibos";
import { GitHubIcon } from "./GitHubIcon";
import {
  consumeTiboQuota,
  resetTiboQuota,
  saveDiscoveredSlug,
  updateTiboFavicon,
  useDiscoveredSlugs,
  useLocalPendingTibos,
  useTiboQuota,
} from "@/lib/storage";
import { TiboModal } from "./TiboModal";
import { AddTiboModal } from "./AddTiboModal";

interface TiboverseAppProps {
  initialSlug?: string | null;
  initialAddOpen?: boolean;
  initialAuthError?: string | null;
}

function TiboSilhouette({ muted = false }: { muted?: boolean }) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={`h-full w-full ${muted ? "text-[#DCD7CB]" : "text-[#D4CFC2]"}`}
      fill="currentColor"
    >
      {/* Subtle tilted head-and-shoulders silhouette matching Tibo Prime */}
      <g transform="rotate(6 52 46)">
        <ellipse cx="52" cy="40" rx="16.5" ry="20.5" />
      </g>
      <path d="M43 57 L60 57 L62 67 C75 71 84 82 88 100 L14 100 C18 82 28 71 41 67 Z" />
    </svg>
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
  const quota = useTiboQuota();
  const localPending = useLocalPendingTibos();
  const [serverPending, setServerPending] = useState<PendingTibo[]>([]);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const resetTimerRef = useRef<number | null>(null);

  const [selectedSlug, setSelectedSlug] = useState<string | null>(initialSlug);
  const [addModalOpen, setAddModalOpen] = useState(initialAddOpen);
  const [authError] = useState<string | null>(initialAuthError);
  const [shuffledOrder, setShuffledOrder] = useState<number[] | null>(null);
  const [desktopCols, setDesktopCols] = useState<number>(9);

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

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    };
  }, []);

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
          t.variationNote.toLowerCase().includes(q) ||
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

  // Merge pending PRs & current-browser submissions, excluding any already live
  const pendingTibos = useMemo(() => {
    if (query.trim() || findPrimeActive) return [];
    const liveSlugs = new Set(TIBOS.map((t) => t.slug));
    const seen = new Set<string>();
    const merged: PendingTibo[] = [];
    for (const item of [...localPending, ...serverPending]) {
      if (!liveSlugs.has(item.slug) && !seen.has(item.slug)) {
        seen.add(item.slug);
        merged.push(item);
      }
    }
    return merged;
  }, [findPrimeActive, localPending, query, serverPending]);

  // Fill remaining row + 1 clean extra row with open "+ Add Tibo" silhouette slots
  const openSlotCount = useMemo(() => {
    if (query.trim() || findPrimeActive) return 0;
    const filled = visibleTibos.length + pendingTibos.length;
    const targetTotal = Math.max(
      desktopCols * 2,
      Math.ceil((filled + 4) / desktopCols) * desktopCols
    );
    return Math.max(4, targetTotal - filled);
  }, [desktopCols, findPrimeActive, pendingTibos.length, query, visibleTibos.length]);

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
    consumeTiboQuota(5);
    updateTiboFavicon(selectedTibo.image);
  }, [selectedTibo]);

  const handleResetQuota = () => {
    resetTiboQuota();
    setResetMessage("We learn. We reset. Enjoy.");
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    resetTimerRef.current = window.setTimeout(() => {
      setResetMessage(null);
    }, 3200);
  };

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
      <header className="sticky top-0 z-30 border-b border-[#171614]/10 bg-[#F7F5F0]/95 backdrop-blur-md">
        <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-baseline gap-3">
            <button
              type="button"
              onClick={handleResetHome}
              className="text-[17px] font-semibold tracking-[-0.025em] text-[#171614] cursor-pointer"
            >
              tiboverse.
            </button>
            <span className="hidden sm:inline text-xs text-[#737069] tabular-nums">
              {totalCount} {totalCount === 1 ? "Tibo" : "Tibos"}
            </span>
            <span className="hidden md:inline text-xs text-[#918D84] tabular-nums">
              · {discoveredCount}/{totalCount} seen
            </span>
          </div>

          <nav className="flex items-center gap-1 sm:gap-2 text-[13px] font-medium">
            {searchOpen ? (
              <div className="flex items-center gap-1.5 border border-[#171614]/15 bg-[#EFECE5] px-2.5 py-1">
                <Search className="h-3.5 w-3.5 text-[#7A766D]" />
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
                  className="text-[#7A766D] hover:text-[#171614] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search Tibos"
                className="inline-flex h-8 w-8 items-center justify-center text-[#6B675F] hover:bg-[#171614]/6 hover:text-[#171614] transition-colors cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" />
              </button>
            )}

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
              className="inline-flex items-center gap-1 border border-[#171614]/20 bg-[#FCFBF8] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#171614] hover:border-[#171614] hover:bg-[#EFECE4] transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Tibo</span>
            </button>

            <div className="hidden lg:flex items-center border border-[#171614]/15 bg-[#EFECE5] text-xs text-[#6B675F]">
              <button
                type="button"
                onClick={() => setDesktopCols((c) => Math.min(14, c + 1))}
                aria-label="Zoom out grid"
                title="Smaller tiles"
                className="px-2 py-1 hover:bg-[#171614]/8 hover:text-[#171614] transition-colors cursor-pointer"
              >
                −
              </button>
              <span className="w-7 text-center font-mono text-[11px] text-[#171614] tabular-nums">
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

        {/* Transient Status Bars */}
        {resetMessage ? (
          <div className="border-t border-[#171614]/10 bg-[#171614] px-4 py-1.5 text-center text-xs text-[#FCFBF8]">
            {resetMessage}
          </div>
        ) : quota === 0 && !findPrimeActive ? (
          <div className="flex items-center justify-between gap-4 border-t border-[#171614]/10 bg-[#EFECE5] px-4 py-1.5 text-xs text-[#171614] sm:px-6 lg:px-8">
            <span>Tibo browsing limit reached (0%). You can keep browsing, or reset your limits.</span>
            <button
              type="button"
              onClick={handleResetQuota}
              className="shrink-0 bg-[#171614] px-2.5 py-0.5 text-[11px] font-medium text-[#FCFBF8] hover:opacity-85 transition-opacity cursor-pointer"
            >
              Reset
            </button>
          </div>
        ) : null}

        {findPrimeActive && (
          <div className="flex items-center justify-between border-t border-[#171614]/10 bg-[#171614] px-4 py-2 text-xs text-[#FCFBF8] sm:px-6 lg:px-8">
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
        )}
      </header>

      {/* Live Tibos + Pending Approval + Open Silhouette Slots */}
      <main className="flex-1 p-[2px]">
        {visibleTibos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-32 text-center">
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
            className="grid grid-cols-3 gap-[2px] sm:grid-cols-5 md:grid-cols-6 lg:[grid-template-columns:repeat(var(--tibo-cols-desktop,9),minmax(0,1fr))]"
          >
            {/* Live Approved Tibos */}
            {visibleTibos.map((tibo, index) => (
              <button
                key={tibo.slug}
                type="button"
                onClick={() => handleOpenTibo(tibo)}
                className="group relative aspect-square w-full overflow-hidden bg-[#EFECE5] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#171614] cursor-pointer"
              >
                <img
                  src={tibo.image}
                  alt={findPrimeActive ? "Tibo variation" : tibo.name}
                  loading={index < 36 ? "eager" : "lazy"}
                  className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                />
                {!findPrimeActive && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-baseline justify-between bg-[#171614]/82 px-2 py-1 text-[#FCFBF8] opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                    <span className="truncate text-[11px] font-medium">
                      {tibo.name}
                    </span>
                    <span className="ml-1.5 shrink-0 font-mono text-[10px] opacity-70 tabular-nums">
                      {tibo.contributor ? `@${tibo.contributor}` : formatTiboNumber(tibo.id)}
                    </span>
                  </div>
                )}
              </button>
            ))}

            {/* Pending Community Submissions (Waiting for Approval) */}
            {pendingTibos
              .filter((item) => item.prUrl.startsWith("https://github.com/"))
              .map((item) => {
                const safeHandle = /^[a-zA-Z0-9-]+$/.test(item.contributor)
                  ? item.contributor
                  : "community";
                return (
              <a
                key={item.id}
                href={item.prUrl}
                target="_blank"
                rel="noreferrer"
                title={`Waiting for approval — ${item.name} by @${safeHandle}`}
                className="group relative aspect-square w-full overflow-hidden bg-[#EAE6DC] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#171614]"
              >
                <TiboSilhouette muted />
                <span className="absolute top-1.5 left-1.5 bg-[#171614]/85 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wider text-[#FAF8F4]">
                  Waiting
                </span>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#171614]/82 px-2 py-1 text-[#FCFBF8]">
                  <div className="truncate text-[11px] font-medium">
                    {item.name}
                  </div>
                  <div className="truncate text-[10px] opacity-70">
                    Waiting · @{safeHandle}
                  </div>
                </div>
              </a>
                );
              })}

            {/* Open Silhouette Slots (+ Add Tibo) */}
            {Array.from({ length: openSlotCount }).map((_, idx) => (
              <button
                key={`open-slot-${idx}`}
                type="button"
                onClick={() => setAddModalOpen(true)}
                aria-label="Add a new Tibo"
                className="group relative aspect-square w-full overflow-hidden bg-[#EFECE5] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#171614] cursor-pointer"
              >
                <div className="h-full w-full transition-opacity duration-150 group-hover:opacity-65">
                  <TiboSilhouette />
                </div>
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                  <span className="inline-flex items-center gap-1 bg-[#171614] px-2 py-1 text-[11px] font-medium text-[#FAF8F4]">
                    <Plus className="h-3 w-3" />
                    Add Tibo
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-[#171614]/10 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-[#171614]">
              One Tibo. Infinite possibilities.
            </p>
            <p className="mt-0.5 text-xs text-[#737069]">
              We learn. We reset. Enjoy. · An unofficial community experiment.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#737069]">
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="hover:text-[#171614] transition-colors cursor-pointer"
            >
              Add Tibo
            </button>
            <button
              type="button"
              onClick={handleResetQuota}
              className="hover:text-[#171614] transition-colors cursor-pointer"
            >
              Reset limits
            </button>
            <Link href="/about" className="hover:text-[#171614] transition-colors">
              About
            </Link>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub repository"
              className="inline-flex items-center gap-1 hover:text-[#171614] transition-colors"
            >
              <GitHubIcon className="h-3.5 w-3.5" />
              <span>GitHub</span>
            </a>
          </div>
        </div>
      </footer>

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
        onClose={() => setAddModalOpen(false)}
        onSubmitted={(item) => {
          setServerPending((prev) => [item, ...prev.filter((p) => p.slug !== item.slug)]);
        }}
        authError={authError}
      />
    </div>
  );
}
