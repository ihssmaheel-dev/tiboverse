"use client";

import { useRef, useState } from "react";
import { Check, ChevronsRight, Loader2 } from "lucide-react";

const THUMB_WIDTH = 44;
const TRIGGER_THRESHOLD = 0.85;

interface SlideToSubmitProps {
  ready: boolean;
  submitting: boolean;
  onBlockedClick?: () => void;
  onConfirm: () => Promise<void>;
}

export function SlideToSubmit({
  ready,
  submitting,
  onBlockedClick,
  onConfirm,
}: SlideToSubmitProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    maxX: number;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    maxX: 0,
  });

  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);

  const effectiveProgress = submitting ? 1 : progress;
  const thresholdReached = ready && effectiveProgress >= TRIGGER_THRESHOLD;

  const triggerSubmit = async () => {
    setProgress(1);
    try {
      await onConfirm();
    } finally {
      setProgress(0);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (submitting) return;
    if (!ready) {
      onBlockedClick?.();
      return;
    }

    const track = trackRef.current;
    if (!track) return;
    const maxX = Math.max(1, track.clientWidth - THUMB_WIDTH);

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      maxX,
    };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const deltaX = e.clientX - drag.startX;
    const clamped = Math.max(0, Math.min(drag.maxX, deltaX));
    setProgress(clamped / drag.maxX);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    dragRef.current.active = false;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const deltaX = e.clientX - drag.startX;
    const finalProgress = Math.max(0, Math.min(1, deltaX / drag.maxX));

    if (finalProgress >= TRIGGER_THRESHOLD && ready && !submitting) {
      void triggerSubmit();
    } else {
      setProgress(0);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (submitting) return;
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight" || e.key === "End") {
      e.preventDefault();
      if (!ready) {
        onBlockedClick?.();
        return;
      }
      void triggerSubmit();
    }
  };

  const label = submitting
    ? "Opening PR..."
    : !ready
      ? "Fill required fields to slide"
      : thresholdReached
        ? "Release to open PR"
        : "Slide to submit for approval";

  const clipRight = `calc((1 - ${effectiveProgress}) * (100% - ${THUMB_WIDTH}px))`;
  const thumbLeft = `calc(${effectiveProgress} * (100% - ${THUMB_WIDTH}px))`;

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label="Slide to submit Tibo for approval"
      aria-disabled={!ready || submitting}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(effectiveProgress * 100)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onKeyDown={handleKeyDown}
      className={`relative h-10 flex-1 overflow-hidden rounded-[2px] border select-none touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171614] ${
        submitting
          ? "border-[#171614] bg-[#171614] cursor-wait"
          : ready
            ? "border-[#171614]/25 bg-[#EFECE5] cursor-grab active:cursor-grabbing"
            : "border-[#171614]/15 bg-[#EFECE5]/75 cursor-not-allowed"
      }`}
    >
      {/* Base dark-ink label */}
      <div
        className={`pointer-events-none absolute inset-0 flex items-center justify-center pl-11 pr-3 text-xs font-medium tracking-tight ${
          ready ? "text-[#171614]/80" : "text-[#8A867D]"
        }`}
      >
        <span className="truncate">{label}</span>
      </div>

      {/* Inverse dark curtain sweeping cleanly behind the same centered label */}
      {ready && (
        <div
          aria-hidden="true"
          style={{ clipPath: `inset(0 ${clipRight} 0 0)` }}
          className={`pointer-events-none absolute inset-0 bg-[#171614] ${
            dragging ? "transition-none" : "transition-[clip-path] duration-200 ease-out"
          }`}
        >
          <div
            className={`flex h-full w-full items-center justify-center gap-1.5 text-xs font-medium tracking-tight text-[#FAF8F4] ${
              submitting ? "px-3" : "pl-11 pr-3"
            }`}
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
            <span className="truncate">{label}</span>
          </div>
        </div>
      )}

      {/* Draggable 2px chamfer handle */}
      {!submitting && (
        <div
          aria-hidden="true"
          style={{ left: thumbLeft, width: `${THUMB_WIDTH}px` }}
          className={`pointer-events-none absolute top-0 bottom-0 flex items-center justify-center rounded-[2px] text-[#FAF8F4] ${
            ready ? "bg-[#171614]" : "bg-[#171614]/35"
          } ${dragging ? "transition-none" : "transition-[left] duration-200 ease-out"}`}
        >
          {thresholdReached ? (
            <Check className="h-4 w-4" />
          ) : (
            <ChevronsRight className="h-4 w-4" />
          )}
        </div>
      )}
    </div>
  );
}
