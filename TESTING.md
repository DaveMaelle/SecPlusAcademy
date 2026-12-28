# Testing

| Suite | Count | Covers |
|---|---|---|
| `tests/unit` | 2307 | Grading, partial credit, mastery, exam assembly, FSRS, search, coverage, and every question, lab and PBQ key |
| `tests/db` | 25 | Row-level security, exam clock, submission, stale reviews, export, reset, restore, content updates and corrections, tutor limits, account deletion |
| `tests/e2e` | 36 | The complete journey in the engines of Chrome, Firefox and Safari, ports trainer, second device, refresh, lost connection, expired exam, phone layout, content editor, AI tutor with a stand-in, database failure |

```bash
npm test                                   # unit, plus database tests if the stack is running
STACK_BIN=~/stack npm run stack:up         # real PostgreSQL, Supabase Auth and PostgREST, no Docker
npm run build && CHROME_PATH=/usr/bin/google-chrome npm run test:e2e
npm run stack:down
```

`STACK_BIN` must hold `safeupdate.so`, built from github.com/eradman/pg-safeupdate against the headers of the local PostgreSQL version, because hosted Supabase uses it. It must also hold two release downloads: `auth/` from github.com/supabase/auth and `postgrest` from github.com/PostgREST/postgrest. With Docker, `npx supabase start` works too: write its URL, publishable key and database URL to `/tmp/spa-stack/env`.

**The browser tests delete every account in the database they use.** Point them only at the local stack.

GitHub runs all three suites on every push to `main`, each time with a fresh database (`.github/workflows/browsers.yml`). `BROWSER=webkit` or `BROWSER=firefox` chooses the engine. Playwright's WebKit is the engine of Safari on a computer, and not a real iPhone.

## Critical scenarios

| Scenario | Where |
|---|---|
| Closing the browser keeps progress; another device shows it | e2e 6 |
| One user cannot reach another's records | db |
| Interrupted exam recovers; refresh does not reset the timer | e2e 7 |
| Expired exam is graded from saved answers; timer submits at zero | e2e 9 and 10, db |
| Migrations and content updates keep history | db |
| Wrong answers are recorded | e2e 5 |
| Card dates are right, and stale reviews are refused | unit, db, e2e 13 |
| PBQs give partial credit | unit, e2e 8 and 11 |
| Missing content is reported | unit |
| Database failure explains itself | e2e 18 |
| The study plan keeps the limits, and says what does not fit | unit (300 random plans), e2e |
| Readiness cannot be reached by repeating questions | unit |
| No automatic accessibility check fails, in light and dark (WCAG 2.2 A and AA, 27 pages) | e2e |
| Text is readable in both themes: color pairs reach 4.5 to 1, borders of controls 3 to 1; no page brings its own colors | unit |
| The sidebar stays folded after a reload; suggestions, menus, theme switch and shortcuts work with the keyboard | e2e |
| Filters show the right number of rows, and an empty result can be undone | e2e |
| No page scrolls sideways on a phone, on a tablet, or on a phone with text at 150% | e2e, 26, 16 and 16 pages |
| AI failure does not break the app | unit, e2e with a stand-in that fails on demand |

## Not tested

The real Claude API, dictation with a microphone, real iPhones and Android phones, screen readers with a person, email delivery, load, and accuracy of the content by an outside expert.
