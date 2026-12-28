# Security+ Academy

A private learning platform for the CompTIA Security+ SY0-701 exam: textbook lessons, questions with a reason for every choice, an exam simulator, simulated labs, and spaced repetition. Progress lives in PostgreSQL, so it follows the learner to any device.

**It is not finished.** All 28 objectives (797 topics) have lessons, questions, flashcards and practical exercises. The question bank has 2,000 questions. The optional AI tutor is off until you add a key, and no outside expert has reviewed the content yet. See [PROJECT_STATUS.md](PROJECT_STATUS.md) and [CONTENT_COVERAGE.md](CONTENT_COVERAGE.md).

| Start here | For |
|---|---|
| [DEPLOYMENT.md](DEPLOYMENT.md) | Putting it online with Supabase and Vercel |
| [CLAUDE.md](CLAUDE.md) | Continuing development, for a person or a new Claude session |
| [ARCHITECTURE.md](ARCHITECTURE.md) | How it works, and why |
| [DESIGN.md](DESIGN.md) | Colors, type, layout and parts of the interface |
| [CONTENT_STANDARDS.md](CONTENT_STANDARDS.md), [QUESTION_STANDARDS.md](QUESTION_STANDARDS.md) | Writing lessons, questions and labs |

## Run it locally

Needs Node 22 or later and a Supabase project (or Docker with `npx supabase start`).

```bash
npm install
cp .env.example .env.local     # add your project URL and publishable key
npm run dev
```

## Commands

| Command | Does |
|---|---|
| `npm run content` | Validates all content against the official manifest and compiles it |
| `npm test` | Unit and content tests, plus database tests when the local stack is running |
| `npm run test:e2e` | Browser tests against a production build |
| `npm run typecheck`, `npm run lint` | Static checks |

## Trademarks and content

CompTIA and Security+ are trademarks of CompTIA, Inc. This project is not affiliated with or endorsed by CompTIA. Topic names follow the public SY0-701 exam objectives, version 5.0, to define scope. The PDF itself is not included. All lessons, questions, labs and scenarios are original; none come from an actual exam. Every organization, person and log in them is invented.
