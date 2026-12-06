import { NextResponse } from "next/server";
import { authEnabled, requireAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ required: authEnabled(), authed: (await requireAuth()) === null });
}
