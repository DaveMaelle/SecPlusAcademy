@AGENTS.md

# Continuing this project

Read [PROJECT_STATUS.md](PROJECT_STATUS.md) first: it says what is done and what comes next. Do not restart anything that already works.

## Rules that do not change

1. **Accuracy before quantity.** Check facts against a primary source before writing them. A reference may be marked `verified` only after somebody has opened it.
2. **Never shorten a finished lesson** to save space or time, and never remove working features silently.
3. **Say what is unfinished.** No placeholder lessons, no dead buttons, no sample statistics. Unbuilt features are listed on the Coverage page and in DEVELOPMENT_ROADMAP.md.
4. **The official PDF decides the scope.** Topic ids come from `CURRICULUM_MANIFEST.json`. Never edit that file by hand; rerun `scripts/manifest/extract.py`, then `verify.py`.
5. **No leaked, recalled or copied exam questions**, ever.
6. **This repository is public.** No personal details about the learner, no credentials, no exports of study data.

## Where things are

| Path | Holds |
|---|---|
| `content/lessons/*.md` | Lessons. The `checks` block at the end holds the knowledge checks |
| `content/questions`, `flashcards` | One YAML file for each objective |
| `content/practicals` | Labs and PBQs, one file each |
| `content/diagrams` | Diagrams as data: nodes, edges and steps |
| `scripts/build-content.ts` | The quality gates. A failed gate stops the build |
| `src/app/globals.css`, `src/components/ui.tsx`, `frame.tsx` | The design system and the frame, described in DESIGN.md. New pages use its parts and bring no colors of their own |
| `src/lib/engine` | Pure logic: grading, mastery, exam assembly, scheduling, search, coverage |
| `src/lib/server` | Server-only: sessions, content access, progress, sync |
| `src/app/actions` | Every write to the database |
| `supabase/migrations` | Schema, row-level security, server-side rules |

## Writing the next objective

1. List its topics in the manifest, and group them into lessons of 30 to 60 minutes.
2. Look up the primary sources and add them to `content/references.yaml`.
3. Write the lessons to CONTENT_STANDARDS.md, then questions, flashcards, at least one lab and one PBQ.
4. Run `npm run content` until the objective is `validated`.
5. Run `npm test` and `npm run test:e2e`, read the lesson in a browser, then update PROJECT_STATUS.md and CHANGELOG.md.

## Traps found so far

- Every inserted row gets its owner from the column default `auth.uid()`. A new user table must be added to `public.user_tables()`: policies, export, restore and tests all read that list.
- Never raise SQLSTATE `40001` in a function. PostgREST retries it forever. Use `PT409`.
- A server component must not pass a prop named `ref`.
- An `error.tsx` does not catch errors from the layout beside it. That is why there is also one in `src/app`.
- Supabase returns at most 1,000 rows per request. Use `all()` from `src/lib/server/supabase.ts` for anything that grows.
