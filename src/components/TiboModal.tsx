"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Tibo } from "@/types/tibo";
import { useModalBehavior } from "@/lib/useModalBehavior";
import { TiboCard } from "./TiboCard";

interface TiboModalProps {
  tibo: Tibo | null;
  prevImage?: string;
  nextImage?: string;
  currentIndex?: number;
  totalCount?: number;
  isToday?: boolean;
  onFilterContributor?: (handle: string) => void;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function TiboModal({
  tibo,
  prevImage,
  nextImage,
  currentIndex,
  totalCount,
  isToday = false,
  onFilterContributor,
  onClose,
  onPrev,
  onNext,
}: TiboModalProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  useModalBehavior(Boolean(tibo), frameRef, onClose);

  useEffect(() => {
    if (!tibo) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") onPrev();
      if (e.key === "ArrowRight") onNext();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [tibo, onPrev, onNext]);

  // Preload adjacent full-res portraits so arrow switching never blinks
  useEffect(() => {
    if (!tibo) return;
    for (const src of [prevImage, nextImage]) {
      if (src) {
        const img = new Image();
        img.src = src;
      }
    }
  }, [tibo, prevImage, nextImage]);

  return (
    <AnimatePresence>
      {tibo && (
        <motion.div
          key="tibo-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#171614]/55 p-4 backdrop-blur-[4px] sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={tibo.name}
        >
          {/* Stable key prevents card unmount/remount blink when switching prev/next */}
          <motion.div
            ref={frameRef}
            tabIndex={-1}
            key="tibo-modal-frame"
            initial={{ scale: 0.97, y: 6 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.98, y: 4 }}
            transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
            onTouchStart={(e) => {
              const t = e.touches[0];
              if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchEnd={(e) => {
              const start = touchStartRef.current;
              touchStartRef.current = null;
              const t = e.changedTouches[0];
              if (!start || !t) return;
              const dx = t.clientX - start.x;
              const dy = t.clientY - start.y;
              if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.35) {
                if (dx < 0) onNext();
                else onPrev();
              }
            }}
            className="my-auto outline-none"
          >
            <TiboCard
              tibo={tibo}
              currentIndex={currentIndex}
              totalCount={totalCount}
              isToday={isToday}
              onFilterContributor={onFilterContributor}
              onPrev={onPrev}
              onNext={onNext}
              onClose={onClose}
              showPermalink
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
