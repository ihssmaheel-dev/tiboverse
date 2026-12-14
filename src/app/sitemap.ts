import type { MetadataRoute } from "next";
import { TIBOS, getPublicSiteOrigin } from "@/lib/tibos";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getPublicSiteOrigin();
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: origin,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${origin}/about`,
      changeFrequency: "weekly",
      priority: 0.7,
    },
  ];

  const tiboPages: MetadataRoute.Sitemap = TIBOS.map((tibo) => ({
    url: `${origin}/tibo/${tibo.slug}`,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticPages, ...tiboPages];
}
