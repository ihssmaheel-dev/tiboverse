import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { OAUTH_STATE_COOKIE_NAME } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const origin = request.nextUrl.origin;

  if (!clientId) {
    return NextResponse.redirect(new URL("/?auth_error=not_configured", origin));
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
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  return res;
}
