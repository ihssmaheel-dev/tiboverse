import type { Metadata } from "next";
import { TiboverseApp } from "@/components/TiboverseApp";
import { TIBOS, getPublicSiteOrigin } from "@/lib/tibos";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ add_tibo?: string; auth_error?: string }>;
}) {
  const params = await searchParams;
  const initialAuthError = params.auth_error ?? null;
  const initialAddOpen = params.add_tibo === "1" || Boolean(initialAuthError);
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
      <TiboverseApp
        initialAddOpen={initialAddOpen}
        initialAuthError={initialAuthError}
      />
    </>
  );
}
