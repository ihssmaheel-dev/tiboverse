"use client";

import { useEffect } from "react";
import Link from "next/link";
import type { Tibo } from "@/types/tibo";
import { GITHUB_REPO_URL, TIBOS, formatTiboNumber } from "@/lib/tibos";
import { saveDiscoveredSlug, updateTiboFavicon } from "@/lib/storage";
import { GitHubIcon } from "./GitHubIcon";
import { TiboCard } from "./TiboCard";

interface TiboDetailViewProps {
  tibo: Tibo;
  prevTibo: Tibo;
  nextTibo: Tibo;
}

export function TiboDetailView({ tibo, prevTibo, nextTibo }: TiboDetailViewProps) {
  useEffect(() => {
    saveDiscoveredSlug(tibo.slug);
    updateTiboFavicon(tibo.image);
  }, [tibo.slug, tibo.image]);

  const currentIndex = TIBOS.findIndex((t) => t.slug === tibo.slug);

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F5F0] text-[#171614]">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#171614]/10 bg-[#F7F5F0]/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
        <div className="flex items-baseline gap-3">
          <Link href="/" className="text-[17px] font-semibold tracking-[-0.025em]">
            tiboverse.
          </Link>
          <span className="font-mono text-xs text-[#737069] tabular-nums">
            {formatTiboNumber(tibo.id)}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[13px] font-medium">
          <Link
            href="/"
            className="px-2.5 py-1.5 text-[#6B675F] hover:text-[#171614] transition-colors"
          >
            All Tibos
          </Link>
          <Link
            href="/about"
            className="px-2.5 py-1.5 text-[#6B675F] hover:text-[#171614] transition-colors"
          >
            About
          </Link>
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
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <TiboCard
          tibo={tibo}
          currentIndex={currentIndex >= 0 ? currentIndex : undefined}
          totalCount={TIBOS.length}
          prevHref={`/tibo/${prevTibo.slug}`}
          nextHref={`/tibo/${nextTibo.slug}`}
          showPermalink={false}
        />
      </main>

      <footer className="border-t border-[#171614]/10 px-4 py-5 text-center text-xs text-[#737069]">
        One Tibo. Infinite possibilities.
      </footer>
    </div>
  );
}
