import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  const configured = Boolean(
    process.env.GITHUB_CLIENT_ID?.trim() &&
      process.env.GITHUB_CLIENT_SECRET?.trim()
  );

  return NextResponse.json(
    {
      configured,
      user: user ? { login: user.login, avatarUrl: user.avatarUrl } : null,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
