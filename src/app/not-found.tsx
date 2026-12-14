import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { SiteFooter } from "@/components/SiteFooter";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F7F5F0] text-[#171614]">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#171614]/10 bg-[#F7F5F0]/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
        <Link href="/" className="inline-flex items-center hover:opacity-85 transition-opacity">
          <BrandLogo />
        </Link>
        <Link
          href="/"
          className="px-2.5 py-1.5 text-[13px] font-medium text-[#6B675F] hover:text-[#171614] transition-colors"
        >
          All Tibos
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-[2px] border border-[#171614]/15 bg-[#FAF8F4] p-6 text-center shadow-[0_28px_72px_-18px_rgba(23,22,20,0.2)]">
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#737069]">
            404 · Uncharted Universe
          </p>
          <h1 className="font-display mt-2 text-xl font-semibold tracking-tight">
            This Tibo doesn&apos;t exist yet.
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#737069]">
            Either this variation hasn&apos;t been submitted or it belongs to an
            open silhouette waiting to be claimed.
          </p>
          <div className="mt-5 flex items-center justify-center gap-2.5">
            <Link
              href="/"
              className="inline-flex h-8 items-center rounded-[2px] bg-[#171614] px-4 text-xs font-medium text-[#FAF8F4] hover:opacity-90 transition-opacity"
            >
              Back to Grid
            </Link>
            <Link
              href="/?add_tibo=1"
              className="inline-flex h-8 items-center rounded-[2px] border border-[#171614]/20 bg-[#FCFBF8] px-4 text-xs font-medium text-[#171614] hover:border-[#171614] hover:bg-[#EFECE4] transition-colors"
            >
              Add Tibo
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
