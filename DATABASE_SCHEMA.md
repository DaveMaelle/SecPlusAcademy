# Database schema

45 tables in `public`, all with row-level security, and 2 in `private`, which the API cannot reach. The migrations in `supabase/migrations` are the authority.

## Content (written only by `sync_content()`)

`exam_versions` > `domains` > `objectives` > `topics` (a tree: topics and subtopics together)

- **Lessons:** `lessons`, `lesson_sections`, `lesson_topics`, `lesson_references`, `source_references`
- **Questions:** `questions`, `question_choices`, `question_topics`, and, unreadable for users, `question_answer_keys` and `question_explanations`
- **Labs and PBQs:** `practicals`, `practical_topics`, and, unreadable, `practical_scoring`
- **Other:** `flashcards`, `exam_templates`, `content_releases`, and, unreadable, `content_revisions` (every version ever published)

**Corrections:** `content_corrections` holds drafts, live corrections and their history. Only the owner can read it, and only drafts can be written directly. Everything else goes through functions.

Removed content is marked `retired` and never deleted, because history points at it.

## User data (owner only)

| Purpose | Tables |
|---|---|
| Account | `profiles`, `user_preferences` |
| Lessons | `lesson_progress`, `notes`, `highlights`, `bookmarks`, `teach_backs` |
| Evidence | `question_attempts` (append-only), `practical_attempts`, `mistake_resolutions` |
| Exams | `exam_attempts`, `exam_items` |
| Flashcards | `user_flashcards`, `flashcard_schedules`, `flashcard_reviews` (append-only) |
| Time | `study_sessions` |
| Feedback | `content_reports` |
| Planning | `study_plans` (settings only, one row in use) |
| AI tutor | `tutor_conversations`, `tutor_messages`, `tutor_usage` (cost of every request, written only by functions) |
| Milestones | `achievements` (written when the Analytics page finds a new one) |
| Not used | `daily_goals`. The daily goal is a preference, and the minutes come from `study_sessions` |

Topic mastery is calculated from the evidence and not stored, so it can never disagree with it.

`user_tables()` lists all of these in one place. Security policies, export, restore and the tests read it.

## Functions

| Function | Does |
|---|---|
| `start_exam`, `finalize_exam` | Create and grade an exam in one transaction |
| `guard_exam_item` (trigger) | Refuses answers after submission or 5 seconds past the deadline |
| `record_flashcard_review` | Saves a review and its schedule, refuses stale ones |
| `touch_lesson`, `log_study` | Progress and time. Each time report is capped at 2 minutes |
| `export_my_data`, `restore_my_data`, `reset_progress`, `delete_my_account` | Data control |
| `setup_open`, `is_owner`, `guard_signup` (trigger) | First account becomes the owner, then registration closes |
| `sync_content` | Publishes content. Owner only |
| `live_corrections` | Gives every signed-in user the corrected items, or only the version if nothing changed |
| `publish_correction`, `end_correction` | Make a draft live, or bring the original back. Owner only |
| `reports_to_review`, `resolve_report` | Reported mistakes, without the name of the person. Owner only |
| `tutor_reserve`, `tutor_settle` | Check the limits and book the highest possible cost before a request, then the real one. Owner only |

## Changing the schema

Add a new migration, and never edit one that has been applied. Every UPDATE and DELETE needs a WHERE clause, because hosted Supabase refuses others in API requests. Run it on the local stack, run the tests, then apply it to the hosted project. A new user table needs `user_id`, an entry in `user_tables()`, the standard policy and the `auth.uid()` default.
