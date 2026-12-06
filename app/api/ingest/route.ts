import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { extractText, getDocumentProxy } from "unpdf";
import { db } from "@/lib/supabase";
import { generate, parseJSON } from "@/lib/llm";
import { embedDocs } from "@/lib/embed";
import { chunkText } from "@/lib/chunk";

export const maxDuration = 60;

type Analysis = {
  title: string; summary: string; category: string;
  tags: string[]; entities: { name: string; type: string }[];
};

// Accepts JSON { text, title? } for pasted notes, or multipart form with a file (pdf/txt/md).
export async function POST(req: NextRequest) {
  const denied = await requireAuth();
  if (denied) return denied;
  try {
    let text = "", title: string | undefined, sourceType = "note", daysAgo: number | undefined;

    if (req.headers.get("content-type")?.includes("multipart/form-data")) {
      const file = (await req.formData()).get("file") as File;
      title = file.name;
      if (file.name.toLowerCase().endsWith(".pdf")) {
        const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
        text = (await extractText(pdf, { mergePages: true })).text;
        sourceType = "pdf";
      } else {
        text = await file.text();
        sourceType = "text";
      }
    } else {
      const body = await req.json();
      text = body.text; title = body.title; daysAgo = body.daysAgo; // daysAgo is used by the demo seed script
    }

    // PDFs often contain NUL bytes and broken surrogate pairs, which Postgres rejects
    text = (text ?? "")
      .replace(/\u0000/g, "")
      .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "")
      .trim();
    if (!text) return NextResponse.json({ error: "No text found. Scanned PDFs (images of pages) have no text to extract." }, { status: 400 });

    // Free-tier embedding limits make huge files impractical; fail early with a clear fix
    const MAX_CHUNKS = 400; // roughly 120 pages of text
    if (chunkText(text).length > MAX_CHUNKS)
      return NextResponse.json({ error: `This file is too large for the free tier (over ${MAX_CHUNKS} chunks, about 120 pages). Split it by chapter and upload the parts you need.` }, { status: 400 });

    // 1) Claude/Gemini organises the document: title, summary, category, tags, entities
    const analysis = parseJSON<Analysis>(
      await generate(
        `Analyse this document and return JSON with keys: title (short), summary (2 sentences), ` +
        `category (one of: idea, study, work, personal, research, other), tags (3-6 lowercase strings), ` +
        `entities (array of {name, type} where type is person, project, concept, or organization).\n\n` +
        text.slice(0, 12000),
        { json: true }
      )
    );

    // 2) Store the document
    const { data: doc, error } = await db.from("documents").insert({
      title: title && sourceType !== "note" ? title : analysis.title,
      summary: analysis.summary, category: analysis.category,
      tags: analysis.tags, entities: analysis.entities,
      source_type: sourceType, raw_text: text,
      ...(typeof daysAgo === "number" && { created_at: new Date(Date.now() - daysAgo * 864e5).toISOString() }),
    }).select().single();
    if (error) throw error;

    // 3) Chunk + embed + store for semantic search
    const chunks = chunkText(text);
    let vectors: number[][];
    try {
      vectors = await embedDocs(chunks);
    } catch (e) {
      await db.from("documents").delete().eq("id", doc.id);
      throw e;
    }
    const rows = chunks.map((content, i) => ({
      doc_id: doc.id, chunk_index: i, content, embedding: vectors[i],
    }));
    for (let i = 0; i < rows.length; i += 100) {        // batches keep each request small
      const { error: cErr } = await db.from("chunks").insert(rows.slice(i, i + 100));
      if (cErr) {
        await db.from("documents").delete().eq("id", doc.id); // no half-saved documents
        throw cErr;
      }
    }

    return NextResponse.json({ id: doc.id, title: doc.title, summary: doc.summary,
      category: doc.category, tags: doc.tags, chunks: chunks.length });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? String(e) }, { status: 500 });
  }
}
