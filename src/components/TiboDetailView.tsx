"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { Tibo } from "@/types/tibo";
import { TIBOS, formatTiboNumber, isTiboAddedToday } from "@/lib/tibos";
import { saveDiscoveredSlug, updateTiboFavicon } from "@/lib/storage";
import { BrandLogo } from "./BrandLogo";
import { Breadcrumbs } from "./Breadcrumbs";
import { MobileNavMenu } from "./MobileNavMenu";
import { SiteFooter } from "./SiteFooter";
import { TiboCard } from "./TiboCard";

interface TiboDetailViewProps {
  tibo: Tibo;
  prevTibo: Tibo;
  nextTibo: Tibo;
}

export function TiboDetailView({ tibo, prevTibo, nextTibo }: TiboDetailViewProps) {
  const [todayDateKey, setTodayDateKey] = useState<string | null>(null);

  useEffect(() => {
    saveDiscoveredSlug(tibo.slug);
    updateTiboFavicon(tibo.image);
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setTodayDateKey(new Date().toISOString().slice(0, 10));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [tibo.slug, tibo.image]);

  const currentIndex = TIBOS.findIndex((t) => t.slug === tibo.slug);

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F5F0] text-[#171614]">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#171614]/10 bg-[#F7F5F0]/92 px-4 backdrop-blur-md sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Link href="/" className="inline-flex items-center hover:opacity-85 transition-opacity">
            <BrandLogo />
          </Link>
          <span className="inline-flex items-center font-mono text-[11px] leading-none text-[#737069] tabular-nums">
            {formatTiboNumber(tibo.id)}
          </span>
        </div>

        <nav className="flex items-center gap-1.5 sm:gap-2 text-[13px] font-medium">
          <Link
            href="/"
            className="hidden sm:inline-flex h-8 items-center rounded-[2px] px-2.5 text-[#6B675F] hover:text-[#171614] transition-colors"
          >
            All Tibos
          </Link>
          <Link
            href="/contributors"
            className="hidden sm:inline-flex h-8 items-center rounded-[2px] px-2.5 text-[#6B675F] hover:text-[#171614] transition-colors"
          >
            Contributors
          </Link>
          <Link
            href="/about"
            className="hidden sm:inline-flex h-8 items-center rounded-[2px] px-2.5 text-[#6B675F] hover:text-[#171614] transition-colors"
          >
            About
          </Link>
          <Link
            href="/?add_tibo=1"
            className="inline-flex h-8 items-center gap-1.5 rounded-[2px] bg-[#171614] px-2.5 sm:px-3 text-xs font-medium text-[#FAF8F4] hover:bg-[#2B2926] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Tibo</span>
          </Link>
          <MobileNavMenu
            className="sm:hidden"
            items={[
              { label: "All Tibos", href: "/" },
              { label: "Contributors", href: "/contributors" },
              { label: "About", href: "/about" },
            ]}
          />
        </nav>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4 py-6 sm:px-6 sm:py-8">
        <Breadcrumbs
          items={[
            { label: "All Tibos", href: "/" },
            { label: `${formatTiboNumber(tibo.id)} ${tibo.name}` },
          ]}
          className="mb-3.5 w-full max-w-[min(392px,calc(100vw-2rem))]"
        />
        <TiboCard
          tibo={tibo}
          currentIndex={currentIndex >= 0 ? currentIndex : undefined}
          totalCount={TIBOS.length}
          isToday={isTiboAddedToday(tibo.createdAt, todayDateKey)}
          prevHref={`/tibo/${prevTibo.slug}`}
          nextHref={`/tibo/${nextTibo.slug}`}
          showPermalink={false}
        />
      </main>

      <SiteFooter />
    </div>
  );
}
