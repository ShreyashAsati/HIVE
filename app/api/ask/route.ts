import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { generate } from "@/lib/llm";
import { embedQuery } from "@/lib/embed";
import { runAgent } from "@/lib/agent";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const denied = await requireAuth();
  if (denied) return denied;
  const { question } = await req.json();
  if (!question) return NextResponse.json({ error: "No question" }, { status: 400 });

  try {
    // Main path: the model chooses its own tools
    return NextResponse.json({ ...(await runAgent(question)), mode: "agent" });
  } catch (agentErr: any) {
    console.error("Agent failed, falling back to simple search:", agentErr.message);
    try {
      return NextResponse.json({ ...(await simpleAnswer(question)), mode: "simple" });
    } catch (e: any) {
      return NextResponse.json({ error: e.message ?? String(e) }, { status: 500 });
    }
  }
}

// Fallback: one fixed search, then answer. Less smart, but reliable for demos.
async function simpleAnswer(question: string) {
  const { data: hits, error } = await db.rpc("match_chunks", { query_embedding: await embedQuery(question), match_count: 8 });
  if (error) throw error;
  if (!hits?.length) return { answer: "Your vault is empty. Add some notes first.", sources: [], steps: [] };

  const ids = [...new Set(hits.map((h: any) => h.doc_id))];
  const { data: docs } = await db.from("documents").select("id,title").in("id", ids);
  const titleOf = (id: string) => docs?.find((d) => d.id === id)?.title ?? "Untitled";
  const context = hits.map((h: any, i: number) => `[${i + 1}] (from "${titleOf(h.doc_id)}")\n${h.content}`).join("\n\n---\n\n");

  const answer = await generate(`Question: ${question}\n\nNotes from the user's vault:\n\n${context}`, {
    system: "You answer questions using ONLY the user's notes provided. Cite sources inline as [1], [2]. If the notes don't contain the answer, say so plainly. Never invent details.",
  });
  return {
    answer,
    sources: hits.map((h: any, i: number) => ({ ref: i + 1, doc_id: h.doc_id, title: titleOf(h.doc_id), snippet: h.content.slice(0, 200), similarity: h.similarity })),
    steps: [{ label: "Searched your notes", detail: `${hits.length} passages` }],
  };
}
