# Known issues

| Issue | Effect | Plan |
|---|---|---|
| No outside expert has reviewed the content | Errors may remain. No objective is marked complete | Needs a qualified reviewer |
| Fresh questions run out after about 23 simulations | The bank has 2,000 questions, and a simulation uses 86. The smallest objectives have 37, so theirs repeat earlier | Accepted. Older and missed questions come back on purpose |
| Some wrong choices are easy to exclude | In December 2026, about 1,500 weak wrong choices were rewritten. About one in ten of the 5,989 wrong choices is still never right in any situation, and 62 of the 2,000 questions have two or more of them | Most of these are answers in swapped order, which cannot be otherwise. Replace weak ones when results show that nobody picks them |
| PBQs have fixed scenarios | Repeating one tests memory as well. The order of the options changes | Random numbers exist in the risk calculator. Variants for PBQs could follow |
| Flashcards contain no pictures | Diagrams are trained in lessons and labs only | Could follow |
| Difficulty and mastery are not calibrated | Labels are the author's judgment | Review when there is real data |
| Highlights need a recent browser | Older browsers show lessons without highlighting | Accepted |
| Highlight across a corrected passage | The highlight stays in the list but is no longer painted | Accepted |
| The study planner shows no old plans | It is calculated from progress on every visit. Planned and studied minutes of the last 7 days are shown | Accepted |
| Calendar export is a file | Changes reach the calendar only after a new import | Accepted. A subscription would need a secret public address |
| Offline study leaves out labs, exams, notes and search | They need internet. A dropped connection during a lab or exam loses nothing | Accepted |
| Offline study was not tested on a real phone | It passes in the engines of Chrome, Firefox and Safari. Safari may delete stored data after about a week without a visit, unless the app is on the Home Screen | Test on a real iPhone |
| The AI tutor was tested only against a stand-in | The request format follows Anthropic's documentation of 2026-12-27, but no real answer has been seen | Ask a few questions after adding a key, and check the first costs in the Claude Console |
| Dictation was tested without a microphone | It uses the browser's own speech recognition, which not every browser has | Accepted. The keyboard of a phone can dictate too |
| No invitations for other people | Only the owner can sign in. A second account needs steps in Supabase and Vercel, see DEPLOYMENT.md | Could follow: invitations in the settings, with a page to register |
| No multifactor login | A stolen password is enough to sign in | Not planned yet. Vercel's own login protects the address as well |
| Labs and lessons are edited as text files | The editor has forms only for questions, cards and acronyms | Accepted |
| The local test stack is not the hosted platform | Differences are possible. One of them stopped publishing on the first day | Check the hosted app after each migration |
