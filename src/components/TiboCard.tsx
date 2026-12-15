"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  Download,
  Frame,
  Link2,
  X,
} from "lucide-react";
import type { Tibo } from "@/types/tibo";
import {
  buildShareOnXUrl,
  formatTiboDate,
  formatTiboNumber,
  isSafeHttpUrl,
  isValidGitHubHandle,
} from "@/lib/tibos";
import { exportPolaroidCardPng } from "@/lib/cardExport";
import { ContributorAvatar } from "./ContributorAvatar";
import { GalleryImage } from "./GalleryImage";

interface TiboCardProps {
  tibo: Tibo;
  totalCount?: number;
  currentIndex?: number;
  onPrev?: () => void;
  onNext?: () => void;
  prevHref?: string;
  nextHref?: string;
  onClose?: () => void;
  onFilterContributor?: (handle: string) => void;
  isToday?: boolean;
  showPermalink?: boolean;
}

export function TiboCard({
  tibo,
  totalCount,
  currentIndex,
  onPrev,
  onNext,
  prevHref,
  nextHref,
  onClose,
  onFilterContributor,
  isToday = false,
  showPermalink = true,
}: TiboCardProps) {
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [savingCard, setSavingCard] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const linkCopied = copiedSlug === tibo.slug;
  const formattedDate = formatTiboDate(tibo.createdAt);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyLink = async () => {
    const url = `${window.location.origin}/tibo/${tibo.slug}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = url;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
    setCopiedSlug(tibo.slug);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(
      () => setCopiedSlug((cur) => (cur === tibo.slug ? null : cur)),
      1800
    );
  };

  const handleSave = () => {
    const a = document.createElement("a");
    a.href = tibo.image;
    a.download = `${tibo.slug}.webp`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleSaveCard = async () => {
    if (savingCard) return;
    setSavingCard(true);
    try {
      await exportPolaroidCardPng(tibo);
    } catch {
      handleSave();
    } finally {
      setSavingCard(false);
    }
  };

  const pagerClass =
    "inline-flex items-center gap-1.5 rounded-[2px] px-1.5 py-1 text-xs font-medium text-[#6B675F] hover:bg-[#F3F0E8] hover:text-[#171614] transition-colors cursor-pointer";

  const contributorHandle =
    tibo.contributor && isValidGitHubHandle(tibo.contributor)
      ? tibo.contributor
      : null;

  return (
    <article
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-[min(392px,calc(100vw-2rem))] rounded-[2px] bg-[#FFFEFB] p-3.5 text-[#171614] border border-[#171614]/10 shadow-[0_24px_64px_-16px_rgba(23,22,20,0.3)] sm:p-4 sm:-rotate-[0.75deg] hover:rotate-0 transition-transform duration-300 ease-out"
    >
      {/* Top Polaroid Square Portrait */}
      <div className="aspect-square w-full overflow-hidden rounded-[2px] bg-[#EFECE4]">
        <GalleryImage
          key={tibo.slug}
          src={tibo.image}
          alt={tibo.name}
          loading="eager"
        />
      </div>

      {/* Card Body */}
      <div className="pt-3.5 px-1 pb-0.5">
        {/* Top Meta Bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 text-xs text-[#737069]">
            <span className="shrink-0 font-mono font-semibold text-[#171614] tabular-nums">
              {formatTiboNumber(tibo.id)}
            </span>
            {contributorHandle &&
              (onFilterContributor ? (
                <button
                  type="button"
                  onClick={() => onFilterContributor(contributorHandle)}
                  title={`Filter Tibos by @${contributorHandle}`}
                  className="inline-flex min-w-0 items-center gap-1.5 rounded-[2px] px-1 py-0.5 -mx-1 hover:bg-[#F3F0E8] hover:text-[#171614] transition-colors cursor-pointer"
                >
                  <ContributorAvatar handle={contributorHandle} size={18} />
                  <span className="truncate">@{contributorHandle}</span>
                </button>
              ) : (
                <Link
                  href={`/?contributor=${encodeURIComponent(contributorHandle)}`}
                  title={`View all Tibos by @${contributorHandle}`}
                  className="inline-flex min-w-0 items-center gap-1.5 rounded-[2px] px-1 py-0.5 -mx-1 hover:bg-[#F3F0E8] hover:text-[#171614] transition-colors"
                >
                  <ContributorAvatar handle={contributorHandle} size={18} />
                  <span className="truncate">@{contributorHandle}</span>
                </Link>
              ))}
            {tibo.featured && (
              <span className="shrink-0 rounded-[2px] border border-[#171614]/20 bg-[#171614] px-1.5 py-0.5 font-mono text-[9.5px] font-medium uppercase tracking-wider text-[#FAF8F4]">
                {tibo.sponsorLabel?.trim() || "Featured"}
              </span>
            )}
            {isToday && !tibo.featured && (
              <span className="shrink-0 rounded-[2px] border border-[#171614]/12 bg-[#F3F0E8] px-1.5 py-0.5 font-mono text-[9.5px] font-medium uppercase tracking-wider text-[#171614]">
                Today
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {showPermalink && (
              <Link
                href={`/tibo/${tibo.slug}`}
                aria-label={`Open ${tibo.name} page`}
                title="Open standalone page"
                className="inline-flex h-7 w-7 items-center justify-center rounded-[2px] text-[#6B675F] hover:bg-[#F3F0E8] hover:text-[#171614] transition-colors"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close card"
                className="inline-flex h-7 w-7 items-center justify-center rounded-[2px] text-[#6B675F] hover:bg-[#F3F0E8] hover:text-[#171614] transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Title & Description */}
        <motion.div
          key={`meta-${tibo.slug}`}
          initial={{ opacity: 0.65, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="mt-2.5 text-left"
        >
          <h2 className="font-display text-[28px] font-semibold tracking-[-0.025em] leading-[1.12] text-[#171614] break-words">
            {tibo.name}
          </h2>
          <p className="mt-1.5 text-[13.5px] leading-[1.5] text-[#5F5C55] break-words">
            {tibo.description}
          </p>
        </motion.div>

        {/* Date Added + Partner / Share on X + Actions + Minimal Pagination */}
        <div className="mt-4 border-t border-[#171614]/8 pt-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#737069]">
            {formattedDate ? (
              <div className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-[#8A867D]" />
                <span>Added {formattedDate}</span>
              </div>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-3">
              {isSafeHttpUrl(tibo.sponsorUrl) && (
                <a
                  href={isSafeHttpUrl(tibo.sponsorUrl) ?? undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-[2px] px-1 py-0.5 text-xs font-medium text-[#171614] hover:bg-[#F3F0E8] transition-colors"
                >
                  <span>Visit partner</span>
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              )}
              <a
                href={buildShareOnXUrl(tibo)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-[2px] px-1 py-0.5 text-xs font-medium text-[#6B675F] hover:bg-[#F3F0E8] hover:text-[#171614] transition-colors"
              >
                <span>Share on X</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className={`inline-flex h-9 items-center justify-center gap-1 sm:gap-1.5 rounded-[2px] px-1 text-[11px] sm:text-xs font-medium transition-all active:scale-[0.98] cursor-pointer ${
                linkCopied
                  ? "bg-[#E6E1D6] text-[#171614]"
                  : "bg-[#F3F0E8] text-[#171614] hover:bg-[#EAE5DA]"
              }`}
            >
              {linkCopied ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Link2 className="h-3.5 w-3.5 shrink-0" />}
              <span className="truncate">{linkCopied ? "Copied" : "Copy link"}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSaveCard()}
              disabled={savingCard}
              title="Download Polaroid card as PNG"
              className="inline-flex h-9 items-center justify-center gap-1 sm:gap-1.5 rounded-[2px] bg-[#F3F0E8] px-1 text-[11px] sm:text-xs font-medium text-[#171614] hover:bg-[#EAE5DA] disabled:opacity-60 transition-all active:scale-[0.98] cursor-pointer"
            >
              <Frame className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{savingCard ? "Saving..." : "Save card"}</span>
            </button>

            <button
              type="button"
              onClick={handleSave}
              title="Download portrait (.webp)"
              className="inline-flex h-9 items-center justify-center gap-1 sm:gap-1.5 rounded-[2px] bg-[#171614] px-1 text-[11px] sm:text-xs font-medium text-[#FAF8F4] hover:bg-[#2A2825] transition-all active:scale-[0.98] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Save</span>
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between pt-0.5">
            {onPrev ? (
              <button type="button" onClick={onPrev} className={pagerClass}>
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
            ) : prevHref ? (
              <Link href={prevHref} className={pagerClass}>
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </Link>
            ) : (
              <span />
            )}

            {typeof currentIndex === "number" && typeof totalCount === "number" && (
              <span className="font-mono text-[11.5px] tabular-nums text-[#737069]">
                {currentIndex + 1} / {totalCount}
              </span>
            )}

            {onNext ? (
              <button type="button" onClick={onNext} className={pagerClass}>
                <span>Next</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : nextHref ? (
              <Link href={nextHref} className={pagerClass}>
                <span>Next</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <span />
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
