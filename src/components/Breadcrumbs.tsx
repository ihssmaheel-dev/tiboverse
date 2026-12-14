import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

export function Breadcrumbs({ items, className = "" }: BreadcrumbsProps) {
  if (items.length === 0) return null;

  return (
    <nav
      aria-label="Breadcrumb"
      className={`flex min-w-0 items-center gap-1 font-mono text-[11px] text-[#737069] ${className}`}
    >
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <span key={`${item.label}-${idx}`} className="flex min-w-0 items-center gap-1">
            {idx > 0 && (
              <ChevronRight
                className="h-3 w-3 shrink-0 text-[#8A867D]"
                aria-hidden="true"
              />
            )}
            {item.href && !isLast ? (
              <Link
                href={item.href}
                className="shrink-0 rounded-[2px] px-1 py-0.5 -mx-1 hover:bg-[#EFECE4] hover:text-[#171614] transition-colors"
              >
                {item.label}
              </Link>
            ) : (
              <span
                aria-current={isLast ? "page" : undefined}
                className="truncate font-medium text-[#171614]"
              >
                {item.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
