-- Security+ Academy: user-owned tables. Every row carries user_id and is protected by row-level security.
-- Child rows use composite foreign keys (id, user_id), so a row can never be attached to someone else's parent.

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '', time_zone text not null default 'UTC', created_at timestamptz not null default now()
);
create table public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'system' check (theme in ('system','light','dark')),
  text_scale int not null default 100 check (text_scale between 85 and 150),
  daily_minutes int not null default 60 check (daily_minutes between 5 and 720),
  updated_at timestamptz not null default now()
);
create table public.lesson_progress (
  user_id uuid not null references auth.users(id) on delete cascade, lesson_id text not null references public.lessons(id),
  sections_read text[] not null default '{}', last_anchor text, seconds int not null default 0 check (seconds >= 0),
  started_at timestamptz not null default now(), updated_at timestamptz not null default now(), finished_at timestamptz,
  primary key (user_id, lesson_id)
);
create table public.study_sessions (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  activity text not null check (activity in ('lesson','practice','exam','flashcards','practical')), ref text,
  started_at timestamptz not null default now(), last_seen_at timestamptz not null default now(), seconds int not null default 0 check (seconds >= 0)
);
create index on public.study_sessions (user_id, started_at desc);

create table public.exam_attempts (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null, title text not null, config jsonb not null default '{}',
  minutes int check (minutes between 1 and 600), status text not null default 'in_progress' check (status in ('in_progress','submitted')),
  started_at timestamptz not null default now(), expires_at timestamptz, submitted_at timestamptz,
  current_position int not null default 1, points_earned numeric(8,2), points_possible numeric(8,2), content_hash text not null,
  unique (id, user_id)
);
create index on public.exam_attempts (user_id, started_at desc);
create table public.exam_items (
  attempt_id uuid not null, user_id uuid not null, position int not null,
  item_kind text not null check (item_kind in ('question','practical')),
  question_id text references public.questions(id), practical_id text references public.practicals(id),
  content_hash text not null, choice_order text[] not null default '{}', response jsonb, flagged boolean not null default false,
  confidence int check (confidence between 1 and 3), ms_spent int not null default 0 check (ms_spent >= 0),
  points_earned numeric(6,2), points_possible numeric(6,2) not null default 1, answered_at timestamptz,
  primary key (attempt_id, position),
  foreign key (attempt_id, user_id) references public.exam_attempts(id, user_id) on delete cascade,
  check ((item_kind = 'question') = (question_id is not null) and (item_kind = 'practical') = (practical_id is not null))
);
create index on public.exam_items (user_id);

-- One row per answered question in ANY mode: the evidence behind mastery, the mistake notebook and analytics.
create table public.question_attempts (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null references public.questions(id), content_hash text not null, exam_attempt_id uuid,
  selected text[] not null, is_correct boolean not null, confidence int check (confidence between 1 and 3),
  hint_used boolean not null default false, ms_spent int not null default 0 check (ms_spent >= 0), answered_at timestamptz not null default now(),
  foreign key (exam_attempt_id, user_id) references public.exam_attempts(id, user_id) on delete cascade
);
create index on public.question_attempts (user_id, answered_at desc);
create index on public.question_attempts (user_id, question_id);
create table public.mistake_resolutions (
  user_id uuid not null references auth.users(id) on delete cascade, question_id text not null references public.questions(id),
  note text not null default '', resolved_at timestamptz, updated_at timestamptz not null default now(), primary key (user_id, question_id)
);
create table public.practical_attempts (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  practical_id text not null references public.practicals(id), content_hash text not null,
  mode text not null check (mode in ('guided','independent','assessment')), status text not null default 'in_progress' check (status in ('in_progress','submitted')),
  responses jsonb not null default '{}', results jsonb, hints_used int not null default 0 check (hints_used >= 0),
  points_earned numeric(8,2), points_possible numeric(8,2), started_at timestamptz not null default now(), updated_at timestamptz not null default now(), submitted_at timestamptz
);
create index on public.practical_attempts (user_id, started_at desc);

