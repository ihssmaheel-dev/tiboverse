import type { Metadata } from "next";
import { TiboverseApp } from "@/components/TiboverseApp";
import { TIBOS, getPublicSiteOrigin } from "@/lib/tibos";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

export default function HomePage() {
  const origin = getPublicSiteOrigin();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "tiboverse. — One Tibo. Infinite possibilities.",
    description:
      "An unofficial community-built internet experiment exploring variations of a single photograph.",
    url: origin,
    mainEntity: {
      "@type": "ImageGallery",
      name: "Tiboverse Gallery",
      numberOfItems: TIBOS.length,
      associatedMedia: TIBOS.map((t) => ({
        "@type": "ImageObject",
        name: t.name,
        description: t.description,
        contentUrl: `${origin}${t.image}`,
        url: `${origin}/tibo/${t.slug}`,
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <TiboverseApp />
    </>
  );
}
