import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  TIBOS,
  formatTiboNumber,
  getPreRenderedSlugs,
  getPublicSiteOrigin,
  getTiboBySlug,
} from "@/lib/tibos";
import { TiboDetailView } from "@/components/TiboDetailView";

export const revalidate = 86400;

interface TiboPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return getPreRenderedSlugs(TIBOS, 150).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: TiboPageProps): Promise<Metadata> {
  const { slug } = await params;
  const tibo = getTiboBySlug(slug);
  if (!tibo) {
    return { title: "Tibo Not Found" };
  }

  const num = formatTiboNumber(tibo.id);
  const title = `${tibo.name} (${num})`;
  const description = `${tibo.description} Part of the Tiboverse multiverse.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/tibo/${tibo.slug}`,
    },
    openGraph: {
      title: `${title} | tiboverse.`,
      description,
      url: `/tibo/${tibo.slug}`,
      siteName: "tiboverse.",
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | tiboverse.`,
      description,
    },
  };
}

export default async function TiboPage({ params }: TiboPageProps) {
  const { slug } = await params;
  const idx = TIBOS.findIndex((t) => t.slug === slug);
  if (idx === -1) notFound();

  const tibo = TIBOS[idx];
  const prevTibo = TIBOS[(idx - 1 + TIBOS.length) % TIBOS.length];
  const nextTibo = TIBOS[(idx + 1) % TIBOS.length];
  const origin = getPublicSiteOrigin();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ImageObject",
    name: `${tibo.name} (${formatTiboNumber(tibo.id)})`,
    description: tibo.description,
    contentUrl: `${origin}${tibo.image}`,
    url: `${origin}/tibo/${tibo.slug}`,
    ...(tibo.createdAt ? { datePublished: tibo.createdAt } : {}),
    ...(tibo.contributor
      ? {
          creator: {
            "@type": "Person",
            name: `@${tibo.contributor}`,
            url: `https://github.com/${encodeURIComponent(tibo.contributor)}`,
          },
        }
      : {}),
    isPartOf: {
      "@type": "CollectionPage",
      name: "tiboverse.",
      url: origin,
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
      <TiboDetailView tibo={tibo} prevTibo={prevTibo} nextTibo={nextTibo} />
    </>
  );
}
