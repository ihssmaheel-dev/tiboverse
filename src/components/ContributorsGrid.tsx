"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search, X } from "lucide-react";
import {
  type ContributorSummary,
  formatTiboNumber,
} from "@/lib/tibos";
import { ContributorAvatar } from "./ContributorAvatar";
import { GalleryImage } from "./GalleryImage";

const PAGE_SIZE = 60;

interface ContributorsGridProps {
  contributors: ContributorSummary[];
}

export function ContributorsGrid({ contributors }: ContributorsGridProps) {
  const [query, setQuery] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  const ranked = useMemo(
    () => contributors.map((entry, idx) => ({ entry, rank: idx + 1 })),
    [contributors]
  );

  const filtered = useMemo(() => {
    const clean = query.trim().toLowerCase().replace(/^@/, "");
    if (!clean) return ranked;
    return ranked.filter(
      ({ entry }) =>
        entry.handle.toLowerCase().includes(clean) ||
        entry.tibos.some((t) => t.name.toLowerCase().includes(clean))
    );
  }, [query, ranked]);

  const displayed = filtered.slice(0, visibleLimit);
  const hasMore = filtered.length > displayed.length;
  const showSearch = contributors.length >= 6;

  return (
    <>
      {showSearch && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex h-8 w-full max-w-xs items-center gap-1.5 rounded-[2px] border border-[#171614]/15 bg-[#FFFEFB] px-2.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#7A766D]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search @username..."
              aria-label="Search contributors"
              className="w-full bg-transparent text-xs text-[#171614] placeholder:text-[#918D84] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear contributor search"
                className="text-[#7A766D] hover:text-[#171614] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {query && (
            <span className="font-mono text-[11px] text-[#737069] tabular-nums">
              {filtered.length} {filtered.length === 1 ? "match" : "matches"}
            </span>
          )}
        </div>
      )}

      {displayed.length === 0 ? (
        <div className="mt-4 rounded-[2px] border border-[#171614]/10 bg-[#FFFEFB] py-12 text-center">
          <p className="text-xs text-[#737069]">
            No builders matched &ldquo;{query}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="mt-3 rounded-[2px] bg-[#171614] px-3.5 py-1.5 text-xs font-medium text-[#FAF8F4] cursor-pointer"
          >
            Show all
          </button>
        </div>
      ) : (
        <section className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {displayed.map(({ entry, rank }) => {
            const newestFirst = [...entry.tibos].sort((a, b) => b.id - a.id);
            const maxVisible = 5;
            const hasOverflow = newestFirst.length > maxVisible;
            const visibleThumbs = hasOverflow
              ? newestFirst.slice(0, maxVisible - 1)
              : newestFirst;
            const overflowCount = hasOverflow
              ? newestFirst.length - (maxVisible - 1)
              : 0;

            return (
              <article
                key={entry.handle}
                className="rounded-[2px] border border-[#171614]/12 bg-[#FFFEFB] p-3.5 transition-colors hover:border-[#171614]/30"
              >
                {/* Header: Avatar + Handle + Rank/Count */}
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Link
                      href={`/?contributor=${encodeURIComponent(entry.handle)}`}
                      className="shrink-0 hover:opacity-90 transition-opacity"
                    >
                      <ContributorAvatar handle={entry.handle} size={36} />
                    </Link>
                    <div className="min-w-0">
                      <Link
                        href={`/?contributor=${encodeURIComponent(entry.handle)}`}
                        className="block truncate text-[13.5px] font-semibold tracking-[-0.01em] text-[#171614] hover:underline underline-offset-4"
                      >
                        @{entry.handle}
                      </Link>
                      <a
                        href={`https://github.com/${encodeURIComponent(entry.handle)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 text-[11px] text-[#737069] hover:text-[#171614] transition-colors"
                      >
                        <span>GitHub</span>
                        <ArrowUpRight className="h-2.5 w-2.5" />
                      </a>
                    </div>
                  </div>

                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <span className="block text-[11px] font-semibold text-[#171614]">
                      {entry.count} {entry.count === 1 ? "Tibo" : "Tibos"}
                    </span>
                    <span className="block text-[10px] text-[#8A867D]">
                      #{String(rank).padStart(2, "0")}
                    </span>
                  </div>
                </div>

                {/* Bottom Strip: Newest Thumbnails + Filter Action */}
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#171614]/8 pt-2.5">
                  <div className="flex items-center gap-1">
                    {visibleThumbs.map((tibo) => (
                      <Link
                        key={tibo.slug}
                        href={`/tibo/${tibo.slug}`}
                        title={`${formatTiboNumber(tibo.id)} ${tibo.name}`}
                        className="group relative h-8 w-8 sm:h-9 sm:w-9 shrink-0 overflow-hidden rounded-[2px] border border-[#171614]/12 bg-[#EFECE4]"
                      >
                        <GalleryImage
                          src={tibo.image}
                          alt={tibo.name}
                          wrapperClassName="transition-transform duration-200 group-hover:scale-105"
                        />
                      </Link>
                    ))}
                    {overflowCount > 0 && (
                      <Link
                        href={`/?contributor=${encodeURIComponent(entry.handle)}`}
                        title={`View all ${entry.count} Tibos by @${entry.handle}`}
                        className="inline-flex h-8 min-w-8 sm:h-9 sm:min-w-9 items-center justify-center rounded-[2px] border border-[#171614]/14 bg-[#F3F0E8] px-1.5 font-mono text-[11px] font-medium text-[#171614] hover:border-[#171614]/40 transition-colors tabular-nums"
                      >
                        +{overflowCount}
                      </Link>
                    )}
                  </div>

                  <Link
                    href={`/?contributor=${encodeURIComponent(entry.handle)}`}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-[2px] bg-[#F3F0E8] px-2.5 text-[11.5px] font-medium text-[#171614] hover:bg-[#E8E3D7] transition-colors"
                  >
                    <span>View grid</span>
                    <ArrowUpRight className="h-3 w-3 text-[#6B675F]" />
                  </Link>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {hasMore && (
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}
            className="inline-flex h-9 items-center rounded-[2px] border border-[#171614]/15 bg-[#FFFEFB] px-5 text-xs font-medium text-[#171614] hover:border-[#171614]/40 hover:bg-[#EFECE4] transition-colors cursor-pointer"
          >
            Load more ({filtered.length - displayed.length} remaining)
          </button>
        </div>
      )}
    </>
  );
}
