"use client";

import { useMemo, useState } from "react";
import { Icon } from "./Icons";
import { ago, catVar, type Doc } from "./types";

export default function Vault({ docs, loading, onOpen, onAdd }: {
  docs: Doc[]; loading: boolean; onOpen: (id: string) => void; onAdd: () => void;
}) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [sort, setSort] = useState<"new" | "old" | "az">("new");

  const cats = useMemo(() => {
    const m = new Map<string, number>();
    docs.forEach((d) => m.set(d.category, (m.get(d.category) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [docs]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = docs.filter((d) =>
      (cat === "all" || d.category === cat) &&
      (!needle || [d.title, d.summary, ...(d.tags ?? [])].join(" ").toLowerCase().includes(needle)));
    list.sort((a, b) =>
      sort === "az" ? a.title.localeCompare(b.title)
      : sort === "old" ? a.created_at.localeCompare(b.created_at)
      : b.created_at.localeCompare(a.created_at));
    return list;
  }, [docs, q, cat, sort]);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Vault</h1>
          <p>{docs.length} note{docs.length === 1 ? "" : "s"} across {cats.length} categor{cats.length === 1 ? "y" : "ies"}</p>
        </div>
        <button className="btn" onClick={onAdd}><Icon name="plus" size={16} />Add note</button>
      </div>

      <div className="toolbar">
        <label className="search">
          <Icon name="search" size={16} />
          <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by title, summary or tag" aria-label="Filter notes" />
        </label>
        <select value={sort} onChange={(e) => setSort(e.target.value as any)} aria-label="Sort notes">
          <option value="new">Newest first</option>
          <option value="old">Oldest first</option>
          <option value="az">A to Z</option>
        </select>
      </div>

      <div className="pills" role="group" aria-label="Category filter">
        <button className={`pill ${cat === "all" ? "on" : ""}`} onClick={() => setCat("all")}>All <span>{docs.length}</span></button>
        {cats.map(([c, n]) => (
          <button key={c} className={`pill ${cat === c ? "on" : ""}`} onClick={() => setCat(c)}>
            <i className="dot" style={{ background: catVar(c) }} />{c} <span>{n}</span>
          </button>
        ))}
      </div>

      {loading && docs.length === 0 && (
        <div className="cards">{[0, 1, 2, 3].map((i) => <div key={i} className="card"><div className="sk-block"><div className="sk" style={{ width: "60%", height: 18 }} /><div className="sk" /><div className="sk" style={{ width: "80%" }} /></div></div>)}</div>
      )}
      {!loading && docs.length === 0 && (
        <div className="panel welcome"><h2>Nothing here yet</h2><p className="hint">Save your first note and it will show up here with a summary and tags.</p><button className="btn" onClick={onAdd}><Icon name="plus" size={16} />Add a note</button></div>
      )}
      {docs.length > 0 && shown.length === 0 && <p className="empty">No notes match that filter.</p>}

      <div className="cards">
        {shown.map((d) => (
          <button key={d.id} className="card" onClick={() => onOpen(d.id)}>
            <span className="card-top"><i className="dot" style={{ background: catVar(d.category) }} />{d.category}<span className="when">{ago(d.created_at)}</span></span>
            <span className="card-title">{d.title}</span>
            <span className="card-sum">{d.summary}</span>
            <span className="tags">{d.tags?.slice(0, 4).map((t) => <span className="tag" key={t}>{t}</span>)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
