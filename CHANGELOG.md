# Changelog

## Unreleased

- New interface on every page, with one design system (DESIGN.md): light and dark, a sidebar that folds, a search box with suggestions, reminders and today's goal in the top bar, a dashboard with study calendar and patch panel, filters for objectives, lessons, labs and mistakes, and layouts for desktop, tablet and phone. New typefaces that keep I, l, 1, O and 0 apart. The name that the app shows can be changed in the settings. New icon. Nothing was removed.
- Question bank: 56 right answers that were too short to understand now say what they mean.
- The complete journey now runs in the engines of Chrome, Firefox and Safari on every change.
- Offline study: results that wait on the device are also sent when a phone wakes the app, and every half minute. Before, a network that returned without telling the browser left them waiting until the next page.
- Question bank: about 1,500 weak wrong answers were replaced. Each new one has a reason why it tempts and a situation in which it would be right. Wrong answers that are never right fell from about 30% to 11%.
- Audit against the requirements. New: domain, objective, marathon and PBQ exams, custom exams by topic and type, five more charts, milestones, sortable and searchable evidence in labs, related lessons, two more acronym quizzes, search by objective, full screen, a list of keyboard shortcuts. The coverage page no longer lists finished features as missing. Every page passes the automatic accessibility checks. Two labs no longer give away an answer in a later task.
- Optional AI tutor, off until `ANTHROPIC_API_KEY` is set, with a monthly budget. Two buttons at every lesson section and question review explain things differently or from scratch, also without AI. Questions in your own words find the right lesson section. Dictation for teach-it-back.
- Content editor for the owner: reported mistakes, corrections of lessons, questions, cards, labs and acronyms with versions, import as drafts, export into Git. It needs the migration `20261227193407_editor_and_tutor.sql`, which was applied to the hosted database on 2026-12-27. Content is published in smaller parts.
- 12 more labs. The planned 50 are complete. Nine exercises now show every number they need outside the hints.
- 39 more performance-based questions. The planned 100 are complete.
- Question bank: 146 more questions. It now has its planned 2,000, weighted like the exam.
- Question bank: 91 more questions for domain 4.
- Question bank: 64 more questions for domain 1.
- Question bank: 87 more questions for domain 3.
- Question bank: 124 more questions for domain 2.
- Question bank: 151 more questions for domain 5.
- Offline study: installable app, downloads by domain, and a sync that never replaces newer progress. New icon.
- Practical exercises: 24 more performance-based questions and 4 more labs, now 61 and 38.
- Question bank: 518 more questions, at least 7 for every objective, now 1,342. An objective can have several question files. Explanations no longer show an empty hint for choices that are never right.
- Study planner: a plan from the exam date, weekdays, daily minutes, free days, pace and priorities, calculated again from real progress on every visit, with a calendar file. Readiness assessment: eleven indicators and four categories with open rules, and no predicted score. Forms keep what was typed after an error.
- Objective 5.6: security awareness. Three lessons, 22 questions, 31 flashcards, one lab, one performance-based question, the last 12 acronym entries. All 797 topics of the official list are now taught, and the certification simulation is available.
- Objective 5.5: audits, attestation and penetration testing. Two lessons, 19 questions, 26 flashcards, one lab, one performance-based question, 12 acronym entries.
- Objective 5.4: two lessons on compliance and on privacy, 23 questions, 31 flashcards, a lab, a performance-based question and 12 acronym entries.
- Objective 5.3: two lessons on assessing and selecting vendors, and on agreements and monitoring, 21 questions, 31 flashcards, a lab, a performance-based question and 8 acronym entries.
- Objective 5.2: three lessons on analyzing risks, deciding on them, and business impact analysis, 35 questions, 49 flashcards, a lab, a performance-based question and 5 acronym entries. New risk calculator with loss and recovery calculations, twelve kinds of random exercises, and a list of terms with several meanings.
- Objective 5.1: two lessons on policies, standards and procedures, and on external rules, structures and roles, 29 questions, 41 flashcards, a lab, a performance-based question and 12 acronym entries. The certification simulation now stays locked until every objective has questions, represents every objective, and spreads PBQs over the domains.
- Objective 3.4: two lessons on availability, sites and capacity, and on testing, backups and power, 32 questions, 44 flashcards, a lab, a performance-based question and 13 acronym entries. Domain 3 is complete.
- Objective 3.3: two lessons on data types and classifications, and on states, places and methods, 29 questions, 40 flashcards, a lab, a performance-based question and 16 acronym entries.
- Objective 3.2: three lessons on placement and failure modes, network appliances and firewall types, and secure connections, 37 questions, 46 flashcards, a lab, a performance-based question and 15 acronym entries. The content check now rejects diagram labels that would not be drawn.
- Objective 3.1: three lessons on architecture models (cloud, containers, networks, special systems) and the twelve considerations, 36 questions, 44 flashcards, a lab, a performance-based question and 13 acronym entries.
- Objective 2.5: mitigation techniques (2 lessons, 24 questions, 27 cards, a lab and a PBQ). Domain 2 is complete.
- Objective 2.4: indicators of malicious activity (4 lessons, 38 questions, 51 cards, a lab and two PBQs). Long log text in questions and checks now wraps on a phone.
- Objective 2.3: types of vulnerabilities (3 lessons, 28 questions, 33 cards, a lab and a PBQ).
- Objective 2.2: threat vectors, attack surfaces and social engineering (3 lessons, 33 questions, 34 cards, a lab and two PBQs).
- Objective 2.1: threat actors and motivations (2 lessons, 24 questions, 26 cards, a lab and a PBQ).
- Objective 4.9: log data and data sources for investigations (2 lessons, 25 questions, 23 cards, a lab and a PBQ). Domain 4 is complete.
- Objective 4.8: incident response, exercises, root cause analysis, threat hunting and digital forensics (3 lessons, 27 questions, 29 cards, a lab and two PBQs).
- Objective 4.7: automation and orchestration (2 lessons, 24 questions, 28 cards, a lab and a PBQ). Long text evidence in labs now wraps.
- Objective 4.6, identity and access management: 6 lessons, 46 questions, 50 flashcards, 2 labs, 2 PBQs, 17 full acronym entries. Password advice follows NIST SP 800-63B-4
- Ports trainer: 34 protocols with ports, protection and firewall advice, a quiz, and 12 exercises with rules and packet flows
- Objective 4.5, enterprise security controls: 6 lessons, 45 questions, 57 flashcards, 2 labs, 2 PBQs, 32 full acronym entries. Teaches the 2026 edition of DMARC and the 2026 NIST guide to DNS
- Objective 4.4, alerting and monitoring: 3 lessons, 30 questions, 33 flashcards, 2 labs, 2 PBQs, 9 full acronym entries
- Objective 4.3, vulnerability management: 5 lessons, 41 questions, 48 flashcards, 2 labs, 2 PBQs, 9 full acronym entries. Includes the 2026 change of the National Vulnerability Database. The build now also checks every link inside lesson text
- Objective 4.2, asset management: 2 lessons, 18 questions, 24 flashcards, a reconciliation lab, a disposal PBQ, 7 full acronym entries. Based on NIST SP 800-88 Revision 2
- Objective 4.1, security techniques for computing resources: 7 lessons, 42 questions, 50 flashcards, 2 labs, 2 PBQs, 38 full acronym entries
- The repaired publishing is confirmed on the hosted app
- **Fixed: nothing was published on hosted Supabase, so lesson progress was not stored.** The platform refuses an UPDATE without WHERE in API requests, and the publishing function contained four. The local stack did not have this guard. It has it now, together with the hosted time limits, and a unit test checks every migration
- Objective 1.4, cryptography: 8 lessons, 44 questions, 54 flashcards, 2 labs, 2 PBQs, 34 full acronym entries. Domain 1 is written
- Fixed: raw Markdown characters in lab instructions, long code values that overflowed on phones
- Objective 1.3, change management: 2 lessons, 16 questions, 24 flashcards, a change review lab and a PBQ
- Fixed: two dollar amounts in one paragraph were read as a formula and garbled. Formulas now need `$$…$$`
- Fixed: diagrams were cut off in lessons on screens between 1280 and 1407 pixels wide
- Added browser checks: every lesson fits a phone, and every diagram fits a laptop
- The last hosted database migration is applied. Its local file has the hosted version number

## 0.1.0 (2026-12-26)

- Curriculum manifest extracted from the official objectives (5 domains, 28 objectives, 797 topics, 327 acronyms) and checked with a second PDF engine
- Sign-in with a one-time owner setup, database with row-level security, content publishing without an admin key
- Lesson reader with diagrams, notes, highlights, bookmarks and teach-it-back
- Practice, exam simulator, labs, PBQs, flashcards, acronyms, mistake notebook, analytics, coverage, search, data export and restore
- Objectives 1.1 and 1.2: 8 lessons, 36 questions, 58 flashcards, 2 labs, 2 PBQs, 20 full acronym entries

Fixed during testing: missing row owner on inserts, endless retry of stale card reviews, shared field ids on Settings, unhandled layout errors, a rendering mismatch in highlights, overflow on phones.
