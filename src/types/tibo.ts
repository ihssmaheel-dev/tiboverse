export type TiboCategory =
  | "originals"
  | "global"
  | "gender-age"
  | "faces"
  | "hair"
  | "beards"
  | "developers"
  | "fantasy"
  | "cursed"
  | "community";

export type TiboRarity =
  | "Common"
  | "Uncommon"
  | "Rare"
  | "Epic"
  | "Legendary"
  | "Mythical";

export interface Tibo {
  id: number;
  slug: string;
  name: string;
  description: string;
  category: TiboCategory;
  rarity: TiboRarity;
  image: string;
  traits: string[];
  variationNote: string;
  contributor?: string;
  createdAt?: string;
}

export interface PendingTibo {
  id: string;
  name: string;
  slug: string;
  contributor: string;
  prUrl: string;
  prNumber?: number;
  createdAt?: string;
}
