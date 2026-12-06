import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type Link = { source: string; target: string; similarity: number; shared: string[] };

export async function GET() {
  const denied = await requireAuth();
  if (denied) return denied;
  const { data: docs, error } = await db.from("documents").select("id,title,category,tags,entities");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data: edges, error: eErr } = await db.rpc("graph_edges", { min_sim: 0.5 });
  if (eErr)
    return NextResponse.json(
      { error: `The graph function is missing or failed (${eErr.message}). Run supabase/day5.sql in the Supabase SQL Editor.` },
      { status: 500 }
    );

  const links = new Map<string, Link>();
  const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const get = (a: string, b: string): Link => {
    const k = key(a, b);
    if (!links.has(k)) links.set(k, a < b ? { source: a, target: b, similarity: 0, shared: [] } : { source: b, target: a, similarity: 0, shared: [] });
    return links.get(k)!;
  };

  // 1) links from similar meaning
  for (const e of edges ?? []) get(e.source, e.target).similarity = e.similarity;

  // 2) links from shared people / projects / ideas
  const byEntity = new Map<string, { name: string; ids: Set<string> }>();
  for (const d of docs ?? []) {
    for (const en of (d.entities ?? []) as { name: string }[]) {
      const n = (en.name ?? "").trim();
      if (n.length < 3) continue;
      const k = n.toLowerCase();
      if (!byEntity.has(k)) byEntity.set(k, { name: n, ids: new Set() });
      byEntity.get(k)!.ids.add(d.id);
    }
  }
  for (const { name, ids } of byEntity.values()) {
    const list = [...ids];
    if (list.length < 2 || list.length > 10) continue; // skip very generic terms
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const l = get(list[i], list[j]);
        if (!l.shared.includes(name)) l.shared.push(name);
      }
  }

  return NextResponse.json({
    nodes: (docs ?? []).map((d) => ({ id: d.id, title: d.title, category: d.category, tags: d.tags ?? [] })),
    links: [...links.values()],
  });
}
