# Project status

**Updated 2026-12-27. Version 0.1.0. All 28 objectives are written. The question bank has its planned size. Labs and PBQs have their planned size. Every planned tool exists.**

## Next task

1. **Check the main journey on the hosted app**: read a section and mark it, answer questions, take a short exam, do a lab, and review cards. Only the owner can sign in there.
2. **Open the content editor on the hosted app** and publish one small correction. For the AI tutor, add `ANTHROPIC_API_KEY` in Vercel, redeploy, and ask a few questions.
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
- Redesign: one design system for every page (DESIGN.md), light and dark, a sidebar that folds, a search box with suggestions, a dashboard with calendar and patch panel, filters for labs, lessons, objectives and mistakes, layouts for desktop, tablet and phone
- Code on GitHub, automatic checks on every push, deployed on Vercel behind Vercel's own login

## Not done

- A test of the AI tutor with a real key
- Technical review by a qualified person

## Last test results (2026-12-27)

| Check | Result |
|---|---|
| Content gates | Pass |
| Unit, content and migration tests | 2307 of 2307 |
| Database tests, real PostgreSQL, Supabase Auth and PostgREST | 25 of 25, with the same update guard and time limits as the hosted platform |
| Browser tests, production build, in the engines of Chrome, Firefox and Safari | 36 of 36 |
| Types, lint, GitHub checks, Vercel build | Pass |
| Hosted app | Sign-up and sign-in work. Checked on 2026-12-27: all six migrations applied, and 92 lessons, 2,000 questions and 150 practical exercises in the hosted database, with no errors in the logs since. The full journey is not tested there yet |

## Content coverage

See CONTENT_COVERAGE.md, generated at every build. In short: 797 of 797 topics, 2,000 of 2,000 questions, 1,032 of 800 flashcards, 50 of 50 labs, 100 of 100 PBQs, 327 of 327 full acronym entries.

Problems: KNOWN_ISSUES.md.
