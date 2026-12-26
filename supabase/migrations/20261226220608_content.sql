-- Security+ Academy: curriculum and content tables.
-- The Git repository is the authoring source of truth; scripts/sync-content.ts upserts it here with the
-- service role. Signed-in users may read teaching content. Answer keys have NO read policy at all.

create table public.exam_versions (
  code text primary key, title text not null, version text not null, source_sha256 text not null,
  max_questions int not null, minutes int not null, is_active boolean not null default true
);
create table public.domains (
  id text primary key, exam_code text not null references public.exam_versions(code),
  title text not null, weight_percent int not null check (weight_percent between 1 and 100), pdf_page int not null
);
create table public.objectives (
  id text primary key, domain_id text not null references public.domains(id), title text not null, pdf_page int not null
);
-- Topics and subtopics are one self-referencing tree, exactly as nested in the PDF.
create table public.topics (
  id text primary key, objective_id text not null references public.objectives(id),
  parent_id text references public.topics(id), number text not null unique, title text not null,
  official_text text not null, depth int not null check (depth between 1 and 4), pdf_page int not null
);
create index on public.topics (objective_id);
create index on public.topics (parent_id);

create table public.content_releases (
  id bigint generated always as identity primary key, content_hash text not null, synced_at timestamptz not null default now()
);
create table public.source_references (
  id text primary key, title text not null, publisher text not null, url text not null, published text,
  verification text not null check (verification in ('verified','unverified')), verified_on date
);

create table public.lessons (
  id text primary key, objective_id text not null references public.objectives(id), title text not null,
  position int not null, minutes int not null, status text not null check (status in ('drafted','implemented','validated','requires_revision','complete')),
  revision int not null default 1, content_hash text not null, markdown text not null, retired boolean not null default false
);
create table public.lesson_sections (
  lesson_id text not null references public.lessons(id) on delete cascade, anchor text not null, title text not null, position int not null,
  primary key (lesson_id, anchor)
);
create table public.lesson_topics (
  lesson_id text not null references public.lessons(id) on delete cascade, topic_id text not null references public.topics(id), anchor text not null,
  primary key (lesson_id, topic_id)
);
create table public.lesson_references (
  lesson_id text not null references public.lessons(id) on delete cascade, reference_id text not null references public.source_references(id),
  primary key (lesson_id, reference_id)
);
-- Every published revision of anything, so a correction never erases what an earlier attempt was graded against.
create table public.content_revisions (
  kind text not null check (kind in ('lesson','question','practical','flashcard')), content_id text not null, content_hash text not null,
  body jsonb not null, created_at timestamptz not null default now(),
  primary key (kind, content_id, content_hash)
);

create table public.questions (
  id text primary key, objective_id text not null references public.objectives(id),
  kind text not null check (kind in ('single','multi')), style text not null, difficulty int not null check (difficulty between 1 and 4),
  scenario text, stem text not null, select_count int not null default 1, seconds int not null, misconception text,
  review_status text not null, content_hash text not null, retired boolean not null default false
);
create table public.question_choices (
  question_id text not null references public.questions(id) on delete cascade, id text not null, body text not null,
  primary key (question_id, id)
);
create table public.question_topics (
  question_id text not null references public.questions(id) on delete cascade, topic_id text not null references public.topics(id),
  primary key (question_id, topic_id)
);
-- Kept apart from questions so the key and rationale can be withheld by policy, not by convention.
create table public.question_answer_keys (
  question_id text not null, choice_id text not null, is_correct boolean not null, why text not null, tempting text, correct_when text,
  primary key (question_id, choice_id),
  foreign key (question_id, choice_id) references public.question_choices(question_id, id) on delete cascade
);
create table public.question_explanations (
  question_id text primary key references public.questions(id) on delete cascade, explanation text not null, clues jsonb not null default '[]'
);

-- PBQs and laboratories share one engine: a scenario plus independently graded tasks.
create table public.practicals (
  id text primary key, kind text not null check (kind in ('pbq','lab')), objective_id text not null references public.objectives(id),
  title text not null, difficulty int not null check (difficulty between 1 and 4), minutes int not null, max_points int not null,
  content_hash text not null, retired boolean not null default false
);
create table public.practical_topics (
  practical_id text not null references public.practicals(id) on delete cascade, topic_id text not null references public.topics(id),
  primary key (practical_id, topic_id)
);
create table public.practical_scoring (
  practical_id text not null references public.practicals(id) on delete cascade, task_id text not null, points int not null, rubric jsonb not null,
  primary key (practical_id, task_id)
);
create table public.flashcards (
  id text primary key, objective_id text not null references public.objectives(id), topic_id text references public.topics(id),
  kind text not null, front text not null, back text not null, content_hash text not null, retired boolean not null default false
);
create table public.exam_templates (
  id text primary key, title text not null, mode text not null, question_count int not null, minutes int, config jsonb not null default '{}'
);

do $$ declare t text; begin
  foreach t in array array['exam_versions','domains','objectives','topics','content_releases','source_references','lessons','lesson_sections',
    'lesson_topics','lesson_references','content_revisions','questions','question_choices','question_topics','question_answer_keys',
    'question_explanations','practicals','practical_topics','practical_scoring','flashcards','exam_templates'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  -- content_revisions and practical_scoring contain keys, so they are withheld along with the answer tables.
  foreach t in array array['exam_versions','domains','objectives','topics','content_releases','source_references','lessons','lesson_sections',
    'lesson_topics','lesson_references','questions','question_choices','question_topics','practicals','practical_topics','flashcards','exam_templates'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "signed-in users read" on public.%I for select to authenticated using (true)', t);
  end loop;
end $$;
