export type Doc = {
  id: string; title: string; summary: string; category: string;
  tags: string[]; source_type: string; created_at: string;
};

export type Detail = {
  document: Doc & { raw_text: string; entities: { name: string; type: string }[] };
  related: { id: string; title: string; category: string; similarity: number }[];
};

export function ago(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  return `${Math.floor(days / 30)} months ago`;
}

export const catVar = (c: string) =>
  `var(--c-${["idea", "study", "work", "personal", "research"].includes(c) ? c : "other"})`;
