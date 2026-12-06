// The mark is an "M" drawn as a small graph: connected notes, with one highlighted idea in the middle.
export function LogoMark({ size = 28 }: { size?: number }) {
  const pts: [number, number][] = [[6, 22], [11, 10], [21, 10], [26, 22]];
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <polyline points="6,22 11,10 16,18 21,10 26,22" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--accent)" }} />
      {pts.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={2.5} style={{ fill: "var(--accent)" }} />)}
      <circle cx={16} cy={18} r={2.8} style={{ fill: "var(--cite)" }} />
    </svg>
  );
}

export function Wordmark({ size = 28 }: { size?: number }) {
  return (
    <span className="wordmark">
      <LogoMark size={size} />
      <span>MindVault</span>
    </span>
  );
}
