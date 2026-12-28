# Architecture

```
Browser ──HTTPS──> Next.js on Vercel ──> Supabase Auth
   no database          server components      │ proves who is asking
   access, no keys      and server actions ──> PostgreSQL, through PostgREST
                                               row-level security on every table
```

## Main decisions

**The browser never talks to the database.** Every read and write goes through the server, acting with the signed-in user's own session. The session cookie is hidden from scripts, and no Supabase key reaches the browser.

**No admin key anywhere.** The app does not hold the Supabase service-role key, so it cannot leak it. Row-level security applies to every query. The few operations that need more rights are database functions that check the caller themselves.

**Content is written in Git and copied to the database.** Files can be reviewed, compared and validated, and a mistake stops the build. After a deployment, the first request by the owner publishes the new content with `sync_content()`. Rows are matched by id, so study history survives corrections. Lessons still open if publishing fails.

**Corrections lie on top of the content in Git.** The app cannot write to Git, and the owner should not need to. A correction from the content editor is a row in `content_corrections`. Every server instance asks for the version of the live corrections with each request and applies them to its lists in memory (`overlay()` in `src/lib/server/content.ts`), so all pages, exams and the offline package see the same content. Items are checked by the same functions as in the build (`src/lib/content/rules.ts`). If a later release changes the same item, the owner's version stays and the editor says so. If a correction no longer passes the checks, the version from Git is shown. `npm run corrections` writes exported corrections into `/content`.

**Publishing goes in parts.** The content has more than 12 MB, so `sync_content()` receives it in several requests of at most about 3 MB. A release counts only when its last part has arrived.

**Answer keys stay on the server.** They are compiled into a server-only module, and the database tables that hold them have no read policy. Choices get opaque ids and a random order for each attempt. The one exception is a domain that the learner downloads for offline practice. That package contains the answers, so it is refused while a timed exam runs.

**The database owns exam time.** Start and deadline are set by the database clock. Nothing the browser does can change them, and late answers are refused.

**One task engine for labs and PBQs.** Four task types (match, order, table, select) with deterministic grading, partial credit and lists of accepted alternatives.

**Diagrams are data.** Nodes, edges and steps in YAML, drawn as SVG with steps to click through. Chosen over Mermaid because each step has to explain something, and because it renders on the server without a large script.

**No component library.** Native elements with a small set of styles cover what is needed, stay accessible, and keep the page small. Menus are popovers, windows are dialogs, filters are checkboxes and radio buttons, so the browser brings focus, Escape and screen reader support. DESIGN.md describes the system.

**The frame loads its own numbers.** The top bar asks `/api/today` for study time, due cards and an open exam after the page is there, so no page waits for them. `/api/search` gives suggestions from the same index as the search page, which never holds practice questions.

## The AI tutor

Optional, and off without a key. Nothing else depends on it. Both explanation buttons first show existing course material (cards, misconceptions, acronyms, linked sections), which needs no AI.

A request goes through `src/lib/server/tutor.ts` in this order: owner, no timed exam, retrieval, budget, API call, cleaning. Retrieval is BM25 over the lesson sections (`src/lib/engine/retrieve.ts`). It finds the right lesson for 76% of the practice questions from their wording alone, and a test keeps it above 72%. The model gets at most five sections, what the learner typed, and only where needed the question, the exercise without its solution, or a summary of weak areas. Answers may cite only these sections. Invented links, pictures and HTML are removed. Questions and assessments arrive as structured data and are refused if they are incomplete. Generated questions never count toward mastery. They reach the question bank only as a draft that somebody checks and publishes in the editor.

## How mastery is calculated

Implemented in `src/lib/engine/mastery.ts`, with the constants in `M`. The Analytics page shows the same text to the learner.

- Evidence is every different question, lab or PBQ that touches a topic. Evidence for a subtopic also counts for its parents.
- Weight: level 1 = 1, level 2 = 1.5, level 3 = 2.25, level 4 = 3. Labs and PBQs count 1.5 times. Guided labs do not count.
- Only the first answer to an item counts fully. The latest repeat counts 0.3, however many there were.
- A right answer marked as a guess earns half. Each lab hint takes away 10%.
- Weight halves every 45 days.
- Score = weighted credit / (total weight + 2). The added 2 starts everybody at zero.
- Developing from 40%, proficient from 65%, mastered from 85% with at least 3 different items right and one at level 3 or 4.
- Revision required after 30 days without success, or after two misses in a row.

These numbers are design choices and have not been calibrated against real exam results.

## How the study plan is made

Implemented in `src/lib/engine/plan.ts` as a pure function. Only the settings are stored (`study_plans`). The plan is calculated from real progress on every visit, so missed sessions and weak results move into the remaining days by themselves.

- Order: priorities of the learner, then Domains 1, 2, 4, 3 and 5. Practice, a lab and a PBQ follow the last lesson of an objective, and an exam follows the last lesson of a domain.
- Every day starts with flashcards (a fifth of the time, 5 to 20 minutes). Objectives with a measured score below 65% come back three times.
- The last fifth of the days belongs to exams, weak areas and simulations. The last two days have no simulation.
- If the time is short, the plan leaves out labs and PBQs first, then domain exams and catch-up days, and says so. What still does not fit is listed, with a daily time or a date that would be enough.
- The calendar file uses times without a time zone and one stable UID for each day.

## How readiness is decided

Implemented in `src/lib/engine/readiness.ts`, with the targets in `R`. Four main targets (all objectives, fresh timed exams, each domain, PBQs) and seven others. The category follows from fixed conditions that the page shows. Only the first answer to a question counts, an answer after a hint does not count as right, percentages are rounded down, and no result predicts the real exam.

## Spaced repetition

FSRS-6 through `ts-fsrs`, with its published default parameters, 90% target retention and a 180-day limit. A review is saved together with its new date in one transaction. If the card was already reviewed on another device, the older review is refused.

## Exam recovery

- Each answer is saved as it is given. If saving fails, it is kept and retried every 3 seconds while the tab is open.
- Reopening an exam on any device continues at the last item, with the real time left.
- After the deadline, the exam is graded from what was saved, at the next visit or at once if the tab is open.
- Submitting twice changes nothing.

## Offline study

One page, `/offline`, works without internet. It is public and shows nothing personal. What it works with was downloaded one domain at a time by the signed-in learner.

| Part | Where | Contains |
|---|---|---|
| Service worker `public/sw.js` | Cache storage | That page and its static files. Never an API answer, another page, a cookie or a token |
| Packages | IndexedDB | Lessons, diagrams, questions with answers, cards with their dates |
| Queue | IndexedDB | Results that wait: answers, card reviews, finished sections |

The worker is installed only when somebody downloads a domain. Without internet it answers every page request with the offline page.

**Sync.** The queue is sent when the connection returns, when the app opens, and on request. An entry leaves the queue only after the server has answered for it. The rules are in `src/lib/engine/offline.ts`:

- Answers carry an id made in the browser, so sending them twice saves them once. The server grades them again. If the question was corrected since the download, the answer is not counted, and the learner is told.
- A card review is applied to the state in the database, at the time when it was made. If the database has a later review, that one stays, and the learner is told.
- A clock that runs ahead is corrected to now. Results older than 90 days are refused.
- Results of a different account are refused.

Packages are refreshed at most twice a day, and only when nothing is waiting. Signing out removes everything, after a warning if results would be lost. The history shows an offline review at the time when it was sent, and study time is not measured offline.

## Costs

Built for the free plans of Supabase and Vercel. A free Supabase project pauses after about a week without activity and has to be restored from its dashboard. Nothing is lost when that happens.
