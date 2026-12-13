import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { GITHUB_REPO_URL, TIBOS } from "@/lib/tibos";
import { GitHubIcon } from "@/components/GitHubIcon";

export const metadata: Metadata = {
  title: "About",
  description:
    "Nobody asked for this. Tiboverse is a community-built internet experiment exploring variations of a single photograph.",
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
        <div className="flex items-baseline gap-3">
          <Link href="/" className="text-[17px] font-semibold tracking-[-0.025em]">
            tiboverse.
          </Link>
          <span className="hidden sm:inline text-xs text-[#737069] tabular-nums">
            {TIBOS.length} {TIBOS.length === 1 ? "Tibo" : "Tibos"}
          </span>
        </div>

        <nav className="flex items-center gap-1.5 sm:gap-2 text-[13px] font-medium">
          <Link
            href="/"
            className="px-2.5 py-1.5 text-[#6B675F] hover:text-[#171614] transition-colors"
          >
            All Tibos
          </Link>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub repository"
            title="GitHub repository"
            className="inline-flex h-8 w-8 items-center justify-center text-[#6B675F] hover:bg-[#171614]/6 hover:text-[#171614] transition-colors"
          >
            <GitHubIcon className="h-3.5 w-3.5" />
          </a>
          <Link
            href="/?add_tibo=1"
            className="inline-flex items-center gap-1 border border-[#171614]/20 bg-[#FCFBF8] px-3 py-1.5 text-xs font-medium text-[#171614] hover:border-[#171614] hover:bg-[#EFECE4] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Tibo</span>
          </Link>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        {/* Top Specimen Block */}
        <section className="border border-[#171614]/14 bg-[#FAF8F4] md:grid md:grid-cols-[288px_1fr]">
          <div className="aspect-square w-full overflow-hidden border-b border-[#171614]/10 bg-[#EFECE5] md:aspect-auto md:h-full md:border-r md:border-b-0">
            <img
              src="/tibos/prime.webp"
              alt="Tibo Prime — Original photograph"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#737069]">
                <span>About</span>
                <span className="text-[#171614]/25">·</span>
                <span>{TIBOS.length} live</span>
              </div>

              <h1 className="mt-3 text-2xl font-semibold tracking-[-0.025em] sm:text-[28px] sm:leading-tight">
                One Tibo. Infinite possibilities.
              </h1>

              <p className="mt-3 text-[14.5px] leading-[1.6] text-[#171614]/82">
                Nobody asked for this. Somewhere between late-night Codex
                launches, usage resets, haircut polls, and rumors of TIBO-3000,
                one calm smiling profile photo became a developer-culture fixture.
              </p>
              <p className="mt-3 text-[14.5px] leading-[1.6] text-[#171614]/75">
                Instead of filling the grid with generated filler, every empty
                silhouette on the wall is an open slot waiting for someone in
                the community to claim.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#171614]/10 pt-5">
              <Link
                href="/"
                className="inline-flex h-8 items-center bg-[#171614] px-4 text-xs font-medium text-[#FAF8F4] hover:opacity-90 transition-opacity"
              >
                Explore the Grid
              </Link>
              <Link
                href="/?add_tibo=1"
                className="inline-flex h-8 items-center gap-1.5 border border-[#171614]/20 bg-[#FCFBF8] px-3.5 text-xs font-medium text-[#171614] hover:border-[#171614] hover:bg-[#EFECE4] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Submit a Tibo
              </Link>
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1 px-2 text-xs font-medium text-[#6B675F] hover:text-[#171614] transition-colors"
              >
                <span>GitHub</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </section>

        {/* Two-Column Hairline Architectural Grid */}
        <section className="mt-4 grid grid-cols-1 gap-[1px] border border-[#171614]/14 bg-[#171614]/12 md:grid-cols-2">
          {/* Left: The Visual Rule */}
          <div className="bg-[#FAF8F4] p-6 sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#737069]">
                  The Golden Rule
                </p>
                <h2 className="mt-1.5 text-base font-semibold tracking-tight">
                  Same selfie, different universe
                </h2>
              </div>
              <div className="flex shrink-0 gap-[2px] border border-[#171614]/12 bg-[#171614]/10 p-[1px]">
                <img
                  src="/tibos/prime.webp"
                  alt="Reference pose"
                  className="h-11 w-11 object-cover bg-[#EFECE5]"
                />
                <img
                  src="/silhouette.webp"
                  alt="Open slot silhouette"
                  className="h-11 w-11 object-cover bg-[#EFECE5]"
                />
              </div>
            </div>

            <ul className="mt-5 space-y-2.5 border-t border-[#171614]/10 pt-4 text-[13.5px] text-[#171614]/82">
              {GOLDEN_RULES.map((rule) => (
                <li key={rule} className="flex items-baseline gap-2.5">
                  <span className="font-mono text-[11px] text-[#918D84]">—</span>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Right: How Submissions Work */}
          <div className="bg-[#FAF8F4] p-6 sm:p-7">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#737069]">
              Community Flow
            </p>
            <h2 className="mt-1.5 text-base font-semibold tracking-tight">
              Built via GitHub Pull Requests
            </h2>

            <div className="mt-5 space-y-3.5 border-t border-[#171614]/10 pt-4">
              {CONTRIBUTION_STEPS.map((item) => (
                <div key={item.step} className="flex items-start gap-3">
                  <span className="mt-0.5 font-mono text-[11px] font-medium text-[#737069] tabular-nums">
                    {item.step}
                  </span>
                  <div>
                    <p className="text-[13.5px] font-medium text-[#171614]">
                      {item.title}
                    </p>
                    <p className="text-xs leading-relaxed text-[#737069]">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Note & Attribution */}
        <section className="mt-4 border border-[#171614]/12 bg-[#EFECE5]/70 px-5 py-4 sm:px-6">
          <p className="text-xs leading-relaxed text-[#5F5C55]">
            All variations are fictional, AI-generated edits created in good
            humour for entertainment. Not affiliated with Thibault Sottiaux or
            OpenAI. Because this uses a real person&apos;s likeness, all entries
            are kept friendly, clearly labelled as generated edits, and any
            removal request will be respected immediately.
          </p>
        </section>
      </main>

      <footer className="border-t border-[#171614]/10 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-[#171614]">
              One Tibo. Infinite possibilities.
            </p>
            <p className="mt-0.5 text-xs text-[#737069]">
              We learn. We reset. Enjoy. · An unofficial community experiment.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#737069]">
            <Link href="/" className="hover:text-[#171614] transition-colors">
              All Tibos
            </Link>
            <Link
              href="/?add_tibo=1"
              className="hover:text-[#171614] transition-colors"
            >
              Add Tibo
            </Link>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#171614] transition-colors"
            >
              <GitHubIcon className="h-3.5 w-3.5" />
              <span>GitHub</span>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
