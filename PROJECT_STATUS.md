# Project status

**Updated 2026-12-26. Version 0.1.0. Not complete: 2 of 28 objectives are written.**

## Next task

1. **Finish the hosted database.** Three of four migrations are applied to the Supabase project (`content`, `user_data`, `owner_and_sync`). `supabase/migrations/20261226230000_functions.sql` is **not applied yet**: Supabase asked for a confirmation that timed out. Until it is applied, **nobody should create an account**, because the trigger that sets up the first account is part of it.
   - After applying it, check that `auth.users` has both triggers (`guard_signup`, `on_auth_user_created`), and rename the local file if the hosted version number differs (`list_migrations`).
   - Then the owner registers, signs in once so that the content is published, and the main journey is checked on the hosted app.
2. **Write objective 1.3**, then 1.4. See DEVELOPMENT_ROADMAP.md.

## Done

- Phase 0: manifest (797 topics, 327 acronyms), verified with two PDF engines; architecture, schema, standards, roadmap
- Phase 1: application foundation, with tests
- Phase 2, in part: objectives 1.1 and 1.2 validated by the automated gates
- Early work from phases 7 and 8: exam engine, lab and PBQ engine, mastery, FSRS, mistake notebook, analytics
- Code on GitHub, automatic checks on every push, deployed on Vercel behind Vercel's own login

## Not done

- Objectives 1.3, 1.4 and Domains 2 to 5
- Study planner, readiness assessment, AI tutor, ports trainer, risk calculator, offline use, content editor
- Technical review by a qualified person

## Last test results (2026-12-26)

| Check | Result |
|---|---|
| Content gates | Pass |
| Unit and content tests | 77 of 77 |
| Database tests, real PostgreSQL, Supabase Auth and PostgREST | 19 of 19 |
| Browser tests, production build | 19 of 19 |
| Types, lint, GitHub checks, Vercel build | Pass |
| Hosted app | Serves the setup page and reaches the database. Full journey not tested there yet |

## Content coverage

See CONTENT_COVERAGE.md, generated at every build. In short: 48 of 797 topics, 36 of 2,000 questions, 58 of 800 flashcards, 2 of 50 labs, 2 of 100 PBQs, 20 of 327 full acronym entries.

Problems: KNOWN_ISSUES.md.
