// Simple shared-password gate. If APP_PASSWORD is not set (local dev), the app is open.
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createHash, createHmac, timingSafeEqual } from "crypto";

export const COOKIE = "mv_auth";

export const authEnabled = () => !!process.env.APP_PASSWORD;

// The cookie holds a keyed hash of the password, never the password itself
export const token = () =>
  createHmac("sha256", process.env.AUTH_SECRET || "dev-secret").update(process.env.APP_PASSWORD || "").digest("hex");

function safeEqual(a: string, b: string) {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export const checkPassword = (pw: string) => safeEqual(pw, process.env.APP_PASSWORD || "");

// Returns null when allowed, or a 401 response to send back
export async function requireAuth(): Promise<NextResponse | null> {
  if (!authEnabled()) return null;
  const value = (await cookies()).get(COOKIE)?.value;
  if (value && safeEqual(value, token())) return null;
  return NextResponse.json({ error: "Not signed in" }, { status: 401 });
}
