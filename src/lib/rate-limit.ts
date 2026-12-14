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

const LOCAL_DEV_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

function getExpectedTurnstileHostnames(requestHostname?: string): Set<string> {
  const isProd = process.env.NODE_ENV === "production";
  const allowlist = new Set<string>();

  const configured = process.env.TURNSTILE_HOSTNAMES?.trim();
  if (configured) {
    for (const raw of configured.split(",")) {
      const host = raw.trim().toLowerCase().split(":")[0];
      if (host && (!isProd || !LOCAL_DEV_HOSTS.has(host))) {
        allowlist.add(host);
      }
    }
    return allowlist;
  }

  for (const envUrl of [process.env.NEXT_PUBLIC_SITE_URL]) {
    if (!envUrl) continue;
    try {
      const host = new URL(envUrl.trim()).hostname.toLowerCase();
      if (host && (!isProd || !LOCAL_DEV_HOSTS.has(host))) {
        allowlist.add(host);
      }
    } catch {
      // ignore invalid URL
    }
  }

  for (const vercelHost of [
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_URL,
  ]) {
    const host = vercelHost?.trim().toLowerCase().split(":")[0];
    if (host && (!isProd || !LOCAL_DEV_HOSTS.has(host))) {
      allowlist.add(host);
    }
  }

  if (!isProd && requestHostname) {
    const cleaned = requestHostname.trim().toLowerCase().split(":")[0];
    if (cleaned) allowlist.add(cleaned);
  }

  return allowlist;
}

export async function verifyTurnstileToken(
  token: string | null,
  ip: string,
  expectedAction = "submit_tibo",
  requestHostname?: string
): Promise<boolean> {
  const secret =
    process.env.TURNSTILE_SECRET_KEY?.trim() ||
    process.env.TURNSTILE_SECRET?.trim();
  const siteKeyConfigured = Boolean(
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim()
  );
  if (!secret) {
    if (siteKeyConfigured) {
      console.error(
        "turnstile: NEXT_PUBLIC_TURNSTILE_SITE_KEY is set without TURNSTILE_SECRET_KEY."
      );
      return false;
    }
    return true;
  }
  if (typeof token !== "string" || token.length === 0 || token.length > 2048) {
    return false;
  }

  const isDummySecret =
    process.env.NODE_ENV !== "production" && secret.startsWith("1x0000");
  const expectedHostnames = getExpectedTurnstileHostnames(requestHostname);
  if (!isDummySecret && expectedHostnames.size === 0) {
    console.error(
      "turnstile: No allowed production hostnames configured (set TURNSTILE_HOSTNAMES or NEXT_PUBLIC_SITE_URL)."
    );
    return false;
  }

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
        signal: AbortSignal.timeout(10_000),
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      }
    );
    if (!res.ok) return false;
    const data = (await res.json()) as {
      success?: boolean;
      action?: string;
      hostname?: string;
    };
    if (data.success !== true) return false;
    if (isDummySecret) return true;

    const hostnameOk =
      typeof data.hostname === "string" &&
      expectedHostnames.has(data.hostname.toLowerCase());
    const actionOk = data.action === expectedAction;
    return hostnameOk && actionOk;
  } catch {
    return false;
  }
}
