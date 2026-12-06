// MindVault agent: the model decides which tool to call (search, open, relate, list)
// and loops until it can answer. Works with Gemini (free) or Claude via LLM_PROVIDER.
import { db } from "./supabase";
import { embedQuery } from "./embed";

export type Source = { ref: number; doc_id: string; title: string; snippet: string; similarity: number };
export type Step = { label: string; detail: string };

const MAX_TURNS = 6;

const TOOLS = [
  {
    name: "search_notes",
    description:
      "Search the user's saved notes by meaning. Use this first for any question about what the user saved or knows. Returns passages, each with a ref number to cite.",
    props: { query: { type: "string", description: "What to look for, in natural language" } },
    required: ["query"],
  },
  {
    name: "get_note",
    description: "Open one note in full by its note_id. Use when a search passage is not enough to answer.",
    props: { id: { type: "string", description: "The note_id (a uuid) from an earlier tool result" } },
    required: ["id"],
  },
  {
    name: "find_related",
    description: "Find notes similar in meaning to a given note. Use for questions about connections between notes.",
    props: { id: { type: "string", description: "The note_id (a uuid) from an earlier tool result" } },
    required: ["id"],
  },
  {
    name: "list_notes",
    description:
      "List the user's notes (newest first) with title, category, tags, summary and save date. Use for questions about time ('this week', 'last month'), categories, or overviews.",
    props: { category: { type: "string", description: "Optional filter: idea, study, work, personal, research or other" } },
    required: [] as string[],
  },
];

const system = () =>
  `You are MindVault, an assistant that answers questions from the user's own saved notes. Today is ${new Date().toDateString()}.\n` +
  `Rules:\n- Use the tools to look things up. Search before answering anything about the notes. You may call several tools.\n` +
  `- Answer ONLY from what the tools return. If the notes do not contain the answer, say so plainly. Never invent details.\n` +
  `- Cite evidence inline as [n] using only the ref numbers returned by search_notes and get_note.\n` +
  `- Be concise and direct.`;

// ---------- tool execution ----------
class Ctx {
  sources: Source[] = [];
  steps: Step[] = [];
  private refs = new Map<string, number>();
  ref(key: string, make: (n: number) => Source): number {
    if (!this.refs.has(key)) {
      const n = this.refs.size + 1;
      this.refs.set(key, n);
      this.sources.push(make(n));
    }
    return this.refs.get(key)!;
  }
}

async function runTool(name: string, args: any, ctx: Ctx): Promise<any> {
  try {
    if (name === "search_notes") {
      const q = String(args.query ?? "");
      const { data: hits, error } = await db.rpc("match_chunks", { query_embedding: await embedQuery(q), match_count: 6 });
      if (error) throw error;
      const ids = [...new Set((hits ?? []).map((h: any) => h.doc_id))];
      const { data: docs } = await db.from("documents").select("id,title").in("id", ids);
      const title = (id: string) => docs?.find((d) => d.id === id)?.title ?? "Untitled";
      const results = (hits ?? []).map((h: any) => ({
        ref: ctx.ref(`c:${h.id}`, (n) => ({
          ref: n, doc_id: h.doc_id, title: title(h.doc_id), snippet: h.content.slice(0, 200), similarity: h.similarity,
        })),
        note_id: h.doc_id, title: title(h.doc_id), passage: h.content.slice(0, 700),
      }));
      ctx.steps.push({ label: `Searched your notes for "${q}"`, detail: `${results.length} passages from ${ids.length} note${ids.length === 1 ? "" : "s"}` });
      return { results };
    }

    if (name === "get_note") {
      const { data: d, error } = await db.from("documents").select("id,title,raw_text,created_at").eq("id", args.id).single();
      if (error || !d) return { error: "No note with that id. Use a note_id from an earlier result." };
      const ref = ctx.ref(`d:${d.id}`, (n) => ({ ref: n, doc_id: d.id, title: d.title, snippet: d.raw_text.slice(0, 200), similarity: 1 }));
      ctx.steps.push({ label: `Opened "${d.title}"`, detail: `${Math.min(d.raw_text.length, 6000)} characters read` });
      return { ref, title: d.title, saved: d.created_at, text: d.raw_text.slice(0, 6000) };
    }

    if (name === "find_related") {
      const { data: d } = await db.from("documents").select("title").eq("id", args.id).single();
      const { data, error } = await db.rpc("related_documents", { target: args.id, match_count: 5 });
      if (error) throw error;
      ctx.steps.push({ label: `Looked for notes related to "${d?.title ?? "a note"}"`, detail: `${data?.length ?? 0} found` });
      return { related: (data ?? []).map((r: any) => ({ note_id: r.id, title: r.title, similarity: Number(r.similarity.toFixed(2)) })) };
    }

    if (name === "list_notes") {
      let q = db.from("documents").select("id,title,category,tags,summary,created_at").order("created_at", { ascending: false }).limit(40);
      if (args.category) q = q.eq("category", String(args.category).toLowerCase());
      const { data, error } = await q;
      if (error) throw error;
      ctx.steps.push({ label: args.category ? `Listed your ${args.category} notes` : "Listed your notes", detail: `${data?.length ?? 0} notes` });
      return { notes: (data ?? []).map((n) => ({ note_id: n.id, ...n, id: undefined })) };
    }

    return { error: `Unknown tool ${name}` };
  } catch (e: any) {
    return { error: e.message ?? String(e) };
  }
}

