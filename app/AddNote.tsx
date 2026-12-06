"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icons";

export default function AddNote({ onClose, onSaved }: {
  onClose: () => void;
  onSaved: (r: { title: string; category: string }) => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  async function send(init: RequestInit, label: string) {
    setBusy(true); setErr(null);
    try {
      const res = await fetch("/api/ingest", init);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      onSaved({ title: data.title, category: data.category });
      onClose();
    } catch (e: any) {
      setErr(`Could not save ${label}: ${e.message}`);
      setBusy(false);
    }
  }

  const saveText = () => text.trim() && send({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }, "the note");
  const saveFile = (f: File) => { const form = new FormData(); form.append("file", f); send({ method: "POST", body: form }, f.name); };

  return (
    <div className="scrim center" onClick={() => !busy && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Add a note" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Add to your vault</h2>
          <button className="icon-btn" onClick={onClose} disabled={busy} aria-label="Close"><Icon name="close" /></button>
        </div>
        <p className="hint">Paste a thought, lecture note or idea. It gets a title, summary and tags, and becomes searchable.</p>
        <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} disabled={busy}
          placeholder="e.g. Startup idea: a study-group matching app for college students..." />
        <div className="row">
          <button className="btn" onClick={saveText} disabled={busy || !text.trim()}>{busy ? "Saving..." : "Save note"}</button>
          {busy && <span className="hint" style={{ margin: 0 }}>Reading, summarising and indexing. This takes 5 to 15 seconds.</span>}
        </div>
        <div className="or"><span>or</span></div>
        <div className={`drop ${over ? "over" : ""}`} role="button" tabIndex={0}
          onClick={() => !busy && fileRef.current?.click()}
          onKeyDown={(e) => e.key === "Enter" && !busy && fileRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f && !busy) saveFile(f); }}>
          <Icon name="upload" size={20} />
          <span>Drop a PDF, .txt or .md file, or click to choose one</span>
        </div>
        <input ref={fileRef} type="file" accept=".pdf,.txt,.md" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) saveFile(f); e.target.value = ""; }} />
        {err && <div className="status err" role="alert">{err}</div>}
      </div>
    </div>
  );
}
