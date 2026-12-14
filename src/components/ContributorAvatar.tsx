"use client";

import { useState } from "react";
import { getGitHubAvatarUrl, isValidGitHubHandle } from "@/lib/tibos";

interface ContributorAvatarProps {
  handle: string;
  size?: number;
  className?: string;
}

export function ContributorAvatar({
  handle,
  size = 20,
  className = "",
}: ContributorAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const valid = isValidGitHubHandle(handle);
  const src = valid ? getGitHubAvatarUrl(handle, Math.max(64, size * 2)) : "";
  const showFallback = !valid || !src || failedSrc === src;
  const initial = (handle.trim()[0] ?? "?").toUpperCase();

  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[2px] border border-[#171614]/14 bg-[#EFECE4] select-none ${className}`}
    >
      {showFallback ? (
        <span className="font-mono text-[10px] font-semibold leading-none text-[#6B675F]">
          {initial}
        </span>
      ) : (
        <img
          src={src}
          alt={`@${handle} GitHub avatar`}
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover"
        />
      )}
    </span>
  );
}
