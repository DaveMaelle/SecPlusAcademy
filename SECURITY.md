# Security

This project tries to be an example of what it teaches. Each control below names the exam topic it shows.

| Risk | Control | Tested by |
|---|---|---|
| Somebody else registers | First account becomes the owner; a database trigger refuses all others (*preventive*) | `security.test.ts`, browser test |
| Reading another user's data | Row-level security on all 45 tables; child rows are tied to their parent's owner (*authorization*) | `security.test.ts` |
| Changing exam time or score | Columns not writable by users; database clock; trigger after the deadline (*integrity*) | `security.test.ts`, browser test |
| Rewriting history | Answers and card reviews are append-only (*accounting*) | `security.test.ts` |
| Answer keys leaking | Server-only module, no read policy, opaque ids | `content.test.ts`, `security.test.ts` |
| Stolen admin key | There is none in the app (*least privilege*) | By design |
| Somebody else changes content | Only the owner can write drafts, and only database functions can publish them. Links are hidden for others, but the server and the database decide (*authorization*) | `security.test.ts` |
| A harmful or broken correction | Imported and edited items pass the same checks as the build. Text is shown without raw HTML. Every version is kept, with a note (*change management*) | `editor.test.ts`, browser test |
| Abuse of the AI tutor | The key exists only on the server. Owner only, limits per minute, day and month in the database, cost booked before each request, closed during timed exams | `security.test.ts`, `tutor.test.ts`, browser test |
| Prompt injection | Course text and typed text are marked as material, the model has no tools, and its answer is cleaned and shown as unreviewed text. The worst result is a wrong explanation | `tutor.test.ts` |
| Private data sent to the AI service | Only the typed text, matching course sections and, where needed, a summary of results. No name, email address or notes | Browser test |
| Session theft | Cookies are HttpOnly, Secure and SameSite=Lax | Browser test |
| Data left on a device | Offline storage holds study material and results only, never cookies or tokens. Signing out and deleting the account remove it | Browser test, `offline.test.ts` |
| Script injection | Content security policy with a new nonce for each request; React escapes output; notes are shown as plain text | Browser test (no violations) |
| Cross-site requests | Next.js checks the origin of server actions; the study-time and offline endpoints do the same | By framework and code |
| SQL injection | Parameterized queries; dynamic SQL quotes identifiers taken from fixed lists | Review |
| Open redirect after sign-in | Only paths on this site are accepted | Review |
| Formulas in CSV exports | Risky cells are prefixed | Review |

**Known limits.** The owner could send false results about their *own* practice, because grading happens in the app server and not in the database. It affects nobody else. Sign-in attempts are rate-limited by Supabase, not by this app. Multifactor login is not offered yet. No outside penetration test has been done.

**Supabase advisor** (checked 2026-12-27). It reports three kinds of finding. Two are intended. Four tables have row-level security and no policy, because they hold answer keys that nobody may read. Some functions run with the owner's rights: each one checks the caller first, and `setup_open()` reveals only whether an owner exists. The third is a setting: Supabase can refuse passwords that appear in known leaks. It is off, and it needs a paid Supabase plan. Choose a long password that you use nowhere else.

**This repository is public.** It contains the question bank with answers. That spoils questions for anybody who reads the files, and exposes no personal data. The app and its database stay private.

**Report a problem** through GitHub's private vulnerability reporting, not in a public issue.
