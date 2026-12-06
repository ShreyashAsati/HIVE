"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icons";
import type { Doc } from "./types";

type Source = { ref: number; doc_id: string; title: string; snippet: string; similarity: number };
type Step = { label: string; detail: string };
const RECENT_KEY = "mv-recent";

export default function Ask({ docs, incoming, onAdd, onOpen }: {
  docs: Doc[]; incoming: { q: string; n: number } | null; onAdd: () => void; onOpen: (id: string) => void;
}) {
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [steps, setSteps] = useState<Step[]>([]);
  const [mode, setMode] = useState<string | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    try { setRecent(JSON.parse(localStorage.getItem(RECENT_KEY) || "[]")); } catch { /* storage unavailable */ }
  }, []);

  function remember(q: string) {
    const next = [q, ...recent.filter((x) => x !== q)].slice(0, 5);
    setRecent(next);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  }

  async function ask(q?: string) {
    const text = (q ?? question).trim();
    if (!text || asking) return;
    setQuestion(text); setAsked(text);
    setAsking(true); setErr(null); setAnswer(null); setSources([]); setSteps([]); setMode(null); setActive(null);
    try {
      const res = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: text }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      setAnswer(data.answer); setSources(data.sources ?? []); setSteps(data.steps ?? []); setMode(data.mode ?? null);
      remember(text);
    } catch (e: any) {
      setErr(`Could not get an answer: ${e.message}`);
    } finally { setAsking(false); }
  }

  // A question sent from elsewhere in the app (for example "Ask about this note")
  useEffect(() => { if (incoming) ask(incoming.q); }, [incoming?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  function pick(n: number) {
    setActive(n);
    document.getElementById(`src-${n}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function copy() {
    if (!answer) return;
    try {
      await navigator.clipboard.writeText(answer.replace(/\s*\[\d+(?:\s*,\s*\d+)*\]/g, "").trim());
      setCopied(true); setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard blocked */ }
  }

  function renderAnswer(a: string) {
    return a.split(/(\[\d+(?:\s*,\s*\d+)*\])/g).map((part, i) => {
      const m = part.match(/^\[(\d+(?:\s*,\s*\d+)*)\]$/);
      if (!m) return <span key={i}>{part}</span>;
      return m[1].split(",").map((n) => {
        const num = parseInt(n.trim(), 10);
        return <button key={`${i}-${num}`} className={`chip ${active === num ? "on" : ""}`} onClick={() => pick(num)} aria-label={`Show source ${num}`}>{num}</button>;
      });
    });
  }

  const hasResult = asking || !!answer || !!err;
  const suggestions = docs.length
    ? ["What did I save recently?", "What ideas are still unfinished?", ...docs.slice(0, 2).map((d) => `What do my notes say about ${d.title}?`)]
    : [];

  return (
    <div className="ask">
      {!hasResult && (
        <div className="ask-hero">
          <h1>What do you want to remember?</h1>
          <p>Ask in plain language. Answers come only from your own notes, with the sources shown.</p>
        </div>
      )}

      <div className="askbar">
        <Icon name="search" />
        <input id="ask-input" type="text" value={question} onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && ask()}
          placeholder="What was that startup idea involving college students?" aria-label="Ask your vault" />
        <button className="btn" onClick={() => ask()} disabled={asking || !question.trim()}>
          {asking ? "Thinking..." : <>Ask<Icon name="arrow" size={16} /></>}
        </button>
      </div>
      {!hasResult && <p className="keys">Press <kbd>/</kbd> anywhere to ask, <kbd>n</kbd> to add a note</p>}

      {!hasResult && docs.length === 0 && (
        <div className="panel welcome">
          <h2>Your vault is empty</h2>
          <p className="hint">Add a few notes or a PDF and you can start asking questions about them.</p>
          <button className="btn" onClick={onAdd}><Icon name="plus" size={16} />Add your first note</button>
        </div>
      )}

      {!hasResult && suggestions.length > 0 && (
        <div className="suggest" aria-label="Suggested questions">
          {suggestions.map((s) => <button key={s} onClick={() => ask(s)}>{s}</button>)}
        </div>
      )}
      {!hasResult && recent.length > 0 && (
        <div className="recent">
          <span>Recent</span>
          {recent.map((r) => <button key={r} onClick={() => ask(r)}>{r}</button>)}
        </div>
      )}

      {asking && (
        <div className="panel" aria-live="polite">
          <p className="hint">Searching your notes...</p>
          <div className="sk-block"><div className="sk" style={{ width: "92%" }} /><div className="sk" style={{ width: "78%" }} /><div className="sk" style={{ width: "86%" }} /></div>
        </div>
      )}
      {err && <div className="status err" role="alert">{err}</div>}

      {answer && (
        <article className="answer-card">
          <div className="answer-head">
            <span className="q">{asked}</span>
            <button className="btn ghost sm" onClick={copy}><Icon name="copy" size={15} />{copied ? "Copied" : "Copy"}</button>
          </div>
          <div className="answer">{renderAnswer(answer)}</div>
          {mode === "simple" && <p className="hint" style={{ marginTop: 12 }}>The smart lookup failed, so this answer used basic search instead.</p>}
          {steps.length > 0 && (
            <details className="trace">
              <summary>How it found this ({steps.length} step{steps.length === 1 ? "" : "s"})</summary>
              <ol>{steps.map((st, i) => <li key={i}>{st.label}<span>{st.detail}</span></li>)}</ol>
            </details>
          )}
        </article>
      )}

      {sources.length > 0 && (
        <div className="sources-wrap">
          <h4>Sources</h4>
          <div className="sources">
            {sources.map((s) => (
              <div id={`src-${s.ref}`} key={s.ref} className={`src ${active === s.ref ? "on" : ""}`}>
                <div className="src-top">
                  <button className="doc-title-btn" onClick={() => onOpen(s.doc_id)}>{s.ref}. {s.title}</button>
                  <span>{Math.round(s.similarity * 100)}% match</span>
                </div>
                <p>{s.snippet}...</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
