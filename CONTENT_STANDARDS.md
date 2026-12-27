# Content standards

Objective 1.1 and 1.2 are the benchmark. New lessons should be at least this thorough.

## Every lesson

Write for somebody who has never met the idea. Explain why it exists before how it works. Define a term where it first appears. Use short sentences and concrete examples with invented organizations. Never leave out a step because it seems obvious.

Each lesson covers, where it applies: what it is and why it exists, how it works, strengths, limits, how it fails and how somebody would notice, at least two worked examples that increase in difficulty and show the reasoning, a comparison with whatever it is confused with, exam focus, knowledge checks, a summary and sources.

## Labels that keep the kinds of knowledge apart

| Block | Meaning |
|---|---|
| Line under a heading | Official topic, with its number and PDF page |
| `:::support` | Needed to understand it, not listed by CompTIA |
| `:::advanced` | Beyond the exam |
| `:::bestpractice` | Current industry practice |
| `:::legacy` | Outdated, and still examinable |
| `:::exam` | How questions tend to be built, and how to read them |
| `:::misconception`, `:::ccna`, `:::example` | A common error, a link to networking knowledge, a worked example |

Never claim to know what is on the real exam.

## Gates enforced by `npm run content`

- Every topic a lesson claims points at a real heading with at least 60 words under it
- At least two examples, one exam block, one misconception, one diagram, one table and a "Lesson summary"
- Checks of all kinds: recall, concept, compare, scenario, apply, and one teach-it-back
- Every official acronym is spelled out at or before first use
- At least two sources that exist in `references.yaml`; internal links and diagram references resolve
- Questions, choices, titles and labels are plain text. Lab instructions, guidance, hints and reasons may use bold, italics and code
- Write formulas as `$$ALE = SLE \times ARO$$`. A single dollar sign is always money

The gates check structure. They cannot judge whether a sentence is true, so read every lesson again for accuracy.

## Corrections in the app

The content editor is for the owner. It lists reported mistakes, and edits lessons, questions, cards, labs, PBQs and acronyms.

- A correction passes the same gates as the build. A lesson must also keep every official topic and every section that something links to.
- Say in the note what changed and why, and name the source. Old versions stay in the history of the item.
- Import only material that you wrote or may use. Imported items start as drafts.
- **Bring corrections back into Git now and then:** export them in the editor, run `npm run corrections -- corrections.json`, read `git diff`, run the tests, and commit. The editor then shows that the app contains them, and you can withdraw your copy.

## Status

| Status | Means |
|---|---|
| not started | No topic taught |
| drafted | Some topics taught |
| implemented | Every topic taught |
| validated | Also: every topic has a question and a flashcard, there is a lab or PBQ, and all sources were opened |
| complete | Also: a qualified person reviewed it and is named in `content/reviews.yaml` |

`content/reviews.yaml` looks like `"1.1": { reviewer: "Name, role", date: "2027-01-15" }`. The author of the content must not sign it.
