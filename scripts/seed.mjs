// Fills your vault with 30 demo notes spread over the last ~5 weeks.
// Usage: keep `npm run dev` running, then in another terminal:  node scripts/seed.mjs
// Run it ONCE. Running it twice creates duplicates.
const BASE = process.env.BASE_URL || "http://localhost:3000";

const notes = [
  // ---- Work ----
  { daysAgo: 38, text: "Q4 planning kickoff with Priya. We agreed the top priority for Project Lighthouse is cutting onboarding time for new customers from two weeks to under one. Open question: do we have enough support staff to hit that before the holiday freeze? Priya will draft a staffing estimate." },
  { daysAgo: 36, text: "Project Lighthouse customer interviews, round one. Five customers said the setup checklist is confusing and they never knew which step was blocking them. Two asked for a progress bar. Best quote: 'I didn't know if I was done or stuck.' TODO: interview three more customers on the enterprise plan." },
  { daysAgo: 34, text: "1:1 with Daniel. He suggested I write up decisions after every meeting so people stop re-asking the same questions. We talked about moving toward a tech lead role next year; I need to show more ownership of cross-team work. Follow up: ask Daniel which cross-team project would be the best stretch." },
  { daysAgo: 30, text: "Decision: the team will switch to weekly written updates instead of the Monday status meeting. Reasoning: meetings eat focus time and the same points get repeated. Risk: people may not read the updates. We will review the change after four weeks." },
  { daysAgo: 27, text: "Pricing experiment ideas for Project Lighthouse: test an annual discount versus a free onboarding call. I can't decide which to try first. I need data on how many trial users stall during setup before choosing." },
  { daysAgo: 21, text: "Retro on the onboarding checklist redesign. The progress bar cut average setup time by about a third in the pilot. Customers still get stuck on the integration step. Priya thinks a guided video could help; Daniel prefers fixing the integration itself." },
  { daysAgo: 10, text: "Follow-ups from the Project Lighthouse sync with Priya. The guided video idea is approved for a small test. Daniel will look into fixing the integration step. I owe the team a written summary of the pilot results by Friday." },
  // ---- Study ----
  { daysAgo: 37, text: "Spaced repetition notes. Reviewing material right before you would forget it strengthens memory far more than rereading. Intervals grow roughly like 1 day, 3 days, 7 days, 16 days. I should try this with my statistics flashcards using an app instead of paper." },
  { daysAgo: 33, text: "Linear algebra: eigenvectors are directions a matrix only stretches, never rotates. The eigenvalue is the stretch factor. This explains why PCA picks the directions of greatest variance. I am still fuzzy on why symmetric matrices always have real eigenvalues." },
  { daysAgo: 29, text: "Reinforcement learning basics. An agent takes actions in an environment to maximize cumulative reward. Temporal-difference learning updates value estimates from the next step's estimate instead of waiting for the episode to end. Exploration versus exploitation is the central trade-off. Next: work through the Q-learning gridworld example." },
  { daysAgo: 25, text: "Statistics: p-values do not tell you the probability that the hypothesis is true. They tell you how surprising the data would be if the null hypothesis were true. Common mistake: treating 0.05 as a magic line. Practice problems on confidence intervals are still undone." },
  { daysAgo: 18, text: "Python async notes. Async functions return coroutines; await pauses until the result is ready without blocking other tasks. Use asyncio.gather to run several calls at once. Good for waiting on network requests, not for heavy computation." },
  { daysAgo: 9, text: "Exam study plan for the next three weeks. Week one: linear algebra and statistics review. Week two: reinforcement learning problems. Week three: practice exams. I should use spaced repetition flashcards for formulas. Not sure whether to study mornings or evenings; I will test both for a week." },
  // ---- Research ----
  { daysAgo: 35, text: "Paper summary: 'Attention Is All You Need'. It replaces recurrence with self-attention so every word can look at every other word directly, which makes training parallel and faster. The transformer is the foundation of modern language models. Open question for me: how does attention cost grow with long documents?" },
  { daysAgo: 31, text: "Research idea: evaluating retrieval-augmented generation (RAG). Measure two things separately: did the retriever find the right passage, and did the model use it faithfully? Many RAG failures are retrieval failures, not generation failures. Plan: build a small test set of 30 questions with known answers." },
  { daysAgo: 26, text: "Paper summary: chain-of-thought prompting. Asking a model to reason step by step improves accuracy on math and logic tasks, mostly in larger models. Caveat: the written reasoning may not reflect what the model actually computed. Worth testing whether it helps on questions over my own notes." },
  { daysAgo: 20, text: "Experiment: embedding similarity thresholds. Notes on the same topic scored around 0.75 to 0.85 similarity; unrelated notes scored around 0.45 to 0.6. A cutoff of 0.7 looked reasonable but borderline notes were ambiguous. Next: try combining similarity with shared keywords." },
  { daysAgo: 14, text: "Research idea: a personal knowledge graph that links notes by meaning and by shared people, projects and concepts. Hypothesis: seeing connections helps people rediscover forgotten ideas. How to measure that? Maybe count how often users open a note they had not touched in a month." },
  { daysAgo: 6, text: "Literature review TODO for RAG evaluation. I need to read the original retrieval-augmented generation paper, one survey on retrieval metrics, and a paper on faithfulness evaluation. I have not started. The deadline for the draft outline is in two weeks." },
  // ---- Personal ----
  { daysAgo: 36, text: "Half marathon training plan. Three runs a week plus a rest day: an easy run, an interval session, and a long run that grows by one kilometer each week. Race day is in ten weeks. I need new running shoes before the long runs go past ten kilometers." },
  { daysAgo: 32, text: "Lisbon trip planning. I want to go in spring for about five days. Ideas: a tram ride through Alfama, a day trip to Sintra, and pasteis de nata at the famous bakery in Belem. Still need to decide on a hotel area and book flights." },
  { daysAgo: 28, text: "Book notes: Deep Work by Cal Newport. Focused, uninterrupted work on hard problems is rare and valuable. Suggestions: schedule deep work blocks, reduce shallow tasks, and build a shutdown ritual at the end of the day. I want to try two-hour morning blocks with my phone in another room." },
  { daysAgo: 24, text: "Meal prep ideas for busy weeks. Cook a big batch of lentil soup and roasted vegetables on Sunday, plus overnight oats for breakfasts. It keeps weekday evenings free for studying and running. I need to find containers that don't leak." },
  { daysAgo: 19, text: "Gift ideas for Mom's birthday next month. She loves gardening and mystery novels. Options: good garden gloves and tools, a signed mystery novel, or a visit to a botanical garden together. I think the visit would mean the most." },
  { daysAgo: 12, text: "Sleep routine experiment. Going to bed at 10:30 and keeping the phone out of the bedroom. After one week I fell asleep faster and felt sharper in the mornings, which helped my deep work blocks. Next: track it for a month before deciding it works." },
  { daysAgo: 4, text: "I want to learn guitar this year. Plan: fifteen minutes a day, starting with three chords and a simple song. Habit idea: practice right after dinner. Open question: teach myself from videos or pay for lessons?" },
  // ---- Cross-cutting ----
  { daysAgo: 16, text: "Idea: a weekly review ritual every Sunday. Look at what I wrote down this week, close open loops, and pick three priorities. It combines the shutdown ritual from Deep Work with the written updates we started at work. Still to do: draft a checklist for it." },
  { daysAgo: 8, text: "Reading list. Next up: a book on how memory works, a collection of essays on productivity, and a classic mystery novel for fun. I also want to reread my notes on attention and transformers before the exam." },
  { daysAgo: 3, text: "Side project idea: a habit tracker that shows streaks but is forgiving when you miss a day. Research suggests all-or-nothing streaks make people quit. It could pair with the weekly review idea. Unsure whether to build it as a web app or just a spreadsheet first." },
  { daysAgo: 1, text: "Reflection on focus. My best days happen when I do the hardest task first, with no notifications, like in my Deep Work blocks. My worst days start with email. I want to protect the first two hours and batch messages after lunch. I need to talk to Daniel about moving the daily sync later." },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Optional: RANGE="1-21" (or "1,5,9") adds only those notes, numbered as in the list above.
// Example: RANGE=1-21 BASE_URL=http://localhost:3002 node scripts/seed.mjs
const wanted = new Set();
for (const part of (process.env.RANGE || "").split(",").filter(Boolean)) {
  const [a, b] = part.split("-").map(Number);
  for (let n = a; n <= (b || a); n++) wanted.add(n);
}
let ok = 0;
const failed = [];

console.log(`Adding ${wanted.size || notes.length} notes to ${BASE} ... (about 2-3 minutes)\n`);
for (let i = 0; i < notes.length; i++) {
  if (wanted.size && !wanted.has(i + 1)) continue;
  let done = false;
  for (let attempt = 1; attempt <= 4 && !done; attempt++) {
    try {
      const res = await fetch(`${BASE}/api/ingest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(notes[i]),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || res.statusText);
      console.log(`OK   ${i + 1}/${notes.length}  ${data.title}`);
      done = true; ok++;
    } catch (e) {
      console.log(`     note ${i + 1}, attempt ${attempt} failed: ${String(e.message).slice(0, 140)}`);
      await sleep(5000 * attempt);
    }
  }
  if (!done) failed.push(i + 1);
  await sleep(3000);
}
console.log(`\nDone. ${ok} saved.` + (failed.length ? ` Failed notes: ${failed.join(", ")}. Check the terminal running npm run dev.` : ""));