create table public.user_flashcards (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  objective_id text references public.objectives(id), front text not null check (length(front) between 1 and 4000), back text not null check (length(back) between 1 and 4000),
  tags text[] not null default '{}', created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
-- card_key is 'c:<flashcards.id>' for library cards or 'u:<user_flashcards.id>' for personal ones.
create table public.flashcard_schedules (
  user_id uuid not null references auth.users(id) on delete cascade, card_key text not null check (card_key ~ '^[cu]:'),
  due_at timestamptz not null, state jsonb not null, reps int not null default 0, lapses int not null default 0,
  suspended boolean not null default false, updated_at timestamptz not null default now(), primary key (user_id, card_key)
);
create index on public.flashcard_schedules (user_id, due_at);
create table public.flashcard_reviews (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, card_key text not null,
  rating int not null check (rating between 1 and 4), state_before jsonb, state_after jsonb not null, reviewed_at timestamptz not null default now()
);
create index on public.flashcard_reviews (user_id, reviewed_at desc);

create table public.bookmarks (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('lesson','question','practical','acronym')), ref text not null, anchor text not null default '', label text not null,
  created_at timestamptz not null default now(), unique (user_id, kind, ref, anchor)
);
create table public.notes (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text references public.lessons(id), anchor text, body text not null check (length(body) between 1 and 20000),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.highlights (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null references public.lessons(id), anchor text not null, quote text not null check (length(quote) between 1 and 2000),
  color text not null default 'amber', created_at timestamptz not null default now()
);
create table public.teach_backs (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null references public.lessons(id), prompt_id text not null, body text not null check (length(body) between 1 and 20000),
  checklist jsonb not null default '{}', created_at timestamptz not null default now()
);
create table public.content_reports (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('lesson','question','practical','flashcard','acronym')), content_id text not null,
  reason text not null, detail text not null default '', status text not null default 'open' check (status in ('open','accepted','rejected','fixed')), created_at timestamptz not null default now()
);

-- Entities for phases that are not built yet (see DEVELOPMENT_ROADMAP.md). Created now so later releases only add data.
create table public.study_plans (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  exam_date date, settings jsonb not null default '{}', schedule jsonb not null default '[]', created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.daily_goals (
  user_id uuid not null references auth.users(id) on delete cascade, day date not null, target_minutes int not null, completed_minutes int not null default 0, primary key (user_id, day)
);
create table public.achievements (
  user_id uuid not null references auth.users(id) on delete cascade, code text not null, earned_at timestamptz not null default now(), primary key (user_id, code)
);
create table public.tutor_conversations (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '', context jsonb not null default '{}', created_at timestamptz not null default now(), unique (id, user_id)
);
create table public.tutor_messages (
  id uuid primary key default gen_random_uuid(), conversation_id uuid not null, user_id uuid not null,
  role text not null check (role in ('user','assistant')), body text not null, input_tokens int, output_tokens int, created_at timestamptz not null default now(),
  foreign key (conversation_id, user_id) references public.tutor_conversations(id, user_id) on delete cascade
);

-- The single list of user-owned tables, parents before children. Policies, export, restore and reset all read it.
create function public.user_tables() returns text[] language sql immutable set search_path = '' as $$
  select array['profiles','user_preferences','lesson_progress','study_sessions','exam_attempts','exam_items','question_attempts','mistake_resolutions',
    'practical_attempts','user_flashcards','flashcard_schedules','flashcard_reviews','bookmarks','notes','highlights','teach_backs','content_reports',
    'study_plans','daily_goals','achievements','tutor_conversations','tutor_messages'] $$;

do $$ declare t text; begin
  foreach t in array public.user_tables() loop
    execute format('alter table public.%I alter column user_id set default auth.uid()', t);  -- the caller owns what the caller inserts
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('create policy "owner only" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
-- History is append-only for the user; only reset_progress() (below) removes it.
revoke update, delete on public.question_attempts, public.flashcard_reviews from authenticated;
-- Exam grading and timing columns are written only by the functions below.
revoke insert, update, delete on public.exam_attempts, public.exam_items from authenticated;
grant update (current_position) on public.exam_attempts to authenticated;
grant update (response, flagged, confidence, ms_spent, answered_at) on public.exam_items to authenticated;
