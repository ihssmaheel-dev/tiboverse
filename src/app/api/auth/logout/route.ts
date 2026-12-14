import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, getAuthCookieBaseOptions } from "@/lib/auth";
import { isSameOriginRequest } from "@/lib/github";

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const res = NextResponse.json({ ok: true });
  res.headers.set("Cache-Control", "no-store");
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    ...getAuthCookieBaseOptions(),
    maxAge: 0,
  });
  return res;
}
