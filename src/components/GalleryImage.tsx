"use client";

import { useCallback, useState } from "react";

interface GalleryImageProps {
  src: string;
  alt: string;
  ariaHidden?: boolean;
  loading?: "eager" | "lazy";
  shimmer?: boolean;
  className?: string;
  wrapperClassName?: string;
}

/**
 * Renders a portrait inside a warm surface so images never flash white
 * while decoding, and reveals smoothly once loaded (instant when already cached).
 */
export function GalleryImage({
  src,
  alt,
  ariaHidden = false,
  loading = "eager",
  shimmer = true,
  className = "",
  wrapperClassName = "",
}: GalleryImageProps) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const loaded = loadedSrc === src;

  const handleImgRef = useCallback(
    (img: HTMLImageElement | null) => {
      if (img && img.complete && img.naturalWidth > 0) {
        setLoadedSrc(src);
      }
    },
    [src]
  );

  return (
    <div className={`relative h-full w-full overflow-hidden bg-[#ECE8DF] ${wrapperClassName}`}>
      {shimmer && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 tibo-shimmer transition-opacity duration-300 ease-out ${
            loaded ? "opacity-0" : "opacity-100"
          }`}
        />
      )}
      <img
        ref={handleImgRef}
        src={src}
        alt={alt}
        aria-hidden={ariaHidden || undefined}
        loading={loading}
        decoding="async"
        onLoad={() => setLoadedSrc(src)}
        onError={() => setLoadedSrc(src)}
        className={`relative h-full w-full object-cover transition-opacity duration-300 ease-out ${
          loaded ? "opacity-100" : "opacity-0"
        } ${className}`}
      />
    </div>
  );
}
