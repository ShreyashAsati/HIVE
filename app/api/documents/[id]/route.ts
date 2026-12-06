import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAuth();
  if (denied) return denied;
  const { id } = await params;
  const { data: document, error } = await db
    .from("documents")
    .select("id,title,summary,category,tags,entities,source_type,raw_text,created_at")
    .eq("id", id)
    .single();
  if (error || !document) return NextResponse.json({ error: "Note not found" }, { status: 404 });

  // Related notes are a bonus: if this fails, still return the note
  const { data: related } = await db.rpc("related_documents", { target: id, match_count: 5 });
  return NextResponse.json({ document, related: related ?? [] });
}
