import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { GITHUB_REPO_URL, TIBOS } from "@/lib/tibos";
import { BrandLogo } from "@/components/BrandLogo";
import { GalleryImage } from "@/components/GalleryImage";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "About",
  description:
    "Nobody asked for this. Tiboverse is a community-built internet experiment exploring variations of a single photograph.",
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    title: "About | tiboverse.",
    description:
      "Same selfie, different universe. Learn The Golden Rule and how community Tibo submissions work.",
    url: "/about",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "About | tiboverse.",
    description:
      "Same selfie, different universe. Learn The Golden Rule and how community Tibo submissions work.",
  },
};

const GOLDEN_RULES = [
  "Same warm beige wall background",
  "Same matte black T-shirt & shoulders",
  "Same head tilt, camera angle & smile",
  "Change only one specific variation",
];

const CONTRIBUTION_STEPS = [
  {
    step: "01",
    title: "Pick an open silhouette",
    detail: "Click any empty slot on the grid and sign in with GitHub.",
  },
  {
    step: "02",
    title: "Upload your variation",
    detail: "Auto-crops 1:1 to WebP and opens a Pull Request for review.",
  },
  {
    step: "03",
    title: "Go live with @credit",
    detail: "Once merged, your Tibo joins the wall with your GitHub handle.",
  },
];

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F7F5F0] text-[#171614]">
      {/* Sticky Header matching Homepage */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#171614]/10 bg-[#F7F5F0]/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Link href="/" className="inline-flex items-center hover:opacity-85 transition-opacity">
            <BrandLogo />
          </Link>
          <span className="hidden sm:inline-flex items-center font-mono text-[11px] leading-none text-[#737069] tabular-nums">
            {TIBOS.length} {TIBOS.length === 1 ? "Tibo" : "Tibos"}
          </span>
        </div>

        <nav className="flex items-center gap-2 text-[13px] font-medium">
          <Link
            href="/"
            className="inline-flex h-8 items-center px-2.5 text-[#6B675F] hover:text-[#171614] transition-colors"
          >
            All Tibos
          </Link>
          <Link
            href="/?add_tibo=1"
            className="inline-flex h-8 items-center gap-1.5 bg-[#171614] px-3 text-xs font-medium text-[#FAF8F4] hover:bg-[#2B2926] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Tibo</span>
          </Link>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        {/* Hero: Polaroid Specimen + Editorial Intro */}
        <section className="grid items-center gap-10 md:grid-cols-[276px_1fr] md:gap-12">
          {/* Polaroid Reference Card */}
          <div className="mx-auto w-full max-w-[276px] border border-[#171614]/10 bg-[#FFFEFB] p-3 shadow-[0_22px_56px_-16px_rgba(23,22,20,0.24)] md:-rotate-[1.25deg] hover:rotate-0 transition-transform duration-300 ease-out">
            <div className="aspect-square w-full overflow-hidden bg-[#EFECE4]">
              <GalleryImage
                src="/tibos/prime.webp"
                alt="Tibo Prime — Original photograph"
                loading="eager"
              />
            </div>
            <div className="px-0.5 pt-3 pb-0.5">
              <div className="flex items-center justify-between font-mono text-[11px] text-[#737069]">
                <span className="font-semibold text-[#171614]">#001</span>
                <span>@ihssmaheel-dev</span>
              </div>
              <p className="font-display mt-1 text-lg font-semibold tracking-[-0.02em] text-[#171614]">
                Tibo Prime
              </p>
              <p className="text-xs text-[#6B675F]">The one that started it all.</p>
            </div>
          </div>

          {/* Editorial Copy */}
          <div>
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#737069]">
              <span>About</span>
              <span className="text-[#171614]/25">·</span>
              <span>{TIBOS.length} live</span>
            </div>

            <h1 className="font-display mt-3 text-3xl font-semibold tracking-[-0.03em] leading-[1.08] sm:text-[38px]">
              One Tibo.
              <br />
              Infinite possibilities.
            </h1>

            <p className="mt-4 max-w-xl text-[15px] leading-[1.65] text-[#171614]/82">
              Nobody asked for this. Somewhere between late-night Codex
              launches, usage resets, haircut polls, and rumors of TIBO-3000,
              one calm smiling profile photo became a developer-culture fixture.
            </p>
            <p className="mt-3 max-w-xl text-[14.5px] leading-[1.65] text-[#5F5C55]">
              Instead of filling the wall with generated filler, every open
              silhouette on the grid is a blank frame waiting for someone in
              the community to claim.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/"
                className="inline-flex h-9 items-center rounded-[2px] bg-[#171614] px-4 text-xs font-medium text-[#FAF8F4] hover:bg-[#2A2825] transition-all active:scale-[0.98]"
              >
                Explore the Grid
              </Link>
              <Link
                href="/?add_tibo=1"
                className="inline-flex h-9 items-center gap-1.5 rounded-[2px] border border-[#171614]/15 bg-[#FFFEFB] px-4 text-xs font-medium text-[#171614] hover:border-[#171614]/40 hover:bg-[#EFECE4] transition-all active:scale-[0.98]"
              >
                <Plus className="h-3.5 w-3.5" />
                Submit a Tibo
              </Link>
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1 px-2.5 text-xs font-medium text-[#6B675F] hover:text-[#171614] transition-colors"
              >
                <span>GitHub</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </section>

        {/* Two Clean Gallery Cards */}
        <section className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Left: The Visual Rule */}
          <div className="border border-[#171614]/10 bg-[#FFFEFB] p-6 sm:p-7 shadow-[0_12px_32px_-16px_rgba(23,22,20,0.08)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#737069]">
                  The Golden Rule
                </p>
                <h2 className="font-display mt-1.5 text-lg font-semibold tracking-[-0.02em]">
                  Same selfie, different universe
                </h2>
              </div>
              <div className="flex shrink-0 gap-1 border border-[#171614]/10 bg-[#EFECE5] p-1">
                <div className="h-10 w-10 bg-[#EFECE5]">
                  <GalleryImage
                    src="/tibos/prime.webp"
                    alt="Reference pose"
                  />
                </div>
                <div className="h-10 w-10 bg-[#F3F0E9]">
                  <GalleryImage
                    src="/silhouette.webp"
                    alt="Open slot silhouette"
                    shimmer={false}
                    className="opacity-20 grayscale"
                  />
                </div>
              </div>
            </div>

            <ul className="mt-5 space-y-3 border-t border-[#171614]/8 pt-5 text-[13.5px] text-[#171614]/85">
              {GOLDEN_RULES.map((rule, idx) => (
                <li key={rule} className="flex items-baseline gap-3">
                  <span className="font-mono text-[11px] text-[#8A867D] tabular-nums">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Right: How Submissions Work */}
          <div className="border border-[#171614]/10 bg-[#FFFEFB] p-6 sm:p-7 shadow-[0_12px_32px_-16px_rgba(23,22,20,0.08)]">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#737069]">
              Community Flow
            </p>
            <h2 className="font-display mt-1.5 text-lg font-semibold tracking-[-0.02em]">
              Built via GitHub Pull Requests
            </h2>

            <div className="mt-5 space-y-4 border-t border-[#171614]/8 pt-5">
              {CONTRIBUTION_STEPS.map((item) => (
                <div key={item.step} className="flex items-start gap-3">
                  <span className="mt-0.5 font-mono text-[11px] font-medium text-[#8A867D] tabular-nums">
                    {item.step}
                  </span>
                  <div>
                    <p className="text-[13.5px] font-medium text-[#171614]">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#6B675F]">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Note & Attribution */}
        <section className="mt-5 border border-[#171614]/8 bg-[#FAF8F4]/80 px-5 py-4 sm:px-6">
          <p className="text-xs leading-relaxed text-[#6B675F]">
            All variations are fictional, AI-generated edits created in good
            humour for entertainment. Not affiliated with Thibault Sottiaux or
            OpenAI. Because this uses a real person&apos;s likeness, all entries
            are kept friendly, clearly labelled as generated edits, and any
            removal request will be respected immediately.
          </p>
        </section>
      </main>

      <SiteFooter showAboutLink={false} />
    </div>
  );
}
