"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

export interface MobileNavItem {
  label: string;
  href?: string;
  onClick?: () => void;
  active?: boolean;
}

interface MobileNavMenuProps {
  items: MobileNavItem[];
  className?: string;
}

export function MobileNavMenu({ items, className = "sm:hidden" }: MobileNavMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const itemClass = (active?: boolean) =>
    `flex w-full items-center justify-between rounded-[2px] px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
      active
        ? "bg-[#171614] text-[#FAF8F4]"
        : "text-[#171614] hover:bg-[#F3F0E8]"
    }`;

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Close menu" : "Open menu"}
        className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-[#171614]/15 bg-[#FAF8F4] text-[#171614] hover:bg-[#EFECE4] transition-colors cursor-pointer"
      >
        {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-40 mt-2 w-44 rounded-[2px] border border-[#171614]/15 bg-[#FFFEFB] p-1 shadow-[0_18px_48px_-14px_rgba(23,22,20,0.24)]"
        >
          {items.map((item) =>
            item.href ? (
              <Link
                key={item.label}
                href={item.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className={itemClass(item.active)}
              >
                {item.label}
              </Link>
            ) : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  item.onClick?.();
                }}
                className={itemClass(item.active)}
              >
                {item.label}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}
