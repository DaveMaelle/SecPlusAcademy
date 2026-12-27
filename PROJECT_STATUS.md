# Project status

**Updated 2026-12-27. Version 0.1.0. All 28 objectives are written. The question bank has its planned size. Labs and PBQs have their planned size. Every planned tool exists.**

## Next task

1. **Apply the migration `20261227160000_editor_and_tutor.sql` to the hosted database.** It needs the owner's approval. Until then the content editor and the AI tutor stay closed there.
2. **Check the main journey on the hosted app**: read a section and mark it, answer questions, take a short exam, do a lab, and review cards. Only the owner can sign in there. The first visit after a deployment publishes the new content.
3. **An outside technical review.** See phase 9 in DEVELOPMENT_ROADMAP.md.

## Done

- Phase 0: manifest (797 topics, 327 acronyms), verified with two PDF engines; architecture, schema, standards, roadmap
- Phase 1: application foundation, with tests
- Phase 2: all four objectives of Domain 1 (111 topics) validated by the automated gates
- Phase 5: all nine objectives of Domain 4 (246 topics) validated by the automated gates
- Phase 6: objectives 5.1 to 5.6 (161 topics) validated by the automated gates
- Phase 4: objectives 3.1 to 3.4 (129 topics) validated by the automated gates
- Phase 3: objectives 2.1 to 2.5 (150 topics) validated by the automated gates
- Ports trainer: 34 protocols, a quiz and 12 exercises
- Certification simulation: 90 items, official domain weights, every objective represented, up to four PBQs
- Study planner with calendar export, and a readiness assessment with open rules
- Risk calculator with step-by-step explanations and random exercises
- Question bank with 2,000 questions, weighted like the exam, 50 labs and 100 PBQs
- Installable app with offline study: lessons, questions and cards by domain, and a sync that never replaces newer progress
- Content editor: reported mistakes, corrections with versions, import, and export into Git
- AI tutor, optional and off without a key, and explanations from course material that need no AI
- Phases 7 and 8: exam engine with all modes, lab and PBQ engine, mastery, FSRS, mistake notebook, analytics
- Phase 9: the audit, without the parts that need a person
- Code on GitHub, automatic checks on every push, deployed on Vercel behind Vercel's own login

## Not done

- A test of the AI tutor with a real key
- Technical review by a qualified person

## Last test results (2026-12-27)

| Check | Result |
|---|---|
| Content gates | Pass |
| Unit, content and migration tests | 2300 of 2300 |
| Database tests, real PostgreSQL, Supabase Auth and PostgREST | 25 of 25, with the same update guard and time limits as the hosted platform |
| Browser tests, production build, in the engines of Chrome, Firefox and Safari | 34 of 34 |
| Types, lint, GitHub checks, Vercel build | Pass |
| Hosted app | Sign-up and sign-in work. Publishing failed at first. It was repaired and confirmed on 2026-12-26: 797 topics, 18 lessons and 96 questions in the hosted database, and no errors in the logs. The full journey is not tested there yet |

## Content coverage

See CONTENT_COVERAGE.md, generated at every build. In short: 797 of 797 topics, 2,000 of 2,000 questions, 1,032 of 800 flashcards, 50 of 50 labs, 100 of 100 PBQs, 327 of 327 full acronym entries.

Problems: KNOWN_ISSUES.md.
