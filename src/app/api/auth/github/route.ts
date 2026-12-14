import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { OAUTH_STATE_COOKIE_NAME, getAuthCookieBaseOptions } from "@/lib/auth";
import { getAppOrigin } from "@/lib/github";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const origin = getAppOrigin(request);
  const clientId = process.env.GITHUB_CLIENT_ID?.trim();

  if (!clientId) {
    return NextResponse.redirect(new URL("/?auth_error=not_configured", origin));
  }

  const ip = getClientIp(request);
  const rl = await checkRateLimit(`auth:start:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.redirect(new URL("/?auth_error=rate_limited", origin));
  }

  const state = crypto.randomBytes(24).toString("base64url");
  const redirectUri = `${origin}/api/auth/callback`;

  const authorizeUrl = new URL("https://github.com/login/oauth/authorize");
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("scope", "read:user");
  authorizeUrl.searchParams.set("state", state);

  const res = NextResponse.redirect(authorizeUrl);
  res.headers.set("Cache-Control", "no-store");
  res.cookies.set(OAUTH_STATE_COOKIE_NAME, state, {
    ...getAuthCookieBaseOptions(),
    maxAge: 600,
  });
  return res;
}
