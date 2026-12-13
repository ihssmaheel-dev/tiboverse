import type { Metadata } from "next";
import Link from "next/link";
import { GITHUB_REPO_URL, TIBOS } from "@/lib/tibos";
import { GitHubIcon } from "@/components/GitHubIcon";

export const metadata: Metadata = {
  title: "About",
  description:
    "Nobody asked for this. Tiboverse is a community-built internet experiment exploring infinite variations of one photograph.",
};

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F7F5F0] text-[#171614]">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#171614]/10 bg-[#F7F5F0]/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
        <div className="flex items-baseline gap-3">
          <Link href="/" className="text-[17px] font-semibold tracking-[-0.025em]">
            tiboverse.
          </Link>
          <span className="text-xs text-[#737069]">About</span>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub repository"
            title="GitHub repository"
            className="inline-flex h-8 w-8 items-center justify-center text-[#6B675F] hover:bg-[#171614]/6 hover:text-[#171614] transition-colors"
          >
            <GitHubIcon className="h-4 w-4" />
          </a>
          <Link
            href="/"
            className="bg-[#171614] px-3.5 py-1.5 text-xs font-medium text-[#FCFBF8] hover:opacity-85 transition-opacity"
          >
            Back to Grid
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-5 py-12 sm:py-16">
        <div className="border border-[#171614]/12 bg-[#FCFBF8] p-6 sm:p-8">
          <div className="flex items-center gap-5 border-b border-[#171614]/10 pb-6">
            <img
              src="/tibos/prime.webp"
              alt="Tibo Prime"
              className="h-20 w-20 shrink-0 object-cover bg-[#EFECE5]"
            />
            <div>
              <h1 className="text-2xl font-semibold tracking-[-0.02em]">Tiboverse</h1>
              <p className="mt-1 text-sm text-[#737069]">
                {TIBOS.length} live {TIBOS.length === 1 ? "Tibo" : "Tibos"}. Growing with the community.
              </p>
            </div>
          </div>

          <section className="mt-6 space-y-4 text-[15px] leading-relaxed text-[#171614]/85">
            <p className="font-medium text-[#171614]">Nobody asked for this.</p>
            <p>
              Somewhere between late-night Codex launches, usage limit resets,
              haircut polls on X, and rumors of TIBO-3000, one calm smiling profile
              photo became an entire developer-culture fixture.
            </p>
            <p>
              Instead of filling the wall with placeholders, every empty silhouette is
              an open slot. Sign in with GitHub, upload a variation matching the exact
              same beige wall, black T-shirt, head tilt, and smile, and once reviewed
              and merged, your Tibo goes live with your @username.
            </p>
            <p className="text-sm text-[#737069]">We learn. We reset. Enjoy.</p>
          </section>

          <section className="mt-8 border-t border-[#171614]/10 pt-6 text-xs leading-relaxed text-[#737069]">
            <p>
              All variations are fictional, AI-generated edits made in good humour for
              entertainment based on publicly observable developer-community memes. This
              project is not affiliated with Thibault Sottiaux or OpenAI. Because this
              uses a real person&apos;s likeness, all variations are kept friendly, clearly
              labelled as generated edits, and any request from him to remove them will
              be respected immediately.
            </p>
          </section>
        </div>
      </main>

      <footer className="border-t border-[#171614]/10 px-4 py-5 text-center text-xs text-[#737069]">
        We learn. We reset. Enjoy.
      </footer>
    </div>
  );
}
