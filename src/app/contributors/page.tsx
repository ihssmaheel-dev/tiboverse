import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { TIBOS, getContributorsSummary } from "@/lib/tibos";
import { BrandLogo } from "@/components/BrandLogo";
import { ContributorsGrid } from "@/components/ContributorsGrid";
import { ContributorsPendingStrip } from "@/components/ContributorsPendingStrip";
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

      <main className="w-full flex-1 px-4 py-6 sm:px-6 lg:px-8">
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

        <ContributorsGrid contributors={contributors} />
        <ContributorsPendingStrip />
      </main>

      <SiteFooter showContributorsLink={false} />
    </div>
  );
}
