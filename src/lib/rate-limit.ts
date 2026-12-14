import type { NextRequest } from "next/server";

interface WindowBucket {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, WindowBucket>();
const memoryLocks = new Map<string, number>();

function getUpstashConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  return { url, token };
}

export function getClientIp(request: NextRequest): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  const forwardedFor = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  const raw = realIp || forwardedFor || "unknown";
  const cleaned = raw.replace(/[^a-fA-F0-9:.]/g, "").slice(0, 64);
  return cleaned || "unknown";
}

/**
 * Fixed-window rate limiter backed by Upstash Redis REST when configured,
 * falling back to bounded in-memory buckets in local/single-instance mode.
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const upstash = getUpstashConfig();
  if (upstash) {
    try {
      const res = await fetch(`${upstash.url}/pipeline`, {
        method: "POST",
        signal: AbortSignal.timeout(4_000),
        headers: {
          Authorization: `Bearer ${upstash.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", `rl:${key}`],
          ["PEXPIRE", `rl:${key}`, String(windowMs), "NX"],
          ["PTTL", `rl:${key}`],
        ]),
      });

      if (res.ok) {
        const data = (await res.json()) as Array<{ result?: number }>;
        const count = Number(data?.[0]?.result ?? 0);
        const ttlMs = Math.max(1_000, Number(data?.[2]?.result ?? windowMs));
        return {
          allowed: count <= limit,
          retryAfterSec: Math.ceil(ttlMs / 1000),
        };
      }
    } catch {
      // fall back to in-memory limiter if Redis is transiently unreachable
    }
  }

  const now = Date.now();
  if (memoryBuckets.size > 1000) {
    for (const [k, bucket] of memoryBuckets) {
      if (bucket.resetAt <= now) memoryBuckets.delete(k);
    }
  }

  const existing = memoryBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: Math.ceil(windowMs / 1000) };
  }

  existing.count += 1;
  return {
    allowed: existing.count <= limit,
    retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

export async function acquireInFlightLock(
  key: string,
  ttlMs: number
): Promise<boolean> {
  const upstash = getUpstashConfig();
  if (upstash) {
    try {
      const res = await fetch(
        `${upstash.url}/set/${encodeURIComponent(`lock:${key}`)}/1/PX/${ttlMs}/NX`,
        {
          method: "POST",
          signal: AbortSignal.timeout(4_000),
          headers: {
            Authorization: `Bearer ${upstash.token}`,
          },
        }
      );
      if (res.ok) {
        const data = (await res.json()) as { result?: string | null };
        return data.result === "OK";
      }
    } catch {
      // fall through to local lock
    }
  }

  const now = Date.now();
  if (memoryLocks.size > 500) {
    for (const [k, expiresAt] of memoryLocks) {
      if (expiresAt <= now) memoryLocks.delete(k);
    }
  }
  const expiresAt = memoryLocks.get(key) ?? 0;
  if (expiresAt > now) {
    return false;
  }
  memoryLocks.set(key, now + ttlMs);
  return true;
}

export async function releaseInFlightLock(key: string): Promise<void> {
  memoryLocks.delete(key);
  const upstash = getUpstashConfig();
  if (upstash) {
    try {
      await fetch(`${upstash.url}/del/${encodeURIComponent(`lock:${key}`)}`, {
        method: "POST",
        signal: AbortSignal.timeout(3_000),
        headers: {
          Authorization: `Bearer ${upstash.token}`,
        },
      });
    } catch {
      // ignore lock release errors; TTL guarantees expiry
    }
  }
}

export async function verifyTurnstileToken(
  token: string | null,
  ip: string
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return true;
  if (!token || token.length > 2048) return false;

  try {
    const body = new URLSearchParams();
    body.set("secret", secret);
    body.set("response", token);
    if (ip !== "unknown") {
      body.set("remoteip", ip);
    }

    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        signal: AbortSignal.timeout(8_000),
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      }
    );
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return Boolean(data.success);
  } catch {
    return false;
  }
}
