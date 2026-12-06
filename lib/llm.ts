// One function for all text generation. Switch provider with LLM_PROVIDER.
type Opts = { system?: string; json?: boolean };

export async function generate(prompt: string, opts: Opts = {}): Promise<string> {
  return process.env.LLM_PROVIDER === "claude"
    ? claude(prompt, opts)
    : gemini(prompt, opts);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Free tiers answer 429 (too fast) or 503 (busy) now and then: wait and retry
async function fetchRetry(url: string, init: RequestInit, label: string, tries = 5): Promise<any> {
  for (let attempt = 0; attempt < tries; attempt++) {
    const res = await fetch(url, init);
    if (res.ok) return res.json();
    if ([429, 500, 503].includes(res.status) && attempt < tries - 1) {
      await sleep(4000 * 2 ** attempt);
      continue;
    }
    throw new Error(`${label} error: ${await res.text()}`);
  }
}

async function gemini(prompt: string, { system, json }: Opts) {
  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/" + (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite") + ":generateContent?key=" +
    process.env.GEMINI_API_KEY;
  const data = await fetchRetry(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      ...(system && { systemInstruction: { parts: [{ text: system }] } }),
      generationConfig: json ? { responseMimeType: "application/json" } : {},
    }),
  }, "Gemini");
  return data.candidates?.[0]?.content?.parts?.filter((p: any) => p.text && !p.thought).map((p: any) => p.text).join("") ?? "";
}

async function claude(prompt: string, { system, json }: Opts) {
  const data = await fetchRetry("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY!,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-haiku-5-5",
      max_tokens: 1500,
      system: (system ?? "") + (json ? "\nRespond with valid JSON only, no markdown fences." : ""),
      messages: [{ role: "user", content: prompt }],
    }),
  }, "Claude");
  return data.content?.map((b: any) => (b.type === "text" ? b.text : "")).join("") ?? "";
}

// Safely parse JSON that a model returned (strips ```json fences if present)
export function parseJSON<T>(text: string): T {
  return JSON.parse(text.replace(/```json|```/g, "").trim());
}
