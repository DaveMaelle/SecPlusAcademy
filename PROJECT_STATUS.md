# Project status

**Updated 2026-12-26. Version 0.1.0. Not complete: 4 of 28 objectives are written.**

## Next task

1. **Confirm the repair on the hosted app.** The owner registered on 2026-12-26. Publishing the content then failed (see CHANGELOG), so no lesson progress was stored. The corrected function is applied and identical to the tested one. The next visit of the owner should publish the content. Check in the hosted database: 797 rows in `topics`, one row in `content_releases`, and new rows in `lesson_progress` after reading. Then check the main journey on the hosted app.
2. **Domain 4 next** (28 percent of the exam), starting with objective 4.1, and then Domain 2. See DEVELOPMENT_ROADMAP.md.

## Done

- Phase 0: manifest (797 topics, 327 acronyms), verified with two PDF engines; architecture, schema, standards, roadmap
- Phase 1: application foundation, with tests
- Phase 2: all four objectives of Domain 1 (111 topics) validated by the automated gates
- Early work from phases 7 and 8: exam engine, lab and PBQ engine, mastery, FSRS, mistake notebook, analytics
- Code on GitHub, automatic checks on every push, deployed on Vercel behind Vercel's own login

## Not done

- Domains 2 to 5
- Study planner, readiness assessment, AI tutor, ports trainer, risk calculator, offline use, content editor
- Technical review by a qualified person

## Last test results (2026-12-26)

| Check | Result |
|---|---|
| Content gates | Pass |
| Unit, content and migration tests | 146 of 146 |
| Database tests, real PostgreSQL, Supabase Auth and PostgREST | 21 of 21, with the same update guard and time limits as the hosted platform |
| Browser tests, production build | 20 of 20 |
| Types, lint, GitHub checks, Vercel build | Pass |
| Hosted app | Sign-up and sign-in work. Publishing failed and is repaired, not yet confirmed by a visit. Full journey not tested there yet |

## Content coverage

See CONTENT_COVERAGE.md, generated at every build. In short: 111 of 797 topics, 96 of 2,000 questions, 136 of 800 flashcards, 5 of 50 labs, 5 of 100 PBQs, 54 of 327 full acronym entries.

Problems: KNOWN_ISSUES.md.
