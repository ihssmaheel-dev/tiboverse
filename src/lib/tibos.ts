import tibosData from "@/data/tibos.json";
import type { Tibo } from "@/types/tibo";

export const TIBOS: Tibo[] = tibosData as Tibo[];

export function formatTiboNumber(id: number): string {
  return `#${String(id).padStart(3, "0")}`;
}

export function getTiboBySlug(slug: string): Tibo | undefined {
  return TIBOS.find((t) => t.slug === slug);
}
