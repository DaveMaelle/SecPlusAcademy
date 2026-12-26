# Project status

**Updated 2026-12-26. Version 0.1.0. Not complete: 3 of 28 objectives are written.**

## Next task

1. **Owner registers on the hosted app.** All four migrations are applied, and the hosted schema was compared with the tested local one (columns, constraints, functions, policies, privileges and triggers are identical). Before registering, set the Site URL and redirect URL in Supabase Auth (DEPLOYMENT.md). The first sign-in publishes the content. Then check the main journey on the hosted app.
2. **Write objective 1.4** (cryptography, 42 topics). See DEVELOPMENT_ROADMAP.md.

## Done

- Phase 0: manifest (797 topics, 327 acronyms), verified with two PDF engines; architecture, schema, standards, roadmap
- Phase 1: application foundation, with tests
- Phase 2, in part: objectives 1.1, 1.2 and 1.3 validated by the automated gates
- Early work from phases 7 and 8: exam engine, lab and PBQ engine, mastery, FSRS, mistake notebook, analytics
- Code on GitHub, automatic checks on every push, deployed on Vercel behind Vercel's own login

## Not done

- Objective 1.4 and Domains 2 to 5
- Study planner, readiness assessment, AI tutor, ports trainer, risk calculator, offline use, content editor
- Technical review by a qualified person

## Last test results (2026-12-26)

| Check | Result |
|---|---|
| Content gates | Pass |
| Unit and content tests | 95 of 95 |
| Database tests, real PostgreSQL, Supabase Auth and PostgREST | 19 of 19 |
| Browser tests, production build | 20 of 20 |
| Types, lint, GitHub checks, Vercel build | Pass |
| Hosted app | Serves the setup page and reaches the database. Full journey not tested there yet |

## Content coverage

See CONTENT_COVERAGE.md, generated at every build. In short: 69 of 797 topics, 52 of 2,000 questions, 82 of 800 flashcards, 3 of 50 labs, 3 of 100 PBQs, 20 of 327 full acronym entries.

Problems: KNOWN_ISSUES.md.
