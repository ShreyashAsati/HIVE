"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type GNode = { id: string; title: string; category: string; tags: string[] };
type GLink = { source: string; target: string; similarity: number; shared: string[] };
type P = { x: number; y: number; vx: number; vy: number; fixed?: boolean };

const W = 900, H = 560;
const COLORS: Record<string, string> = {
  idea: "#9db4ff", study: "#e8b86a", work: "#7fd4b0",
  personal: "#f09bb8", research: "#b79cf0", other: "#9a9fb3",
};
const colorOf = (c: string) => `var(--c-${COLORS[c] ? c : "other"})`;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const short = (s: string, n = 24) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

export default function Graph({ onOpen, refreshKey }: { onOpen: (id: string) => void; refreshKey: number }) {
  const [nodes, setNodes] = useState<GNode[]>([]);
  const [links, setLinks] = useState<GLink[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [minSim, setMinSim] = useState(0.7);
  const [useEntities, setUseEntities] = useState(true);
  const [hover, setHover] = useState<string | null>(null);
  const [, setTick] = useState(0);

  const pos = useRef<Map<string, P>>(new Map());
  const alpha = useRef(1);
  const raf = useRef<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; moved: number; sx: number; sy: number } | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch("/api/graph")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Could not load the graph");
        setNodes(d.nodes); setLinks(d.links); setErr(null);
      })
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [refreshKey]);

  const visible = useMemo(
    () => links.filter((l) => (useEntities && l.shared.length > 0) || l.similarity >= minSim),
    [links, minSim, useEntities]
  );

  // Refs so the animation loop always sees the latest data
  const visibleRef = useRef<GLink[]>([]); visibleRef.current = visible;
  const nodesRef = useRef<GNode[]>([]); nodesRef.current = nodes;

  function step() {
    const ns = nodesRef.current, m = pos.current, a = alpha.current;
    for (let i = 0; i < ns.length; i++) {
      const p = m.get(ns[i].id); if (!p) continue;
      for (let j = i + 1; j < ns.length; j++) {
        const q = m.get(ns[j].id); if (!q) continue;
        let dx = p.x - q.x, dy = p.y - q.y, d2 = dx * dx + dy * dy;
        if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1; }
        const d = Math.sqrt(d2), f = Math.min(3200 / d2, 8);
        const fx = (dx / d) * f, fy = (dy / d) * f;
        p.vx += fx; p.vy += fy; q.vx -= fx; q.vy -= fy;
      }
    }
    for (const l of visibleRef.current) {
      const p = m.get(l.source), q = m.get(l.target); if (!p || !q) continue;
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = (d - 120) * 0.02, fx = (dx / d) * f, fy = (dy / d) * f;
      p.vx += fx; p.vy += fy; q.vx -= fx; q.vy -= fy;
    }
    for (const n of ns) {
      const p = m.get(n.id); if (!p) continue;
      if (p.fixed) { p.vx = 0; p.vy = 0; continue; }
      p.vx += (W / 2 - p.x) * 0.004; p.vy += (H / 2 - p.y) * 0.004;
      p.vx *= 0.82; p.vy *= 0.82;
      p.x = clamp(p.x + p.vx * a, 30, W - 30);
      p.y = clamp(p.y + p.vy * a, 30, H - 30);
    }
  }

  function loop() {
    step();
    setTick((t) => t + 1);
    alpha.current *= 0.985;
    raf.current = alpha.current > 0.02 || drag.current ? requestAnimationFrame(loop) : null;
  }
  function reheat(a = 1) {
    alpha.current = Math.max(alpha.current, a);
    if (raf.current == null) raf.current = requestAnimationFrame(loop);
  }

  useEffect(() => {
    const m = pos.current, ids = new Set(nodes.map((n) => n.id));
    for (const k of [...m.keys()]) if (!ids.has(k)) m.delete(k);
    nodes.forEach((n, i) => {
      if (!m.has(n.id)) {
        const ang = (i / Math.max(nodes.length, 1)) * Math.PI * 2;
        m.set(n.id, { x: W / 2 + Math.cos(ang) * 200 + Math.random() * 10, y: H / 2 + Math.sin(ang) * 160 + Math.random() * 10, vx: 0, vy: 0 });
      }
    });
    reheat(1);
  }, [nodes]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { reheat(0.5); }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (raf.current != null) cancelAnimationFrame(raf.current); }, []);

  function toSvg(e: React.PointerEvent) {
    const svg = svgRef.current!, pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const m = svg.getScreenCTM();
    return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }
  function down(e: React.PointerEvent, id: string) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id, moved: 0, sx: e.clientX, sy: e.clientY };
    const p = pos.current.get(id); if (p) p.fixed = true;
    reheat(0.3);
  }
  function move(e: React.PointerEvent) {
    const d = drag.current; if (!d) return;
    const p = pos.current.get(d.id); if (!p) return;
    const pt = toSvg(e);
    p.x = clamp(pt.x, 30, W - 30); p.y = clamp(pt.y, 30, H - 30);
    d.moved = Math.hypot(e.clientX - d.sx, e.clientY - d.sy);
    reheat(0.3);
  }
  function up() {
    const d = drag.current; if (!d) return;
    const p = pos.current.get(d.id); if (p) p.fixed = false;
    drag.current = null;
    if (d.moved < 5) onOpen(d.id);
  }

  const degree = useMemo(() => {
    const d: Record<string, number> = {};
    visible.forEach((l) => { d[l.source] = (d[l.source] || 0) + 1; d[l.target] = (d[l.target] || 0) + 1; });
    return d;
  }, [visible]);

  const titleOf = (id: string) => nodes.find((n) => n.id === id)?.title ?? "Untitled";
  const hoverLinks = hover ? visible.filter((l) => l.source === hover || l.target === hover) : [];
  const neighbors = hover ? new Set(hoverLinks.flatMap((l) => [l.source, l.target])) : null;
  const cats = [...new Set(nodes.map((n) => n.category))];

  if (loading) return <section className="panel"><p className="empty">Building your graph...</p></section>;
  if (err) return <section className="panel"><div className="status err" role="alert">{err}</div></section>;
  if (nodes.length < 2) return <section className="panel"><p className="empty">Add at least two notes to see how they connect.</p></section>;

  return (
    <section className="panel">
      <div className="graph-controls">
        <label>
          Meaning match: {Math.round(minSim * 100)}% or higher
          <input type="range" min={0.5} max={0.9} step={0.01} value={minSim} onChange={(e) => setMinSim(parseFloat(e.target.value))} />
        </label>
        <label className="check">
          <input type="checkbox" checked={useEntities} onChange={(e) => setUseEntities(e.target.checked)} />
          Link notes that share a person, project or idea
        </label>
      </div>

      <svg ref={svgRef} className="graph-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Knowledge graph of your notes"
        onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {visible.map((l) => {
          const p = pos.current.get(l.source), q = pos.current.get(l.target);
          if (!p || !q) return null;
          const ent = l.shared.length > 0 && useEntities;
          const on = hover ? l.source === hover || l.target === hover : true;
          return (
            <line key={`${l.source}-${l.target}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y}
              style={{ stroke: ent ? "var(--cite)" : "var(--link)" }}
              strokeWidth={ent ? 2 : clamp(1 + (l.similarity - minSim) * 8, 1, 3)}
              strokeDasharray={ent ? undefined : "4 3"}
              opacity={on ? (hover ? 0.95 : 0.55) : 0.07} />
          );
        })}
        {nodes.map((n) => {
          const p = pos.current.get(n.id); if (!p) return null;
          const r = clamp(8 + (degree[n.id] || 0) * 1.5, 8, 18);
          const dim = neighbors && n.id !== hover && !neighbors.has(n.id);
          return (
            <g key={n.id} transform={`translate(${p.x},${p.y})`} style={{ cursor: "pointer", opacity: dim ? 0.25 : 1 }}
              tabIndex={0} role="button" aria-label={`Open ${n.title}`}
              onKeyDown={(e) => e.key === "Enter" && onOpen(n.id)}
              onPointerDown={(e) => down(e, n.id)}
              onPointerEnter={() => setHover(n.id)} onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(n.id)} onBlur={() => setHover(null)}>
              <circle r={r} style={{ fill: colorOf(n.category), stroke: "var(--bg)" }} strokeWidth={2} />
              <text y={r + 14} textAnchor="middle" fontSize={11.5} style={{ pointerEvents: "none", fill: "var(--text)" }}>{short(n.title)}</text>
            </g>
          );
        })}
      </svg>

      <div className="legend">
        {cats.map((c) => <span key={c}><i style={{ background: colorOf(c) }} />{c}</span>)}
        <span><i className="ln solid" />shared person, project or idea</span>
        <span><i className="ln dashed" />similar meaning</span>
      </div>

      <div className="graph-caption" aria-live="polite">
        {hover ? (
          <>
            <strong>{titleOf(hover)}</strong>
            {hoverLinks.length === 0 ? <span> has no connections at these settings. Lower the meaning match to see more.</span> : (
              <ul>
                {hoverLinks.map((l) => {
                  const other = l.source === hover ? l.target : l.source;
                  const why = [l.shared.length && useEntities ? `shares ${l.shared.join(", ")}` : "", l.similarity >= minSim ? `${Math.round(l.similarity * 100)}% similar` : ""].filter(Boolean).join(" · ");
                  return <li key={other}>{titleOf(other)}<span> ({why})</span></li>;
                })}
              </ul>
            )}
          </>
        ) : <span className="empty">Hover a note to see what it connects to. Click one to open it. Drag to rearrange.</span>}
      </div>
    </section>
  );
}
