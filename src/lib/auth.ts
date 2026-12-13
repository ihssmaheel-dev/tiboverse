import crypto from "node:crypto";
import { cookies } from "next/headers";
import { isValidGitHubHandle } from "@/lib/github";

export const SESSION_COOKIE_NAME = "tiboverse_session";
export const OAUTH_STATE_COOKIE_NAME = "tiboverse_oauth_state";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export interface SessionUser {
  login: string;
  avatarUrl: string;
  exp: number;
}

function getSessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV !== "production") {
    return "tiboverse-dev-only-secret-change-in-prod";
  }
  return null;
}

function signPayload(encoded: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(encoded)
    .digest("base64url");
}

export function createSessionToken(user: Omit<SessionUser, "exp">): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;
  const payload: SessionUser = {
    ...user,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(encoded, secret);
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const secret = getSessionSecret();
  if (!secret) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expectedSig = signPayload(encoded, secret);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionUser;
    if (
      !parsed ||
      typeof parsed.login !== "string" ||
      !isValidGitHubHandle(parsed.login) ||
      typeof parsed.avatarUrl !== "string" ||
      (parsed.avatarUrl !== "" && !parsed.avatarUrl.startsWith("https://")) ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(raw);
}
