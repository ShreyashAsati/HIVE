import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { generate, parseJSON } from "@/lib/llm";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Raw = {
  headline?: string;
  learned?: { note_id: string; takeaway: string }[];
  unfinished?: { note_id: string; open: string }[];
  connections?: { recent_id: string; older_id: string; insight: string }[];
  next_step?: string;
};

export async function POST(req: NextRequest) {
  const denied = await requireAuth();
  if (denied) return denied;
  try {
    const { days = 7 } = await req.json().catch(() => ({}));
    const since = new Date(Date.now() - Number(days) * 864e5).toISOString();

    const { data: recent, error } = await db
      .from("documents")
      .select("id,title,summary,category,tags,raw_text,created_at")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(12);
    if (error) throw error;
    if (!recent?.length) return NextResponse.json({ empty: true, days });

    // Older notes that are similar in meaning to the recent ones
    const recentIds = new Set(recent.map((d) => d.id));
    const pairs: { recent_id: string; older_id: string; similarity: number }[] = [];
    for (const d of recent.slice(0, 6)) {
      const { data } = await db.rpc("related_documents", { target: d.id, match_count: 5 });
      let taken = 0;
      for (const r of data ?? []) {
        if (recentIds.has(r.id) || r.similarity < 0.55 || taken >= 2) continue;
        pairs.push({ recent_id: d.id, older_id: r.id, similarity: r.similarity });
        taken++;
      }
    }
    const olderIds = [...new Set(pairs.map((p) => p.older_id))];
    const { data: older } = olderIds.length
      ? await db.from("documents").select("id,title,summary,created_at").in("id", olderIds)
      : { data: [] as any[] };

    const titles = new Map<string, string>();
    recent.forEach((d) => titles.set(d.id, d.title));
    (older ?? []).forEach((d: any) => titles.set(d.id, d.title));

    const context =
      `RECENT NOTES (last ${days} days):\n` +
      recent.map((d) => `- id: ${d.id}\n  title: ${d.title}\n  saved: ${d.created_at.slice(0, 10)}\n  text: ${d.raw_text.slice(0, 600).replace(/\s+/g, " ")}`).join("\n") +
      `\n\nOLDER NOTES SIMILAR IN MEANING TO RECENT ONES:\n` +
      (pairs.length
        ? pairs.map((p) => {
            const o = (older ?? []).find((x: any) => x.id === p.older_id);
            return `- recent_id: ${p.recent_id} <-> older_id: ${p.older_id}\n  older title: ${o?.title}\n  older summary: ${o?.summary}`;
          }).join("\n")
        : "(none)");

    const raw = parseJSON<Raw>(
      await generate(context, {
        json: true,
        system:
          `You write a short daily brief for someone's personal notes. Today is ${new Date().toDateString()}.\n` +
          `Return JSON with keys: headline (one sentence overview), learned (up to 5 items {note_id, takeaway}), ` +
          `unfinished (up to 4 items {note_id, open}), connections (up to 3 items {recent_id, older_id, insight}), next_step (one sentence).\n` +
          `Rules: use only ids that appear in the input. "takeaway" is one plain sentence on what the note teaches or decides. ` +
          `"unfinished" lists only things the notes themselves leave open: unanswered questions, TODOs, undecided choices. Use an empty array if there are none. ` +
          `"connections" must come only from the OLDER NOTES pairs, and "insight" explains in one sentence why the two notes relate. Empty array if none. ` +
          `"next_step" is one concrete suggestion grounded in the notes. Do not invent facts.`,
      })
    );

    // Resolve titles on the server and drop anything the model made up
    const has = (id: string) => titles.has(id);
    return NextResponse.json({
      days,
      count: recent.length,
      brief: {
        headline: raw.headline ?? "",
        learned: (raw.learned ?? []).filter((x) => has(x.note_id)).map((x) => ({ ...x, title: titles.get(x.note_id)! })),
        unfinished: (raw.unfinished ?? []).filter((x) => has(x.note_id)).map((x) => ({ ...x, title: titles.get(x.note_id)! })),
        connections: (raw.connections ?? [])
          .filter((x) => has(x.recent_id) && has(x.older_id))
          .map((x) => ({ ...x, recent_title: titles.get(x.recent_id)!, older_title: titles.get(x.older_id)! })),
        next_step: raw.next_step ?? "",
      },
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? String(e) }, { status: 500 });
  }
}
