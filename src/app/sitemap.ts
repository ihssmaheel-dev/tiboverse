import type { MetadataRoute } from "next";
import { TIBOS, getPublicSiteOrigin } from "@/lib/tibos";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getPublicSiteOrigin();
  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: origin,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${origin}/about`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${origin}/contributors`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.7,
    },
  ];

  const tiboPages: MetadataRoute.Sitemap = TIBOS.map((tibo) => ({
    url: `${origin}/tibo/${tibo.slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticPages, ...tiboPages];
}
