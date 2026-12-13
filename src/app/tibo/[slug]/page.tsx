import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TIBOS, formatTiboNumber, getTiboBySlug } from "@/lib/tibos";
import { TiboDetailView } from "@/components/TiboDetailView";

interface TiboPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return TIBOS.map((tibo) => ({ slug: tibo.slug }));
}

export async function generateMetadata({ params }: TiboPageProps): Promise<Metadata> {
  const { slug } = await params;
  const tibo = getTiboBySlug(slug);
  if (!tibo) {
    return { title: "Tibo Not Found" };
  }

  const num = formatTiboNumber(tibo.id);
  const title = `${tibo.name} (${num})`;
  const description = `${tibo.description} — ${tibo.variationNote}. Part of the Tiboverse multiverse.`;

  return {
    title,
    description,
    openGraph: {
      title: `${title} | Tiboverse`,
      description,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | Tiboverse`,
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

  return <TiboDetailView tibo={tibo} prevTibo={prevTibo} nextTibo={nextTibo} />;
}
