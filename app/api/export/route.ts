import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Downloads every note as one Markdown file: a backup you own, no lock-in
export async function GET() {
  const denied = await requireAuth();
  if (denied) return denied;

  const { data, error } = await db
    .from("documents")
    .select("title,summary,category,tags,raw_text,created_at")
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const date = new Date().toISOString().slice(0, 10);
  const body =
    `# MindVault export\n\nExported ${date}, ${data?.length ?? 0} notes\n\n` +
    (data ?? [])
      .map((d) => `---\n\n## ${d.title}\n\n*${d.category} | ${(d.tags ?? []).join(", ")} | saved ${String(d.created_at).slice(0, 10)}*\n\n> ${d.summary}\n\n${d.raw_text}\n`)
      .join("\n");

  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="mindvault-export-${date}.md"`,
    },
  });
}
