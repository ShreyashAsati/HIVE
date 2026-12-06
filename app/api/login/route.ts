import { NextRequest, NextResponse } from "next/server";
import { authEnabled, checkPassword, token, COOKIE } from "@/lib/auth";

export async function POST(req: NextRequest) {
  if (!authEnabled()) return NextResponse.json({ ok: true });
  const { password = "" } = await req.json().catch(() => ({}));
  if (!checkPassword(String(password))) {
    await new Promise((r) => setTimeout(r, 800)); // slows down password guessing
    return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, token(), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 14, path: "/",
  });
  return res;
}
