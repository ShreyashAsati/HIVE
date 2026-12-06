# MindVault demo script (about 4 minutes)

Have the app open on a vault with the demo notes, signed in, and Ask already warmed up with one question.

## 0:00 The problem (20 seconds)
"People save hundreds of notes, PDFs and ideas, then cannot find them when they need them. MindVault turns a pile of notes into something you can ask questions and explore."

## 0:20 Save a note (40 seconds)
Paste a short note live, for example: "Idea: add a progress bar to the setup checklist for Project Lighthouse. Need to check with Priya whether engineering has time."
Point out: the AI wrote the title, summary, category and tags by itself, and picked out the people and project.

## 1:00 Ask your vault (80 seconds)
Ask: **"What is still open on Project Lighthouse?"**
Say: "It is not a keyword search. The model chooses its own tools." Open the **How it found this** panel and read the steps. Click a citation chip to show the source note.
Then ask a time question: **"Summarize what I saved this week."** Show that it picks a different tool (the list).
Say: "If the notes do not contain the answer, it says so instead of making something up."

## 2:20 Graph (40 seconds)
Open Graph. Hover a cluster. "Solid lines mean two notes share a person, project or idea. Dashed lines mean the meaning is similar, even with no shared words." Drag the slider to show the connections changing. Click a node to open the note.

## 3:00 Brief (40 seconds)
Open Brief and write the 14-day brief. Point at "Still open" and "New notes meeting old ones".

## 3:40 Close (20 seconds)
"Everything runs on free tools: Next.js, Supabase with pgvector, and an AI model that I can switch from Gemini to Claude with one setting."

## Questions you may get

**Why not just ask a chatbot?** A chatbot does not know your notes. MindVault retrieves from them, cites them, and refuses to answer beyond them.

**How does it find notes without keywords?** Each chunk of text is converted into a vector that captures meaning. A question is converted the same way and the closest vectors win.

**Why does the model use tools instead of one search?** Different questions need different lookups. "What did I save last week" needs a date filter, not similarity search.

**How do you stop it making things up?** It may answer only from tool results, must cite them, and must say when the notes do not have the answer. If the agent fails, a simpler cited-search fallback answers instead.

**Is my data private?** It sits in your own Supabase project behind a password. Note text is sent to the AI provider to be summarised and answered. For fully private use, a local model could replace it.

**What are the limits?** One shared password, not per-user accounts; very large PDFs must be split; free tiers have rate limits.

**What would you build next?** Per-user accounts, a background upload queue for large files, and note editing with automatic re-linking.
