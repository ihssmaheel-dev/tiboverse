"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalSegmentError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Tiboverse route error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F5F0] px-4 text-[#171614]">
      <div className="w-full max-w-md rounded-[2px] border border-[#171614]/15 bg-[#FAF8F4] p-6 text-center shadow-[0_28px_72px_-18px_rgba(23,22,20,0.2)]">
        <p className="font-mono text-[11px] uppercase tracking-wider text-[#737069]">
          Multiverse Glitch
        </p>
        <h1 className="font-display mt-2 text-xl font-semibold tracking-tight">
          Something went wrong.
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-[#737069]">
          An unexpected error occurred while rendering this page.
        </p>
        <div className="mt-5 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex h-8 items-center rounded-[2px] bg-[#171614] px-4 text-xs font-medium text-[#FAF8F4] hover:opacity-90 transition-opacity cursor-pointer"
          >
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex h-8 items-center rounded-[2px] border border-[#171614]/20 bg-[#FCFBF8] px-4 text-xs font-medium text-[#171614] hover:border-[#171614] hover:bg-[#EFECE4] transition-colors"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
