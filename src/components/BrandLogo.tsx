export function BrandLogo({ size = "md" }: { size?: "sm" | "md" }) {
  const iconClass =
    size === "sm"
      ? "h-5 w-5 border border-[#171614]/15 bg-[#EAE6DC] object-cover shrink-0"
      : "h-[22px] w-[22px] border border-[#171614]/15 bg-[#EAE6DC] object-cover shrink-0";
  const textClass =
    size === "sm"
      ? "font-display text-[15.5px] leading-none font-semibold tracking-[-0.025em] text-[#171614]"
      : "font-display text-[18px] leading-none font-semibold tracking-[-0.03em] text-[#171614]";

  return (
    <span className="inline-flex items-center gap-2">
      <img
        src="/tibos/prime.webp"
        alt=""
        aria-hidden="true"
        decoding="async"
        className={iconClass}
      />
      <span className={textClass}>tiboverse.</span>
    </span>
  );
}
