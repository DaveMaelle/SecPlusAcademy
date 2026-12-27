# Project status

**Updated 2026-12-26. Version 0.1.0. Not complete: 8 of 28 objectives are written.**

## Next task

1. **Objective 4.5** (firewalls, IDS and IPS, web filter, operating system security, secure protocols, email security, 33 topics, with the ports trainer), then 4.6 (identity and access management, 41 topics), and on through Domain 4. See DEVELOPMENT_ROADMAP.md.
2. **Check the main journey on the hosted app**: read a section and mark it, answer questions, take a short exam, do a lab, and review cards. Only the owner can sign in there.

## Done

- Phase 0: manifest (797 topics, 327 acronyms), verified with two PDF engines; architecture, schema, standards, roadmap
- Phase 1: application foundation, with tests
- Phase 2: all four objectives of Domain 1 (111 topics) validated by the automated gates
- Phase 5, in part: objectives 4.1 to 4.4 (114 topics) validated by the automated gates
- Early work from phases 7 and 8: exam engine, lab and PBQ engine, mastery, FSRS, mistake notebook, analytics
- Code on GitHub, automatic checks on every push, deployed on Vercel behind Vercel's own login

## Not done

- Domains 2, 3 and 5, and objectives 4.5 to 4.9
- Study planner, readiness assessment, AI tutor, ports trainer, risk calculator, offline use, content editor
- Technical review by a qualified person

## Last test results (2026-12-26)

| Check | Result |
|---|---|
| Content gates | Pass |
| Unit, content and migration tests | 291 of 291 |
| Database tests, real PostgreSQL, Supabase Auth and PostgREST | 21 of 21, with the same update guard and time limits as the hosted platform |
| Browser tests, production build | 20 of 20 |
| Types, lint, GitHub checks, Vercel build | Pass |
| Hosted app | Sign-up and sign-in work. Publishing failed at first. It was repaired and confirmed on 2026-12-26: 797 topics, 18 lessons and 96 questions in the hosted database, and no errors in the logs. The full journey is not tested there yet |

## Content coverage

See CONTENT_COVERAGE.md, generated at every build. In short: 225 of 797 topics, 227 of 2,000 questions, 291 of 800 flashcards, 12 of 50 labs, 12 of 100 PBQs, 117 of 327 full acronym entries.

Problems: KNOWN_ISSUES.md.
