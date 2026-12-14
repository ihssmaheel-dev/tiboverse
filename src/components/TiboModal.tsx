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
  onClose,
  onPrev,
  onNext,
}: TiboModalProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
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
            className="my-auto outline-none"
          >
            <TiboCard
              tibo={tibo}
              currentIndex={currentIndex}
              totalCount={totalCount}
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
