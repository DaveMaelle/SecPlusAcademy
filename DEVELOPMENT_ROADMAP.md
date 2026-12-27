# Roadmap

| Phase | Contents | State |
|---|---|---|
| 0 | Manifest, architecture, schema, standards | Done |
| 1 | Sign-in, database, layout, lesson reader, progress, tests | Done |
| 2 | Domain 1 (111 topics) | **Done** |
| 3 | Domain 2 (150 topics) | **Done** |
| 4 | Domain 3 (129 topics) | **Done** |
| 5 | Domain 4 (246 topics) | **Done** |
| 6 | Domain 5 (161 topics), with the risk calculator | **Done** |
| 7 | Larger bank, certification simulation, offline use, content editor | **Done** |
| 8 | Study planner, readiness, AI tutor | **Done.** The AI tutor is optional, and off until a key is set |
| 9 | Full audit, outside technical review, final tests | Audit and automated tests done. Open: the outside review, and the journey on the hosted app |

## Phase 9

**Done:** every requirement checked against the app, and missing parts built (exam modes, charts, milestones, evidence console). Automatic accessibility checks on 27 pages in light and dark. The complete journey in the engines of Chrome, Firefox and Safari. Security headers, access without sign-in, secrets in the browser code, dependencies, and the advisor of Supabase. Response time and page weight (pages of 220 to 370 KB). About 1,500 weak wrong answers replaced. Random samples of questions, lessons, labs and PBQs read again, without a factual error.

**Open, and only a person can do it:**

1. A qualified reviewer reads the technical content. The result goes into `content/reviews.yaml` (see CONTENT_STANDARDS.md).
2. The owner goes through the main journey on the hosted app.
3. The migration `20261227160000_editor_and_tutor.sql` is applied to the hosted database.
4. A few questions to the AI tutor with a real key.
5. Offline study on a real phone.

## Tools that come with their content

The ports trainer was built with 4.5. The risk calculator came with 5.2. It shows every step of a calculation, and its random exercises are checked by a test with thousands of runs.
