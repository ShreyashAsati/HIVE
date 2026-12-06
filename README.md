<p align="center"><img src="public/logo.svg" width="72" alt="MindVault logo"></p>

# MindVault

A second brain that answers from your own notes. Save notes and PDFs, ask questions in plain language, see how your ideas connect, and get a brief of what you learned recently.

Built with Next.js, Supabase (Postgres + pgvector), and an AI model that runs on Gemini's free tier or Claude.

## What it does

- **Save anything.** Paste a note or drop a PDF, .txt or .md file. The AI writes a title, summary, category, tags, and finds the people, projects and ideas inside it.
- **Ask your vault.** An agent searches by meaning, opens notes, finds related ones and lists by date, then answers with numbered citations. A "How it found this" panel shows each step it took.
- **Graph.** Notes become a map. Solid lines link notes that share a person, project or idea. Dashed lines link notes with similar meaning. A slider tunes how strict the "similar" cutoff is.
- **Brief.** A summary of the last 7, 14 or 30 days: what you picked up, what is still open, and how new notes connect to old ones.

- **Built for daily use.** Light and dark themes, keyboard shortcuts (`/` to ask, `n` to add a note), recent questions, copy-answer, filters and search in the vault, and one-click export of every note to a Markdown file.

## How it works

```mermaid
flowchart LR
  B["Browser<br/>Vault, Graph, Brief"] --> API["Next.js API routes"]
  API -->|save a note| ING["Ingest:<br/>extract, chunk, analyse, embed"]
  ING --> DB[("Supabase<br/>Postgres + pgvector")]
  API -->|ask| AG["Agent loop<br/>max 6 steps"]
  AG -->|search_notes, get_note,<br/>find_related, list_notes| DB
  AG <-->|reasoning| LLM["Gemini (free) or Claude"]
  ING -->|analysis| LLM
  ING -->|embeddings| EMB["Gemini embeddings"]
  API -->|graph, brief| DB
```

1. **Ingest:** text is extracted (PDFs included), split into ~450-token chunks, analysed by the model (summary, tags, entities), and each chunk is embedded as a 768-number vector stored in pgvector.
2. **Ask:** the agent chooses tools. `search_notes` does vector search, `get_note` opens a note, `find_related` compares notes by meaning, `list_notes` handles questions about time and categories. It must cite `[n]` sources and say so when the notes do not contain the answer.
3. **Graph and Brief** reuse the stored vectors, so they cost no extra embedding calls.

Why each choice was made is in [DECISIONS.md](DECISIONS.md).

## Run it locally

1. `npm install`
2. Create a free Supabase project. In the SQL Editor, run these files in order: `supabase/schema.sql`, `supabase/day3.sql`, `supabase/day5.sql`.
3. Copy `.env.example` to `.env.local` and fill in the Supabase URL, the service role key, and a free Gemini key.
4. `npm run dev`
5. Optional demo data: with the dev server running, `node scripts/seed.mjs` (add `BASE_URL=http://localhost:PORT` if your port is not 3000). Run it once.

To deploy publicly, see [DEPLOY.md](DEPLOY.md). To present it, see [DEMO.md](DEMO.md).

## Switching to Claude

Set `LLM_PROVIDER=claude` and `ANTHROPIC_API_KEY=...`. The same tools and prompts are translated to Claude's tool-use format. Embeddings stay on Gemini because Anthropic has no embeddings endpoint.

## Known limitations

- **One shared vault.** There is a single password, not per-user accounts.
- **File size.** PDFs over about 120 pages are rejected on the free embedding tier (split them by chapter). On Vercel's free plan, request bodies over 4.5 MB also fail.
- **Scanned PDFs** (photos of pages) have no text to extract.
- **Free-tier limits.** Gemini may answer "too fast" or "busy"; calls retry with backoff, and Ask falls back to simple search if the agent fails.
- **Graph size.** The layout is built for up to roughly 100 notes.
