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
  Link2,
  X,
} from "lucide-react";
import type { Tibo } from "@/types/tibo";
import {
  formatTiboDate,
  formatTiboNumber,
  isValidGitHubHandle,
} from "@/lib/tibos";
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
  showPermalink = true,
}: TiboCardProps) {
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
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

  const pagerClass =
    "inline-flex items-center gap-1.5 py-1 text-xs font-medium text-[#6B675F] hover:text-[#171614] transition-colors cursor-pointer";

  return (
    <article
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-[min(392px,calc(100vw-2rem))] bg-[#FFFEFB] p-3.5 text-[#171614] border border-[#171614]/10 shadow-[0_24px_64px_-16px_rgba(23,22,20,0.3)] sm:p-4 sm:-rotate-[0.75deg] hover:rotate-0 transition-transform duration-300 ease-out"
    >
      {/* Top Polaroid Square Portrait */}
      <div className="aspect-square w-full overflow-hidden bg-[#EFECE4]">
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
          <div className="flex items-center gap-2 text-xs text-[#737069]">
            <span className="font-mono font-semibold text-[#171614] tabular-nums">
              {formatTiboNumber(tibo.id)}
            </span>
            {tibo.contributor && isValidGitHubHandle(tibo.contributor) && (
              <a
                href={`https://github.com/${encodeURIComponent(tibo.contributor)}`}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#171614] transition-colors"
              >
                @{tibo.contributor}
              </a>
            )}
          </div>

          <div className="flex items-center gap-1">
            {showPermalink && (
              <Link
                href={`/tibo/${tibo.slug}`}
                aria-label={`Open ${tibo.name} page`}
                title="Open standalone page"
                className="inline-flex h-7 w-7 items-center justify-center text-[#6B675F] hover:bg-[#F3F0E8] hover:text-[#171614] transition-colors"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close card"
                className="inline-flex h-7 w-7 items-center justify-center text-[#6B675F] hover:bg-[#F3F0E8] hover:text-[#171614] transition-colors cursor-pointer"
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

        {/* Date Added + Actions + Minimal Pagination */}
        <div className="mt-4 border-t border-[#171614]/8 pt-3">
          {formattedDate && (
            <div className="mb-3 flex items-center gap-1.5 text-xs text-[#737069]">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#8A867D]" />
              <span>Added {formattedDate}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopyLink}
              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] text-xs font-medium transition-all active:scale-[0.98] cursor-pointer ${
                linkCopied
                  ? "bg-[#E6E1D6] text-[#171614]"
                  : "bg-[#F3F0E8] text-[#171614] hover:bg-[#EAE5DA]"
              }`}
            >
              {linkCopied ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
              {linkCopied ? "Copied!" : "Copy link"}
            </button>

            <button
              type="button"
              onClick={handleSave}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[2px] bg-[#171614] text-xs font-medium text-[#FAF8F4] hover:bg-[#2A2825] transition-all active:scale-[0.98] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Save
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
