"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icons";
import { ago, catVar, type Detail } from "./types";

export default function NoteDrawer({ id, onClose, onOpen, onDeleted, onAsk }: {
  id: string; onClose: () => void; onOpen: (id: string) => void; onDeleted: () => void; onAsk: (q: string) => void;
}) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setDetail(null); setErr(null);
    fetch(`/api/documents/${id}`)
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); setDetail(d); })
      .catch((e) => setErr(e.message));
  }, [id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function remove() {
    if (!detail || !confirm(`Delete "${detail.document.title}" and its search data?`)) return;
    await fetch(`/api/documents?id=${detail.document.id}`, { method: "DELETE" });
    onDeleted();
  }

  const d = detail?.document;
  return (
    <div className="scrim" onClick={onClose}>
      <aside className="drawer" role="dialog" aria-label="Note details" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-bar">
          <button className="btn ghost sm" onClick={onClose}><Icon name="close" size={15} />Close</button>
          {d && <button className="link danger" onClick={remove}>Delete note</button>}
        </div>
        {err && <div className="status err" role="alert">Could not open this note: {err}</div>}
        {!d && !err && <div className="sk-block"><div className="sk" style={{ width: "70%", height: 28 }} /><div className="sk" /><div className="sk" style={{ width: "85%" }} /></div>}
        {d && detail && (
          <div className="drawer-body">
            <h3>{d.title}</h3>
            <div className="meta">Saved {ago(d.created_at)} from a {d.source_type}</div>
            <div className="tags">
              <span className="tag cat"><i className="dot" style={{ background: catVar(d.category) }} />{d.category}</span>
              {d.tags?.map((t) => <span className="tag" key={t}>{t}</span>)}
            </div>
            <button className="btn ghost sm" style={{ marginTop: 14 }} onClick={() => onAsk(`What do my notes say about ${d.title}?`)}>
              <Icon name="ask" size={15} />Ask about this note
            </button>

            <h4>Summary</h4>
            <p className="sum">{d.summary}</p>

            {d.entities?.length > 0 && (<>
              <h4>People, projects and ideas in this note</h4>
              <div className="tags">{d.entities.map((en, i) => <span className="tag" key={i} title={en.type}>{en.name}</span>)}</div>
            </>)}

            <h4>Related notes</h4>
            {detail.related.length === 0 ? (
              <p className="empty">Nothing similar yet. Add more notes and links will appear here.</p>
            ) : (
              <ul className="related">
                {detail.related.map((r) => (
                  <li key={r.id}><button onClick={() => onOpen(r.id)}>{r.title}<span>{Math.round(r.similarity * 100)}% similar</span></button></li>
                ))}
              </ul>
            )}

            <h4>Full text</h4>
            <div className="fulltext">
              {d.raw_text.slice(0, 20000)}
              {d.raw_text.length > 20000 && "\n\n[Showing the first 20,000 characters. The whole file is still searchable.]"}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
