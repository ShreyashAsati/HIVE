"use client";

import { useEffect, useRef, useState } from "react";
import Graph from "./Graph";
import BriefView from "./Brief";

type Doc = { id: string; title: string; summary: string; category: string; tags: string[]; source_type: string };
type Detail = {
  document: Doc & { raw_text: string; entities: { name: string; type: string }[]; created_at: string };
  related: { id: string; title: string; category: string; similarity: number }[];
};
type Source = { ref: number; doc_id: string; title: string; snippet: string; similarity: number };

export default function Home() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [over, setOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [askErr, setAskErr] = useState<string | null>(null);
  const [steps, setSteps] = useState<{ label: string; detail: string }[]>([]);
  const [mode, setMode] = useState<string | null>(null);

  const [view, setView] = useState<"vault" | "graph" | "brief">("vault");
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [detailErr, setDetailErr] = useState<string | null>(null);

  useEffect(() => {
    if (!openId) { setDetail(null); setDetailErr(null); return; }
    setDetail(null); setDetailErr(null);
    fetch(`/api/documents/${openId}`)
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); setDetail(d); })
      .catch((e) => setDetailErr(e.message));
  }, [openId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenId(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function loadDocs() {
    const res = await fetch("/api/documents");
    const data = await res.json();
    if (data.documents) setDocs(data.documents);
  }
  const [auth, setAuth] = useState<"checking" | "in" | "out">("checking");
  const [needsPw, setNeedsPw] = useState(false);
  const [pw, setPw] = useState("");
  const [pwErr, setPwErr] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/me").then((r) => r.json()).then((d) => {
      setNeedsPw(d.required);
      setAuth(d.authed ? "in" : "out");
      if (d.authed) loadDocs();
    }).catch(() => setAuth("in"));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function login() {
    setPwErr(null);
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
    if (r.ok) { setAuth("in"); setPw(""); loadDocs(); }
    else setPwErr("That password is not right. Check it and try again.");
  }
  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    setDocs([]); setAnswer(null); setSources([]); setSteps([]); setAuth("out");
  }

  async function send(init: RequestInit, label: string) {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch("/api/ingest", init);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setMsg({ kind: "ok", text: `Saved "${data.title}" (${data.chunks} chunk${data.chunks === 1 ? "" : "s"}, filed under ${data.category}).` });
      await loadDocs();
      return true;
    } catch (e: any) {
      setMsg({ kind: "err", text: `Could not save ${label}: ${e.message}` });
      return false;
    } finally { setBusy(false); }
  }

  async function addNote() {
    if (!text.trim()) return;
    const ok = await send({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }, "the note");
    if (ok) setText("");
  }

  async function addFile(file: File) {
    const form = new FormData();
    form.append("file", file);
    await send({ method: "POST", body: form }, file.name);
  }

  async function removeDoc(id: string, title: string) {
    if (!confirm(`Delete "${title}" and its search data?`)) return;
    await fetch(`/api/documents?id=${id}`, { method: "DELETE" });
    if (openId === id) setOpenId(null);
    loadDocs();
  }

  async function ask(q?: string) {
    const asked = (q ?? question).trim();
    if (!asked) return;
    setQuestion(asked);
    setAsking(true); setAskErr(null); setAnswer(null); setSources([]); setActive(null); setSteps([]); setMode(null);
    try {
      const res = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: asked }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      setAnswer(data.answer); setSources(data.sources); setSteps(data.steps ?? []); setMode(data.mode ?? null);
    } catch (e: any) {
      setAskErr(`Could not get an answer: ${e.message}`);
    } finally { setAsking(false); }
  }

  function pick(n: number) {
    setActive(n);
    document.getElementById(`src-${n}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // Turn "[1]" or "[1, 2]" in the answer into clickable chips
  function renderAnswer(a: string) {
    return a.split(/(\[\d+(?:\s*,\s*\d+)*\])/g).map((part, i) => {
      const m = part.match(/^\[(\d+(?:\s*,\s*\d+)*)\]$/);
      if (!m) return <span key={i}>{part}</span>;
      return m[1].split(",").map((n) => {
        const num = parseInt(n.trim(), 10);
        return (
          <button key={`${i}-${num}`} className={`chip ${active === num ? "on" : ""}`} onClick={() => pick(num)} aria-label={`Show source ${num}`}>
            {num}
          </button>
        );
      });
    });
  }

  if (auth === "checking") return <main className="shell"><p className="empty">Loading...</p></main>;
  if (auth === "out") return (
    <main className="shell login">
      <h1 className="brand">MindVault</h1>
      <p className="hint" style={{ marginTop: 8 }}>This vault is private. Enter the password to continue.</p>
      <form onSubmit={(e) => { e.preventDefault(); login(); }}>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Password" autoFocus aria-label="Password" />
        <div className="row"><button className="btn" type="submit" disabled={!pw}>Open vault</button></div>
      </form>
      {pwErr && <div className="status err" role="alert">{pwErr}</div>}
    </main>
  );

  return (
    <main className="shell">
      <header className="top">
        <h1 className="brand">MindVault</h1>
        <p className="tagline">Answers from your own notes, with the sources shown.</p>
        <nav className="tabs" aria-label="Views">
          <button className={`tab ${view === "vault" ? "on" : ""}`} onClick={() => setView("vault")}>Vault</button>
          <button className={`tab ${view === "graph" ? "on" : ""}`} onClick={() => setView("graph")}>Graph</button>
          <button className={`tab ${view === "brief" ? "on" : ""}`} onClick={() => setView("brief")}>Brief</button>
        </nav>
        {needsPw && <button className="link" onClick={logout}>Sign out</button>}
      </header>

      {view === "graph" ? <Graph onOpen={setOpenId} refreshKey={docs.length} /> : view === "brief" ? <BriefView onOpen={setOpenId} /> : (
      <div className="grid">
        <section>
          <div className="panel">
            <h2>Add to your vault</h2>
            <p className="hint">Paste a thought, a lecture note, or an idea. It is summarised, tagged, and made searchable.</p>
            <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Startup idea: a study-group matching app for college students..." />
            <div className="row">
              <button className="btn" onClick={addNote} disabled={busy || !text.trim()}>{busy ? "Saving..." : "Save note"}</button>
            </div>
            <div
              className={`drop ${over ? "over" : ""}`}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) addFile(f); }}
            >
              Drop a PDF, .txt or .md file here, or click to choose one
            </div>
            <input ref={fileRef} type="file" accept=".pdf,.txt,.md" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) addFile(f); e.target.value = ""; }} />
            {msg && <div className={`status ${msg.kind}`} role="status">{msg.text}</div>}
          </div>

          <div className="panel">
            <h2>Your vault ({docs.length})</h2>
            {docs.length === 0 ? (
              <p className="empty">Nothing here yet. Save your first note above.</p>
            ) : (
              <ul className="docs">
                {docs.map((d) => (
                  <li className="doc" key={d.id}>
                    <div className="doc-head">
                      <button className="doc-title-btn" onClick={() => setOpenId(d.id)}>{d.title}</button>
                      <button className="link" onClick={() => removeDoc(d.id, d.title)}>Delete</button>
                    </div>
                    <p className="doc-sum">{d.summary}</p>
                    <div className="tags">
                      <span className="tag cat">{d.category}</span>
                      {d.tags?.map((t) => <span className="tag" key={t}>{t}</span>)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="panel">
          <h2>Ask your vault</h2>
          <div className="askbox">
            <input type="text" value={question} onChange={(e) => setQuestion(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !asking && ask()} placeholder="What was that startup idea involving college students?" />
            <button className="btn" onClick={() => ask()} disabled={asking || !question.trim()}>{asking ? "Thinking..." : "Ask"}</button>
          </div>
          {!answer && !asking && docs.length > 0 && (
            <div className="suggest">
              {docs.slice(0, 3).map((d) => (
                <button key={d.id} onClick={() => ask(`What do my notes say about ${d.title}?`)}>{d.title}</button>
              ))}
            </div>
          )}
          {askErr && <div className="status err" role="alert">{askErr}</div>}
          {!answer && !askErr && !asking && <p className="empty" style={{ marginTop: 16 }}>Ask in plain language. Answers use only what you have saved, and each claim links to its source.</p>}
          {answer && <div className="answer">{renderAnswer(answer)}</div>}
          {mode === "simple" && <div className="status" style={{ color: "var(--muted)" }}>The smart lookup failed, so this answer used basic search instead.</div>}
          {steps.length > 0 && (
            <details className="trace">
              <summary>How it found this ({steps.length} step{steps.length === 1 ? "" : "s"})</summary>
              <ol>
                {steps.map((st, i) => <li key={i}>{st.label}<span>{st.detail}</span></li>)}
              </ol>
            </details>
          )}
          {sources.length > 0 && (
            <div className="sources">
              {sources.map((s) => (
                <div id={`src-${s.ref}`} key={s.ref} className={`src ${active === s.ref ? "on" : ""}`}>
                  <div className="src-top">{s.ref}. {s.title}<span>{Math.round(s.similarity * 100)}% match</span></div>
                  <p>{s.snippet}...</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
      )}
      {openId && (
        <div className="scrim" onClick={() => setOpenId(null)}>
          <aside className="drawer" role="dialog" aria-label="Note details" onClick={(e) => e.stopPropagation()}>
            <div className="row" style={{ marginTop: 0, justifyContent: "space-between" }}>
              <button className="btn ghost" onClick={() => setOpenId(null)}>Close</button>
              {detail && <button className="link" onClick={() => removeDoc(detail.document.id, detail.document.title)}>Delete note</button>}
            </div>
            {detailErr && <div className="status err" role="alert">Could not open this note: {detailErr}</div>}
            {!detail && !detailErr && <p className="empty" style={{ marginTop: 20 }}>Opening...</p>}
            {detail && (
              <div style={{ marginTop: 18 }}>
                <h3>{detail.document.title}</h3>
                <div className="meta">
                  Saved {new Date(detail.document.created_at).toLocaleDateString()} from a {detail.document.source_type}
                </div>
                <div className="tags">
                  <span className="tag cat">{detail.document.category}</span>
                  {detail.document.tags?.map((t) => <span className="tag" key={t}>{t}</span>)}
                </div>
                <h4>Summary</h4>
                <p className="sum">{detail.document.summary}</p>
                {detail.document.entities?.length > 0 && (
                  <>
                    <h4>People, projects and ideas in this note</h4>
                    <div className="tags">
                      {detail.document.entities.map((en, i) => <span className="tag" key={i} title={en.type}>{en.name}</span>)}
                    </div>
                  </>
                )}
                <h4>Related notes</h4>
                {detail.related.length === 0 ? (
                  <p className="empty">Nothing similar yet. Add more notes and links will appear here.</p>
                ) : (
                  <ul className="related">
                    {detail.related.map((r) => (
                      <li key={r.id}>
                        <button onClick={() => setOpenId(r.id)}>{r.title}<span>{Math.round(r.similarity * 100)}% similar</span></button>
                      </li>
                    ))}
                  </ul>
                )}
                <h4>Full text</h4>
                <div className="fulltext">
                  {detail.document.raw_text.slice(0, 20000)}
                  {detail.document.raw_text.length > 20000 && "\n\n[Showing the first 20,000 characters. The whole file is still searchable.]"}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
