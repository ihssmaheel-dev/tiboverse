import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  const configured = Boolean(
    process.env.GITHUB_CLIENT_ID?.trim() &&
      process.env.GITHUB_CLIENT_SECRET?.trim()
  );
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || null;

  return NextResponse.json(
    {
      configured,
      turnstileSiteKey,
      user: user ? { login: user.login, avatarUrl: user.avatarUrl } : null,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
