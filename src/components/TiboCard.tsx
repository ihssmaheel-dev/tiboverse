"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Download, Link2, X } from "lucide-react";
import type { Tibo } from "@/types/tibo";
import { formatTiboNumber, isValidGitHubHandle } from "@/lib/tibos";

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
    "inline-flex h-7 items-center gap-1.5 px-3 text-[11.5px] font-medium text-[#171614] hover:bg-[#171614] hover:text-[#FAF8F4] transition-colors cursor-pointer";

  return (
    <article
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-[min(340px,calc(100vw-2rem))] md:w-[680px] md:max-w-[calc(100vw-2rem)] bg-[#FAF8F4] text-[#171614] border border-[#171614]/15 shadow-[0_28px_72px_-18px_rgba(23,22,20,0.34)] md:grid md:grid-cols-[284px_1fr]"
    >
      {/* Left: Compact Crisp Square Portrait */}
      <div className="aspect-square w-full overflow-hidden bg-[#EFECE4] border-b border-[#171614]/10 md:aspect-auto md:h-full md:border-b-0 md:border-r">
        <motion.img
          key={tibo.slug}
          src={tibo.image}
          alt={tibo.name}
          initial={{ opacity: 0.65, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="block h-full w-full object-cover"
        />
      </div>

      {/* Right: Sleek Compact Information & Controls */}
      <div className="flex min-w-0 flex-col justify-between p-4 sm:p-5">
        {/* Top Meta Bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[#737069]">
            <span className="font-mono font-medium text-[#171614] tabular-nums">
              {formatTiboNumber(tibo.id)}
            </span>
            {tibo.contributor && isValidGitHubHandle(tibo.contributor) && (
              <>
                <span className="text-[#171614]/25">·</span>
                <a
                  href={`https://github.com/${encodeURIComponent(tibo.contributor)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#171614] underline decoration-[#171614]/20 underline-offset-2"
                >
                  @{tibo.contributor}
                </a>
              </>
            )}
          </div>

          <div className="flex items-center gap-1">
            {showPermalink && (
              <Link
                href={`/tibo/${tibo.slug}`}
                aria-label={`Open ${tibo.name} page`}
                title="Open standalone page"
                className="inline-flex h-6 w-6 items-center justify-center text-[#6B675F] hover:bg-[#EFECE4] hover:text-[#171614] transition-colors"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close card"
                className="inline-flex h-6 w-6 items-center justify-center text-[#6B675F] hover:bg-[#EFECE4] hover:text-[#171614] transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Title & Description */}
        <motion.div
          key={`meta-${tibo.slug}`}
          initial={{ opacity: 0.6, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="my-auto py-2 text-left"
        >
          <h2 className="truncate text-[22px] font-semibold tracking-[-0.025em] leading-tight text-[#171614]">
            {tibo.name}
          </h2>
          <p className="mt-2 line-clamp-2 text-[14px] leading-[1.5] text-[#171614]/82 break-words">
            {tibo.description}
          </p>
        </motion.div>

        {/* Actions & Segmented Pagination */}
        <div className="border-t border-[#171614]/10 pt-3">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopyLink}
              className={`inline-flex h-8 items-center justify-center gap-1.5 border text-xs font-medium transition-all active:scale-[0.98] cursor-pointer ${
                linkCopied
                  ? "border-[#171614] bg-[#EFECE4] text-[#171614]"
                  : "border-[#171614]/18 bg-[#FCFBF8] text-[#171614] hover:border-[#171614] hover:bg-[#EFECE4]"
              }`}
            >
              {linkCopied ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
              {linkCopied ? "Copied!" : "Copy link"}
            </button>

            <button
              type="button"
              onClick={handleSave}
              className="inline-flex h-8 items-center justify-center gap-1.5 bg-[#171614] text-xs font-medium text-[#FAF8F4] hover:opacity-90 transition-all active:scale-[0.98] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Save
            </button>
          </div>

          <div className="mt-2.5 flex items-center justify-between border border-[#171614]/15 bg-[#F4F1EA]">
            {onPrev ? (
              <button type="button" onClick={onPrev} className={`${pagerClass} border-r border-[#171614]/12`}>
                <ArrowLeft className="h-3 w-3" />
                <span>Prev</span>
              </button>
            ) : prevHref ? (
              <Link href={prevHref} className={`${pagerClass} border-r border-[#171614]/12`}>
                <ArrowLeft className="h-3 w-3" />
                <span>Prev</span>
              </Link>
            ) : (
              <span />
            )}

            {typeof currentIndex === "number" && typeof totalCount === "number" && (
              <span className="font-mono text-[11px] tabular-nums text-[#6B675F]">
                {currentIndex + 1} <span className="text-[#171614]/30">/</span> {totalCount}
              </span>
            )}

            {onNext ? (
              <button type="button" onClick={onNext} className={`${pagerClass} border-l border-[#171614]/12`}>
                <span>Next</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            ) : nextHref ? (
              <Link href={nextHref} className={`${pagerClass} border-l border-[#171614]/12`}>
                <span>Next</span>
                <ArrowRight className="h-3 w-3" />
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