// ---------- provider loops ----------
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function postRetry(url: string, init: RequestInit, label: string, tries = 4) {
  for (let a = 0; a < tries; a++) {
    const res = await fetch(url, init);
    if (res.ok) return res.json();
    if ((res.status === 429 || res.status === 503) && a < tries - 1) { await sleep(3000 * 2 ** a); continue; }
    throw new Error(`${label} error: ${await res.text()}`);
  }
}

async function geminiLoop(question: string, ctx: Ctx): Promise<string> {
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" +
    (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite") + ":generateContent?key=" + process.env.GEMINI_API_KEY;
  const decls = TOOLS.map((t) => ({
    name: t.name, description: t.description,
    parameters: { type: "object", properties: t.props, required: t.required },
  }));
  const contents: any[] = [{ role: "user", parts: [{ text: question }] }];

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const data = await postRetry(url, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system() }] },
        contents,
        ...(turn < MAX_TURNS - 1 && { tools: [{ functionDeclarations: decls }] }),
      }),
    }, "Gemini");
    const content = data.candidates?.[0]?.content;
    if (!content?.parts) throw new Error("Gemini returned no content: " + JSON.stringify(data).slice(0, 300));
    contents.push(content); // sent back unchanged, so Gemini keeps its reasoning context

    const calls = content.parts.filter((p: any) => p.functionCall);
    if (!calls.length) return content.parts.filter((p: any) => p.text && !p.thought).map((p: any) => p.text).join("");

    const responses = [];
    for (const p of calls) {
      const out = await runTool(p.functionCall.name, p.functionCall.args ?? {}, ctx);
      responses.push({ functionResponse: { name: p.functionCall.name, ...(p.functionCall.id && { id: p.functionCall.id }), response: { result: out } } });
    }
    contents.push({ role: "user", parts: responses });
  }
  return "I could not finish looking through your notes. Try a more specific question.";
}

async function claudeLoop(question: string, ctx: Ctx): Promise<string> {
  const tools = TOOLS.map((t) => ({
    name: t.name, description: t.description,
    input_schema: { type: "object", properties: t.props, required: t.required },
  }));
  const messages: any[] = [{ role: "user", content: question }];

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const data = await postRetry("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: "claude-haiku-5-5", max_tokens: 1500, system: system(), messages,
        ...(turn < MAX_TURNS - 1 && { tools }),
      }),
    }, "Claude");
    messages.push({ role: "assistant", content: data.content });

    const uses = data.content.filter((b: any) => b.type === "tool_use");
    if (!uses.length) return data.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");

    const results = [];
    for (const u of uses) {
      const out = await runTool(u.name, u.input ?? {}, ctx);
      results.push({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(out) });
    }
    messages.push({ role: "user", content: results });
  }
  return "I could not finish looking through your notes. Try a more specific question.";
}

export async function runAgent(question: string) {
  const ctx = new Ctx();
  const answer = process.env.LLM_PROVIDER === "claude" ? await claudeLoop(question, ctx) : await geminiLoop(question, ctx);
  // Show only the sources the answer actually cites (all of them if it cites none)
  const cited = new Set([...answer.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\]/g)].flatMap((m) => m[1].split(",").map((n) => parseInt(n.trim(), 10))));
  const sources = ctx.sources.filter((s) => cited.has(s.ref));
  return { answer, sources: sources.length ? sources : ctx.sources, steps: ctx.steps };
}
