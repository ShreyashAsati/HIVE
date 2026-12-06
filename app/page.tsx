"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Ask from "./Ask";
import Vault from "./Vault";
import Graph from "./Graph";
import BriefView from "./Brief";
import AddNote from "./AddNote";
import NoteDrawer from "./NoteDrawer";
import { Wordmark } from "./Logo";
import { Icon, type IconName } from "./Icons";
import type { Doc } from "./types";

type View = "ask" | "vault" | "graph" | "brief";
const NAV: { id: View; label: string; icon: IconName }[] = [
  { id: "ask", label: "Ask", icon: "ask" },
  { id: "vault", label: "Vault", icon: "vault" },
  { id: "graph", label: "Graph", icon: "graph" },
  { id: "brief", label: "Brief", icon: "brief" },
];

export default function Home() {
  const [auth, setAuth] = useState<"checking" | "in" | "out">("checking");
  const [needsPw, setNeedsPw] = useState(false);
  const [pw, setPw] = useState("");
  const [pwErr, setPwErr] = useState<string | null>(null);

  const [docs, setDocs] = useState<Doc[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [view, setView] = useState<View>("ask");
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<{ q: string; n: number } | null>(null);
  const [toast, setToast] = useState<{ text: string; kind: "ok" | "err" } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  const loadDocs = useCallback(async () => {
    try {
      const r = await fetch("/api/documents");
      const d = await r.json();
      if (d.documents) setDocs(d.documents);
    } catch { /* keep what we have */ } finally { setDocsLoading(false); }
  }, []);

  function notify(text: string, kind: "ok" | "err" = "ok") {
    setToast({ text, kind });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
    fetch("/api/me").then((r) => r.json()).then((d) => {
      setNeedsPw(d.required);
      setAuth(d.authed ? "in" : "out");
      if (d.authed) loadDocs();
    }).catch(() => { setAuth("in"); loadDocs(); });
  }, [loadDocs]);

  // Keyboard shortcuts: "/" jumps to Ask, "n" adds a note (ignored while typing)
  useEffect(() => {
    if (auth !== "in") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.isContentEditable) return;
      if (e.key === "/") { e.preventDefault(); setView("ask"); setTimeout(() => document.getElementById("ask-input")?.focus(), 0); }
      else if (e.key === "n") { e.preventDefault(); setAdding(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [auth]);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("mv-theme", next); } catch { /* ignore */ }
  }

  async function login() {
    setPwErr(null);
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
    if (r.ok) { setAuth("in"); setPw(""); loadDocs(); }
    else setPwErr("That password is not right. Check it and try again.");
  }

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    setDocs([]); setOpenId(null); setAuth("out");
  }

  function askAbout(q: string) {
    setOpenId(null); setView("ask"); setIncoming({ q, n: Date.now() });
  }

  if (auth === "checking") return <main className="login-wrap"><p className="empty">Loading...</p></main>;

  if (auth === "out") return (
    <main className="login-wrap">
      <div className="login-card">
        <Wordmark size={34} />
        <h1>Welcome back</h1>
        <p className="hint">This vault is private. Enter the password to continue.</p>
        <form onSubmit={(e) => { e.preventDefault(); login(); }}>
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Password" autoFocus aria-label="Password" />
          <button className="btn" type="submit" disabled={!pw} style={{ width: "100%", marginTop: 12 }}>Open vault</button>
        </form>
        {pwErr && <div className="status err" role="alert">{pwErr}</div>}
      </div>
    </main>
  );

  return (
    <div className="app">
      <aside className="side">
        <div className="side-top"><Wordmark /></div>
        <button className="btn add" onClick={() => setAdding(true)} aria-label="Add note"><Icon name="plus" size={17} /><span className="lbl">Add note</span></button>

        <nav className="side-nav" aria-label="Views">
          {NAV.map((n) => (
            <button key={n.id} className={`nav-item ${view === n.id ? "on" : ""}`} onClick={() => setView(n.id)} aria-current={view === n.id ? "page" : undefined}>
              <Icon name={n.icon} /><span>{n.label}</span>
            </button>
          ))}
        </nav>

        <div className="side-foot">
          <div className="count">{docs.length} note{docs.length === 1 ? "" : "s"} saved</div>
          <button className="foot-btn" onClick={toggleTheme} aria-label="Switch theme"><Icon name={theme === "dark" ? "sun" : "moon"} /><span className="lbl">{theme === "dark" ? "Light mode" : "Dark mode"}</span></button>
          <a className="foot-btn" href="/api/export" aria-label="Export all notes"><Icon name="download" /><span className="lbl">Export notes</span></a>
          {needsPw && <button className="foot-btn" onClick={logout} aria-label="Sign out"><Icon name="logout" /><span className="lbl">Sign out</span></button>}
        </div>
      </aside>

      <main className="main">
        <div hidden={view !== "ask"}>
          <Ask docs={docs} incoming={incoming} onAdd={() => setAdding(true)} onOpen={setOpenId} />
        </div>
        {view === "vault" && <Vault docs={docs} loading={docsLoading} onOpen={setOpenId} onAdd={() => setAdding(true)} />}
        {view === "graph" && <Graph onOpen={setOpenId} refreshKey={docs.length} />}
        {view === "brief" && <BriefView onOpen={setOpenId} />}
      </main>

      {adding && (
        <AddNote
          onClose={() => setAdding(false)}
          onSaved={async (r) => { await loadDocs(); notify(`Saved "${r.title}" under ${r.category}`); }}
        />
      )}
      {openId && (
        <NoteDrawer id={openId} onClose={() => setOpenId(null)} onOpen={setOpenId} onAsk={askAbout}
          onDeleted={() => { setOpenId(null); loadDocs(); notify("Note deleted"); }} />
      )}
      {toast && <div className={`toast ${toast.kind}`} role="status">{toast.text}</div>}
    </div>
  );
}
