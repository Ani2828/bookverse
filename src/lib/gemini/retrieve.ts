import type { ContextChunk } from "./prompts";

const STOP = new Set("a an the and or of to in on for with is are was were be by as at it this that from which what how why when who".split(" "));
const tokens = (s: string) => s.toLowerCase().match(/[a-z0-9]{2,}/g)?.filter((w) => !STOP.has(w)) ?? [];

/**
 * Lightweight keyword retrieval (TF-IDF style) to pick the most relevant chunks for a
 * whole-book question without any extra service. Pass your extracted page/chunk text.
 */
export function pickRelevantChunks(all: ContextChunk[], query: string, k = 6): ContextChunk[] {
  const q = new Set(tokens(query));
  if (q.size === 0 || all.length === 0) return all.slice(0, k);
  const docs = all.map((c) => tokens(c.text));
  const df = new Map<string, number>();
  for (const d of docs) for (const t of new Set(d)) if (q.has(t)) df.set(t, (df.get(t) ?? 0) + 1);
  const scored = all.map((c, i) => {
    const tf = new Map<string, number>();
    for (const t of docs[i]) if (q.has(t)) tf.set(t, (tf.get(t) ?? 0) + 1);
    let score = 0;
    for (const [t, n] of tf) score += (1 + Math.log(n)) * Math.log(1 + all.length / (df.get(t) ?? 1));
    return { c, score: score / Math.sqrt(docs[i].length + 20) };
  });
  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((s) => s.c)
    .sort((a, b) => a.page - b.page);
}
