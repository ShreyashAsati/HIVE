// Embeddings stay on Gemini's free tier even when answers switch to Claude
// (Anthropic has no embeddings endpoint). 768 dims keeps the DB small.
const MODEL = "models/gemini-embedding-001";
const BASE = "https://generativelanguage.googleapis.com/v1beta/";
const key = () => process.env.GEMINI_API_KEY;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Free tier returns 429 when you go too fast: wait and retry instead of failing
async function post(url: string, body: unknown, tries = 6): Promise<any> {
  for (let attempt = 0; attempt < tries; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) return res.json();
    if ((res.status === 429 || res.status === 503) && attempt < tries - 1) {
      await sleep(Math.min(5000 * 2 ** attempt, 60000));
      continue;
    }
    throw new Error("Embed error: " + (await res.text()));
  }
}

export async function embedDocs(texts: string[]): Promise<number[][]> {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 20) {
    const batch = texts.slice(i, i + 20);
    const data = await post(`${BASE}${MODEL}:batchEmbedContents?key=${key()}`, {
      requests: batch.map((t) => ({
        model: MODEL,
        content: { parts: [{ text: t }] },
        taskType: "RETRIEVAL_DOCUMENT",
        outputDimensionality: 768,
      })),
    });
    out.push(...data.embeddings.map((e: any) => e.values));
  }
  return out;
}

export async function embedQuery(text: string): Promise<number[]> {
  const data = await post(`${BASE}${MODEL}:embedContent?key=${key()}`, {
    model: MODEL,
    content: { parts: [{ text }] },
    taskType: "RETRIEVAL_QUERY",
    outputDimensionality: 768,
  });
  return data.embedding.values;
}
