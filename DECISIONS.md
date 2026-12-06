# MindVault: Decision Log

Why each choice was made, for judges and reviewers.

| Decision | Why |
|---|---|
| Next.js only (no separate backend) | One codebase and one free Vercel deploy; fewer failure points in a demo. |
| TypeScript | Same language for UI and API; type safety catches errors early. |
| Supabase + pgvector | Documents, files and vectors in one free database. No second service to sync or pay for. |
| Raw REST calls instead of SDKs | Fewer dependencies, and the code shows exactly what is sent to each model. |
| `generate()` abstraction in lib/llm.ts | Switch Gemini to Claude with one env var. Built on the free tier, demoed on Claude. |
| Embeddings on Gemini free tier | Anthropic has no embeddings endpoint. Embeddings are cheap and any good model works for retrieval. |
| 768-dim vectors | Smaller than the 3072 default: faster search, fits the free 500 MB DB. |
| RAG with enforced citations | The model may only answer from retrieved notes and must cite [n]. This reduces hallucination and makes answers verifiable. |
| Structured analysis at ingest | One JSON call extracts title, summary, category, tags, entities. Tags and entities power the knowledge graph later. |
| No auth in the MVP | Single-user demo keeps scope inside one week. Server uses the service key; auth is a later add-on. |
| Plain CSS instead of Tailwind | Zero config, fewer moving parts, and the whole design system is one readable file (design tokens as CSS variables). |
| Citations rendered as clickable chips | Each [n] in an answer highlights its source card. Makes "answers are grounded in your notes" visible in the demo, not just claimed. |
| Fonts via next/font (Newsreader + Hanken Grotesk) | Self-hosted at build time, no external request at runtime. A serif for answers gives the reading experience a distinct voice. |
| GET/DELETE /api/documents | Lets users see and remove what is stored; delete cascades to chunks so search never returns deleted notes. |
| Related notes from averaged chunk vectors, computed in SQL | Reuses vectors already stored, so no extra model calls or cost. The same function will supply the edges of the knowledge graph. |
| Note detail as a side drawer, not a new page | Keeps your place in the vault and Ask results; related notes open in place so you can browse by meaning. |
| "Try asking" suggestions built from note titles | Zero extra AI calls, always relevant to what is actually in the vault, and removes the blank-box problem in demos. |
| GEMINI_MODEL setting with a default | Google retires models often. A rename is now an .env change, not a code change. |
| Agent loop with 4 tools (search_notes, get_note, find_related, list_notes) | The model decides what to look up and in what order, instead of a fixed search-then-answer pipeline. Different questions use different tools: time questions use list_notes, connection questions use find_related. |
| Same agent on Gemini (free) and Claude | One tool definition is converted to each provider's format. We build and test free, then flip LLM_PROVIDER to claude. No rewrite needed. |
| Hard cap of 6 tool turns | Prevents runaway loops and runaway cost. On the last turn tools are removed so the model must answer. |
| Tool errors returned to the model, not thrown | A bad note id or a failed lookup becomes information the model can recover from, instead of crashing the request. |
| Automatic fallback to simple search | If the agent fails (rate limit, odd model output), the user still gets a cited answer, and the UI says which path was used. |
| "How it found this" trace in the UI | Shows each tool call in plain language. Makes the agent's reasoning inspectable, which is the key demo point for tool use. |
| Only cited sources are shown | Source cards match the [n] chips in the answer, so nothing appears that the answer did not rely on. |
| Graph drawn with a small custom force layout (no graph library) | Zero new dependencies, so nothing extra to install or break. About 60 lines: notes repel each other, links pull them together. |
| Two kinds of connections: shared entities and similar meaning | Shared people/projects/ideas are explicit and explainable (solid amber). Meaning similarity finds links the user never noticed (dashed). Both come from data already stored at ingest. |
| Similarity threshold is a user slider, filtered in the browser | Embedding similarity has no universal "connected" cutoff. The API returns all pairs above 50% once, and the user tunes the density live. |
| Entities shared by more than 10 notes are ignored | Generic terms would connect everything to everything and make the graph unreadable. |
| Hover shows the reason for each connection | A graph without explanations is decoration. Each link says why (which shared idea, what % similar). |
| Nodes are keyboard-accessible | Tab to a node and press Enter to open it; hover details also show on focus. |
| Brief is generated on demand, not on a schedule | Free tier has tight limits and a scheduler needs extra infrastructure. A button plus an in-memory cache gives the same value with no cost surprises. |
| Brief only sees notes from the chosen window, plus older notes similar in meaning | Keeps the prompt small (cheaper, faster) and makes "new notes meeting old ones" a real feature, using the same similarity function as the graph. |
| Model returns note ids; titles are filled in by the server | Prevents invented titles. Any id the model made up is dropped, and every item in the brief links to a real note. |
| "Still open" built from what the notes themselves leave unresolved | The model is told to list only questions, TODOs and undecided choices found in the text, so it never fabricates tasks. |
| Seed script with back-dated notes (daysAgo) | A demo needs a vault that looks lived in. Dates spread over five weeks make the brief and the 7/14/30-day ranges produce different results. |
| Seed notes share people, projects and ideas on purpose | Notes about Priya, Daniel, Project Lighthouse, Deep Work and RAG recur, so the graph shows real clusters and Ask can answer cross-note questions. |
| Retry with backoff on 429/500/503 for every model call | Free-tier APIs reject bursts and sometimes report "busy". Waiting and retrying turns a failed request into a slightly slower one. Found when 21 of 30 seed notes failed. |
| Seed script accepts RANGE to re-add only missing notes | A partly failed seed run can be completed without creating duplicates. |
| Database client forced to cache: "no-store" | Next.js can cache GET requests made inside server code, and supabase-js reads are GETs. The graph once showed 4 notes while the vault showed 34. Fresh reads matter more than the tiny speed gain. |
| Shared-password gate, off when APP_PASSWORD is empty | A public link without any protection lets strangers read, change and delete notes and use up the free AI quota. One password is the smallest thing that fixes this; local development stays frictionless. |
| Cookie stores a keyed hash, not the password | A stolen cookie never reveals the password, and changing AUTH_SECRET signs everyone out. |
| Every data route checks the gate on the server | Hiding the screen is not security. Without the cookie, the API itself answers 401. |
| Delay of 0.8 s after a wrong password | Makes guessing passwords slow, with no extra infrastructure. |
| Logo: an "M" drawn as a small graph | The product is notes and the connections between them. The mark shows both, with one highlighted node for the idea you were looking for. It reuses the colors of the app, so brand and interface match. |
| Ask is the home screen | The main promise is answering from your notes. A large search-style box with example questions gets a new visitor to value in one click, instead of landing on a form. |
| Sidebar on desktop, bottom tab bar on phones | The four views are peers, so they stay one tap away. A persistent Add note button means capturing a thought never needs navigation. |
| Light and dark themes via CSS variables | Judges and users view on different screens and in different rooms. One set of design tokens drives both, and the saved choice is applied before the page paints, so it never flashes. |
| Export to Markdown | Users own their data. A plain file works in any editor and removes lock-in worries. |
| Ask about this note, clickable sources, recent questions | Each removes a step: from a note to a question, from a citation to its source, from a past question to a rerun. |
| Keyboard shortcuts / and n | Fast capture and search are the habits that make a second brain stick. |
