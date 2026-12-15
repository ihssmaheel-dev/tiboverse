import Link from "next/link";
import { GITHUB_REPO_URL } from "@/lib/tibos";
import { BrandLogo } from "./BrandLogo";

interface SiteFooterProps {
  onAddTibo?: () => void;
  showHomeLink?: boolean;
  showContributorsLink?: boolean;
  showAboutLink?: boolean;
}

export function SiteFooter({
  onAddTibo,
  showHomeLink = true,
  showContributorsLink = true,
  showAboutLink = true,
}: SiteFooterProps) {
  const linkClass =
    "text-xs font-medium text-[#6B675F] hover:text-[#171614] transition-colors";

  return (
    <footer className="border-t border-[#171614]/10 bg-[#F7F5F0] px-4 py-4 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <Link href="/" className="inline-flex items-center hover:opacity-85 transition-opacity">
            <BrandLogo size="sm" />
          </Link>
          <span className="leading-none text-[#171614]/20" aria-hidden="true">
            ·
          </span>
          <span className="text-xs leading-none text-[#737069]">
            One Tibo. Infinite possibilities.
          </span>
          <span className="hidden md:inline leading-none text-[#171614]/20" aria-hidden="true">
            ·
          </span>
          <span className="hidden md:inline text-[11px] leading-none text-[#8A867D]">
            Not affiliated with Thibault Sottiaux or OpenAI.
          </span>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-x-5 gap-y-1.5"
        >
          {showHomeLink && (
            <Link href="/" className={linkClass}>
              All Tibos
            </Link>
          )}
          {showContributorsLink && (
            <Link href="/contributors" className={linkClass}>
              Contributors
            </Link>
          )}
          {onAddTibo ? (
            <button
              type="button"
              onClick={onAddTibo}
              className={`${linkClass} cursor-pointer`}
            >
              Add Tibo
            </button>
          ) : (
            <Link href="/?add_tibo=1" className={linkClass}>
              Add Tibo
            </Link>
          )}
          {showAboutLink && (
            <Link href="/about" className={linkClass}>
              About
            </Link>
          )}
          <Link href="/about#sponsor" className={linkClass}>
            Sponsor
          </Link>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            className={linkClass}
          >
            GitHub
          </a>
        </nav>
      </div>
    </footer>
  );
}
