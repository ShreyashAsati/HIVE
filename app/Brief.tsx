"use client";

import { useState } from "react";

type Brief = {
  headline: string;
  learned: { note_id: string; title: string; takeaway: string }[];
  unfinished: { note_id: string; title: string; open: string }[];
  connections: { recent_id: string; recent_title: string; older_id: string; older_title: string; insight: string }[];
  next_step: string;
};
type Result = { empty?: boolean; days: number; count?: number; brief?: Brief };

// Kept outside the component so switching tabs does not trigger a new AI call
const cache: Record<number, Result> = {};

export default function BriefView({ onOpen }: { onOpen: (id: string) => void }) {
  const [days, setDays] = useState(7);
  const [res, setRes] = useState<Result | null>(cache[7] ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function generate() {
    setBusy(true); setErr(null);
    try {
      const r = await fetch("/api/brief", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ days }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Request failed");
      cache[days] = d; setRes(d);
    } catch (e: any) {
      setErr(`Could not write the brief: ${e.message}`);
    } finally { setBusy(false); }
  }

  const Note = ({ id, title }: { id: string; title: string }) => (
    <button className="doc-title-btn" onClick={() => onOpen(id)}>{title}</button>
  );

  const b = res?.brief;
  return (
    <section className="panel brief">
      <div className="brief-bar">
        <h2 style={{ margin: 0 }}>Your brief</h2>
        <div className="row" style={{ marginTop: 0 }}>
          <select aria-label="Time range" value={days} onChange={(e) => { const d = Number(e.target.value); setDays(d); setRes(cache[d] ?? null); setErr(null); }}>
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
          </select>
          <button className="btn" onClick={generate} disabled={busy}>{busy ? "Writing..." : res ? "Refresh brief" : "Write my brief"}</button>
        </div>
      </div>

      {err && <div className="status err" role="alert">{err}</div>}
      {!res && !err && <p className="empty" style={{ marginTop: 16 }}>Get a summary of what you saved recently, what is still open, and how it connects to older notes.</p>}
      {res?.empty && <p className="empty" style={{ marginTop: 16 }}>No notes saved in the last {res.days} days. Try a longer range.</p>}

      {b && (
        <div style={{ marginTop: 18 }}>
          <p className="brief-head">{b.headline}</p>
          <p className="hint">Based on {res?.count} note{res?.count === 1 ? "" : "s"} from the last {res?.days} days.</p>

          {b.learned.length > 0 && (
            <div className="brief-sec">
              <h4>What you picked up</h4>
              <ul className="brief-list">{b.learned.map((x, i) => <li key={i}><Note id={x.note_id} title={x.title} /><p>{x.takeaway}</p></li>)}</ul>
            </div>
          )}
          {b.unfinished.length > 0 && (
            <div className="brief-sec">
              <h4>Still open</h4>
              <ul className="brief-list">{b.unfinished.map((x, i) => <li key={i}><Note id={x.note_id} title={x.title} /><p>{x.open}</p></li>)}</ul>
            </div>
          )}
          {b.connections.length > 0 && (
            <div className="brief-sec">
              <h4>New notes meeting old ones</h4>
              <ul className="brief-list">
                {b.connections.map((x, i) => (
                  <li key={i}><Note id={x.recent_id} title={x.recent_title} /> and <Note id={x.older_id} title={x.older_title} /><p>{x.insight}</p></li>
                ))}
              </ul>
            </div>
          )}
          {b.next_step && (
            <div className="brief-sec">
              <h4>Suggested next step</h4>
              <p className="sum">{b.next_step}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
