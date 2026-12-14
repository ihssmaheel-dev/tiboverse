import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  OAUTH_STATE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  createSessionToken,
  getAuthCookieBaseOptions,
} from "@/lib/auth";
import {
  getAppOrigin,
  getBlockedGitHubHandles,
  isValidGitHubAvatarUrl,
  isValidGitHubHandle,
} from "@/lib/github";

function redirectWithAuthError(origin: string, code: string) {
  const res = NextResponse.redirect(
    new URL(`/?auth_error=${encodeURIComponent(code)}`, origin)
  );
  res.headers.set("Cache-Control", "no-store");
  res.cookies.set(OAUTH_STATE_COOKIE_NAME, "", {
    ...getAuthCookieBaseOptions(),
    maxAge: 0,
  });
  return res;
}

export async function GET(request: NextRequest) {
  const origin = getAppOrigin(request);
  const providerError = request.nextUrl.searchParams.get("error");
  if (providerError) {
    return redirectWithAuthError(
      origin,
      providerError === "access_denied" ? "cancelled" : "oauth_denied"
    );
  }

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const savedState = request.cookies.get(OAUTH_STATE_COOKIE_NAME)?.value;

  if (!code || !state || !savedState) {
    return redirectWithAuthError(origin, "oauth_state");
  }

  const stateBuf = Buffer.from(state);
  const savedBuf = Buffer.from(savedState);
  if (
    stateBuf.length !== savedBuf.length ||
    !crypto.timingSafeEqual(stateBuf, savedBuf)
  ) {
    return redirectWithAuthError(origin, "oauth_state");
  }

  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return redirectWithAuthError(origin, "not_configured");
  }

  let tokenJson: { access_token?: string };
  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      signal: AbortSignal.timeout(12_000),
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: `${origin}/api/auth/callback`,
      }),
    });

    if (!tokenRes.ok) {
      return redirectWithAuthError(origin, "token_exchange");
    }

    tokenJson = (await tokenRes.json()) as { access_token?: string };
  } catch {
    return redirectWithAuthError(origin, "token_exchange");
  }

  if (!tokenJson.access_token) {
    return redirectWithAuthError(origin, "token_exchange");
  }

  let userJson: { login?: string; avatar_url?: string; created_at?: string };
  try {
    const userRes = await fetch("https://api.github.com/user", {
      signal: AbortSignal.timeout(12_000),
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${tokenJson.access_token}`,
        "User-Agent": "tiboverse-app",
      },
    });

    if (!userRes.ok) {
      return redirectWithAuthError(origin, "user_fetch");
    }

    userJson = (await userRes.json()) as {
      login?: string;
      avatar_url?: string;
      created_at?: string;
    };
  } catch {
    return redirectWithAuthError(origin, "user_fetch");
  }

  if (!userJson.login || !isValidGitHubHandle(userJson.login)) {
    return redirectWithAuthError(origin, "user_fetch");
  }

  if (getBlockedGitHubHandles().has(userJson.login.toLowerCase())) {
    return redirectWithAuthError(origin, "account_blocked");
  }

  const minAgeDays = Number(process.env.MIN_GITHUB_ACCOUNT_AGE_DAYS ?? "0");
  if (Number.isFinite(minAgeDays) && minAgeDays > 0 && userJson.created_at) {
    const createdMs = Date.parse(userJson.created_at);
    if (
      Number.isFinite(createdMs) &&
      Date.now() - createdMs < minAgeDays * 86_400_000
    ) {
      return redirectWithAuthError(origin, "account_too_new");
    }
  }

  const safeAvatar =
    typeof userJson.avatar_url === "string" &&
    isValidGitHubAvatarUrl(userJson.avatar_url)
      ? userJson.avatar_url
      : "";

  const sessionToken = createSessionToken({
    login: userJson.login,
    avatarUrl: safeAvatar,
  });

  if (!sessionToken) {
    return redirectWithAuthError(origin, "session_secret");
  }

  const res = NextResponse.redirect(new URL("/?add_tibo=1", origin));
  res.headers.set("Cache-Control", "no-store");
  res.cookies.set(OAUTH_STATE_COOKIE_NAME, "", {
    ...getAuthCookieBaseOptions(),
    maxAge: 0,
  });
  res.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
    ...getAuthCookieBaseOptions(),
    maxAge: 60 * 60 * 24,
  });
  return res;
}
