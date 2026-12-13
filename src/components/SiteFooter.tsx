import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { GITHUB_REPO_URL, TIBOS } from "@/lib/tibos";
import { GitHubIcon } from "./GitHubIcon";

interface SiteFooterProps {
  onAddTibo?: () => void;
  showHomeLink?: boolean;
  showAboutLink?: boolean;
}

export function SiteFooter({
  onAddTibo,
  showHomeLink = true,
  showAboutLink = true,
}: SiteFooterProps) {
  const linkClass =
    "text-xs font-medium text-[#5F5C55] hover:text-[#171614] transition-colors";

  return (
    <footer className="border-t border-[#171614]/12 bg-[#EFECE5]/55 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-baseline gap-2.5">
            <Link
              href="/"
              className="text-[15px] font-semibold tracking-[-0.025em] text-[#171614]"
            >
              tiboverse.
            </Link>
            <span className="font-mono text-[11px] text-[#737069] tabular-nums">
              {TIBOS.length} {TIBOS.length === 1 ? "Tibo" : "Tibos"}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#737069]">
            One Tibo. Infinite possibilities. · Unofficial community experiment.
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-5 gap-y-2"
          >
            {showHomeLink && (
              <Link href="/" className={linkClass}>
                All Tibos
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
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className={`inline-flex items-center gap-1 ${linkClass}`}
            >
              <GitHubIcon className="h-3.5 w-3.5" />
              <span>GitHub</span>
              <ArrowUpRight className="h-3 w-3 opacity-70" />
            </a>
          </nav>
          <p className="text-[11px] text-[#8A867D]">
            Not affiliated with Thibault Sottiaux or OpenAI.
          </p>
        </div>
      </div>
    </footer>
  );
}
