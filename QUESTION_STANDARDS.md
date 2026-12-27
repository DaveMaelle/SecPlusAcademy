# Question, lab and flashcard standards

## Questions

Difficulty comes from reasoning, never from trivia or unclear wording.

| Level | Asks for |
|---|---|
| 1 Foundational | A definition |
| 2 Intermediate | A concept or a comparison |
| 3 Exam-oriented | Judgment in a realistic scenario |
| 4 Advanced | Several concepts at once, with plausible alternatives to rule out |

The levels are the author's judgment. They have not been calibrated against the CompTIA exam.

Every question has: id, topics, lesson link, style, level, expected time, explanation, clues, the misconception it tests and sources. **Every wrong choice** says why it is wrong here, why it is tempting, and when it would be right. If you cannot write the last one, look for a better choice. Only where a wrong action is typical and still never right (such as deleting evidence) write "Right in no case." The app then leaves this line out.

An objective can have several files: `4.6.yaml`, `4.6-b.yaml`. Numbers continue across them.

Before saving a question, try to defend a second answer. If you can, change the scenario. Say how many answers to choose, in capitals, when there is more than one.

**Checked automatically:** duplicate ids, near-duplicates (more than 45% shared phrases), wrong key count, missing explanations, unknown topics or sources, "all of the above", references to a choice by letter (choices are shuffled), and whether the right answer is too often the longest.

**Grading:** a multiple-response question needs exactly the right set. There is no partial credit for questions.

## Labs and PBQs

They must require analysis, not recall. Give evidence, and let the learner decide. Every item has a reason. List every defensible answer in `accept`. Say that it is a simulation, and use synthetic data only.

| Task | Credit |
|---|---|
| match, table | Each row or cell counts on its own |
| order | One share for each item in its exact place. An untouched list earns nothing |
| select | Each wrong pick cancels a right one, never below zero |

In an exam, a PBQ is worth 3 points and a question 1. That is a choice made for this app; CompTIA does not publish its weighting.

## Flashcards

One idea per card. Prefer "why" and "how do you tell them apart" to bare definitions. Every topic needs at least one.
