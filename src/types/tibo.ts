export interface Tibo {
  id: number;
  slug: string;
  name: string;
  description: string;
  image: string;
  contributor?: string;
  createdAt?: string;
  featured?: boolean;
  sponsorLabel?: string;
  sponsorUrl?: string;
}

export interface PendingTibo {
  id: string;
  name: string;
  slug: string;
  contributor: string;
  prUrl: string;
  prNumber?: number;
  createdAt?: string;
  status?: "waiting" | "queued";
}
