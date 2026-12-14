import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import {
  TIBOS,
  formatTiboNumber,
  getContributorsSummary,
} from "@/lib/tibos";
import { BrandLogo } from "@/components/BrandLogo";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ContributorAvatar } from "@/components/ContributorAvatar";
import { ContributorsPendingStrip } from "@/components/ContributorsPendingStrip";
import { GalleryImage } from "@/components/GalleryImage";
import { MobileNavMenu } from "@/components/MobileNavMenu";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "Contributors",
  description:
    "Everyone helping populate the Tiboverse multiverse via GitHub Pull Requests.",
  alternates: {
    canonical: "/contributors",
  },
  openGraph: {
    title: "Contributors | tiboverse.",
    description:
      "Leaderboard of GitHub contributors building variations in the Tiboverse multiverse.",
    url: "/contributors",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Contributors | tiboverse.",
    description:
      "Leaderboard of GitHub contributors building variations in the Tiboverse multiverse.",
  },
};

export default function ContributorsPage() {
  const contributors = getContributorsSummary(TIBOS);

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F5F0] text-[#171614]">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#171614]/10 bg-[#F7F5F0]/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Link href="/" className="inline-flex items-center hover:opacity-85 transition-opacity">
            <BrandLogo />
          </Link>
          <span className="hidden sm:inline-flex items-center font-mono text-[11px] leading-none text-[#737069] tabular-nums">
            {TIBOS.length} {TIBOS.length === 1 ? "Tibo" : "Tibos"}
          </span>
        </div>

        <nav className="flex items-center gap-1.5 sm:gap-2 text-[13px] font-medium">
          <Link
            href="/"
            className="hidden sm:inline-flex h-8 items-center rounded-[2px] px-2.5 text-[#6B675F] hover:text-[#171614] transition-colors"
          >
            All Tibos
          </Link>
          <Link
            href="/about"
            className="hidden sm:inline-flex h-8 items-center rounded-[2px] px-2.5 text-[#6B675F] hover:text-[#171614] transition-colors"
          >
            About
          </Link>
          <Link
            href="/?add_tibo=1"
            className="inline-flex h-8 items-center gap-1.5 rounded-[2px] bg-[#171614] px-2.5 sm:px-3 text-xs font-medium text-[#FAF8F4] hover:bg-[#2B2926] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Tibo</span>
          </Link>
          <MobileNavMenu
            className="sm:hidden"
            items={[
              { label: "All Tibos", href: "/" },
              { label: "Contributors", href: "/contributors", active: true },
              { label: "About", href: "/about" },
            ]}
          />
        </nav>
      </header>

      <main className="w-full flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        <Breadcrumbs
          items={[
            { label: "All Tibos", href: "/" },
            { label: "Contributors" },
          ]}
          className="mb-3"
        />
        {/* Compact Title Bar */}
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#171614]/10 pb-3.5">
          <div className="flex items-baseline gap-3">
            <h1 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#171614] sm:text-xl">
              Contributors
            </h1>
            <span className="font-mono text-xs text-[#737069] tabular-nums">
              {contributors.length} {contributors.length === 1 ? "builder" : "builders"}
            </span>
          </div>
          <p className="text-xs text-[#737069]">
            Everyone who shipped a Tibo.
          </p>
        </div>

        {/* Tight Responsive Grid of Simple Contributor Cards */}
        <section className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {contributors.map((entry, idx) => {
            const maxVisible = 5;
            const hasOverflow = entry.tibos.length > maxVisible;
            const visibleThumbs = hasOverflow
              ? entry.tibos.slice(0, maxVisible - 1)
              : entry.tibos;
            const overflowCount = hasOverflow
              ? entry.tibos.length - (maxVisible - 1)
              : 0;

            return (
              <article
                key={entry.handle}
                className="rounded-[2px] border border-[#171614]/12 bg-[#FFFEFB] p-3.5 transition-colors hover:border-[#171614]/30"
              >
                {/* Header: Avatar + Handle + Rank/Count */}
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Link
                      href={`/?contributor=${encodeURIComponent(entry.handle)}`}
                      className="shrink-0 hover:opacity-90 transition-opacity"
                    >
                      <ContributorAvatar handle={entry.handle} size={36} />
                    </Link>
                    <div className="min-w-0">
                      <Link
                        href={`/?contributor=${encodeURIComponent(entry.handle)}`}
                        className="block truncate text-[13.5px] font-semibold tracking-[-0.01em] text-[#171614] hover:underline underline-offset-4"
                      >
                        @{entry.handle}
                      </Link>
                      <a
                        href={`https://github.com/${encodeURIComponent(entry.handle)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 text-[11px] text-[#737069] hover:text-[#171614] transition-colors"
                      >
                        <span>GitHub</span>
                        <ArrowUpRight className="h-2.5 w-2.5" />
                      </a>
                    </div>
                  </div>

                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <span className="block text-[11px] font-semibold text-[#171614]">
                      {entry.count} {entry.count === 1 ? "Tibo" : "Tibos"}
                    </span>
                    <span className="block text-[10px] text-[#8A867D]">
                      #{String(idx + 1).padStart(2, "0")}
                    </span>
                  </div>
                </div>

                {/* Bottom Strip: Compact Thumbnails + Filter Action */}
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#171614]/8 pt-2.5">
                  <div className="flex items-center gap-1">
                    {visibleThumbs.map((tibo) => (
                      <Link
                        key={tibo.slug}
                        href={`/tibo/${tibo.slug}`}
                        title={`${formatTiboNumber(tibo.id)} ${tibo.name}`}
                        className="group relative h-8 w-8 sm:h-9 sm:w-9 shrink-0 overflow-hidden rounded-[2px] border border-[#171614]/12 bg-[#EFECE4]"
                      >
                        <GalleryImage
                          src={tibo.image}
                          alt={tibo.name}
                          wrapperClassName="transition-transform duration-200 group-hover:scale-105"
                        />
                      </Link>
                    ))}
                    {overflowCount > 0 && (
                      <Link
                        href={`/?contributor=${encodeURIComponent(entry.handle)}`}
                        title={`View all ${entry.count} Tibos by @${entry.handle}`}
                        className="inline-flex h-8 min-w-8 sm:h-9 sm:min-w-9 items-center justify-center rounded-[2px] border border-[#171614]/14 bg-[#F3F0E8] px-1.5 font-mono text-[11px] font-medium text-[#171614] hover:border-[#171614]/40 transition-colors tabular-nums"
                      >
                        +{overflowCount}
                      </Link>
                    )}
                  </div>

                  <Link
                    href={`/?contributor=${encodeURIComponent(entry.handle)}`}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-[2px] bg-[#F3F0E8] px-2.5 text-[11.5px] font-medium text-[#171614] hover:bg-[#E8E3D7] transition-colors"
                  >
                    <span>View grid</span>
                    <ArrowUpRight className="h-3 w-3 text-[#6B675F]" />
                  </Link>
                </div>
              </article>
            );
          })}
        </section>

        <ContributorsPendingStrip />
      </main>

      <SiteFooter showContributorsLink={false} />
    </div>
  );
}
