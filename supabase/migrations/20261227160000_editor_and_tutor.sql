-- Content editor: corrections made in the app, on top of the content in Git. Git stays the main copy; corrections can be exported into it.
-- `source` is text on purpose: jsonb would reorder keys, and the content hash depends on their order.
create table public.content_corrections (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('lesson','question','practical','flashcard','acronym')),
  content_id text not null check (content_id ~ '^[a-z0-9.-]{1,120}$'),
  objective text not null default '' check (length(objective) <= 10),
  source text not null check (length(source) between 2 and 200000),
  note text not null default '' check (length(note) <= 2000),
  origin text not null default 'edit' check (origin in ('edit','import','ai')),
  status text not null default 'draft' check (status in ('draft','live','replaced','withdrawn')),
  hidden boolean not null default false,
  base_hash text, content_hash text,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), published_at timestamptz, ended_at timestamptz
);
create unique index content_corrections_one_draft on public.content_corrections (kind, content_id) where status = 'draft';
create unique index content_corrections_one_live on public.content_corrections (kind, content_id) where status = 'live';
create index content_corrections_by_author on public.content_corrections (created_by);
alter table public.content_corrections enable row level security;
revoke all on public.content_corrections from anon, authenticated;
grant select, insert, update, delete on public.content_corrections to authenticated;
grant all on public.content_corrections to service_role;
-- Only drafts can be written directly. What is live, or was live, changes only through the functions below, so the history stays whole.
create policy "the owner reads corrections" on public.content_corrections for select to authenticated using ((select public.is_owner()));
create policy "the owner writes drafts" on public.content_corrections for insert to authenticated with check ((select public.is_owner()) and status = 'draft');
create policy "the owner changes drafts" on public.content_corrections for update to authenticated using ((select public.is_owner()) and status = 'draft') with check ((select public.is_owner()) and status = 'draft');
create policy "the owner deletes drafts" on public.content_corrections for delete to authenticated using ((select public.is_owner()) and status = 'draft');

-- Every signed-in user needs the corrected content, so this returns it to all of them. Drafts and notes stay with the owner.
-- The app asks on every request and sends the version it already has, so the answer is nearly always just that version.
create function public.live_corrections(p_known text default null) returns json language plpgsql stable security definer set search_path = '' as $$
declare v text;
begin
  if (select auth.uid()) is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select coalesce(md5(string_agg(id::text || content_hash || hidden::text, ',' order by id)), 'none') into v from public.content_corrections where status = 'live';
  if v = p_known then return json_build_object('version', v); end if;
  return json_build_object('version', v, 'items', (select coalesce(json_agg(json_build_object('id', id, 'kind', kind, 'content_id', content_id, 'objective', objective, 'source', source, 'hidden', hidden, 'content_hash', content_hash, 'base_hash', base_hash) order by published_at), '[]'::json)
    from public.content_corrections where status = 'live'));
end $$;

create function public.publish_correction(p_id uuid, p_content_hash text, p_base_hash text, p_hidden boolean default false) returns void language plpgsql security definer set search_path = '' as $$
declare c public.content_corrections;
begin
  if not public.is_owner() then raise exception 'only the owner can publish content' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(703);
  select * into c from public.content_corrections where id = p_id and status = 'draft' for update;
  if not found then raise exception 'this draft no longer exists' using errcode = 'P0002'; end if;
  update public.content_corrections set status = 'replaced', ended_at = clock_timestamp() where kind = c.kind and content_id = c.content_id and status = 'live';
  update public.content_corrections set status = 'live', content_hash = p_content_hash, base_hash = p_base_hash, hidden = p_hidden, published_at = clock_timestamp(), updated_at = clock_timestamp() where id = p_id;
  update public.content_reports set status = 'fixed' where kind = c.kind and content_id = c.content_id and status = 'open';
end $$;

-- Ends a correction, so the version that came with the app shows again. An item that exists only as a correction has no such version: hide it instead.
create function public.end_correction(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'only the owner can change content' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(703);
  update public.content_corrections set status = 'withdrawn', ended_at = clock_timestamp() where id = p_id and status = 'live' and base_hash is not null;
  if not found then raise exception 'this correction is not live, or the item exists only here' using errcode = 'P0002'; end if;
end $$;

-- Reports from everybody, without saying who wrote them.
create function public.reports_to_review() returns table (id uuid, kind text, content_id text, reason text, detail text, created_at timestamptz) language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'only the owner can review reports' using errcode = '42501'; end if;
  return query select r.id, r.kind, r.content_id, r.reason, r.detail, r.created_at from public.content_reports r where r.status = 'open' order by r.created_at limit 200;
end $$;
create function public.resolve_report(p_id uuid, p_status text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'only the owner can review reports' using errcode = '42501'; end if;
  if p_status not in ('fixed','rejected') then raise exception 'unknown status'; end if;
  update public.content_reports set status = p_status where id = p_id and status = 'open';
end $$;

-- AI tutor: what every request cost. Kept apart from the conversations, so deleting a conversation or resetting progress cannot reset the spending limit.
create table public.tutor_usage (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, at timestamptz not null default now(),
  feature text not null, model text not null, input_tokens int not null default 0, output_tokens int not null default 0,
  cost_micros bigint not null check (cost_micros >= 0), settled boolean not null default false
);
create index tutor_usage_by_user_and_time on public.tutor_usage (user_id, at desc);
alter table public.tutor_usage enable row level security;
revoke all on public.tutor_usage from anon, authenticated;
grant select on public.tutor_usage to authenticated;
grant all on public.tutor_usage to service_role;
create policy "own usage" on public.tutor_usage for select to authenticated using (user_id = (select auth.uid()));

-- The user can see and export the usage, but only the functions below write it.
create or replace function public.user_tables() returns text[] language sql immutable set search_path = '' as $$
  select array['profiles','user_preferences','lesson_progress','study_sessions','exam_attempts','exam_items','question_attempts','mistake_resolutions',
    'practical_attempts','user_flashcards','flashcard_schedules','flashcard_reviews','bookmarks','notes','highlights','teach_backs','content_reports',
    'study_plans','daily_goals','achievements','tutor_conversations','tutor_messages','tutor_usage'] $$;

-- Books the highest possible cost before the request goes out. The real cost replaces it afterwards. If the answer never comes back, the booking stays, so the limit errs on the safe side.
-- Only the owner, because the owner pays.
create function public.tutor_reserve(p_feature text, p_model text, p_cost_micros bigint, p_per_minute int, p_per_day int, p_month_micros bigint) returns json language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_spent bigint; v_id uuid;
begin
  if not public.is_owner() then raise exception 'only the owner can use the tutor' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(704);
  if (select count(*) from public.tutor_usage where user_id = v_uid and at > now() - interval '1 minute') >= p_per_minute then return json_build_object('refused', 'minute'); end if;
  if (select count(*) from public.tutor_usage where user_id = v_uid and at > now() - interval '24 hours') >= p_per_day then return json_build_object('refused', 'day'); end if;
  select coalesce(sum(cost_micros), 0) into v_spent from public.tutor_usage where at >= date_trunc('month', now());
  if v_spent + greatest(p_cost_micros, 0) > p_month_micros then return json_build_object('refused', 'month', 'spent', v_spent); end if;
  insert into public.tutor_usage (user_id, feature, model, cost_micros) values (v_uid, left(p_feature, 60), left(p_model, 80), greatest(p_cost_micros, 0)) returning id into v_id;
  return json_build_object('id', v_id, 'spent', v_spent);
end $$;
create function public.tutor_settle(p_id uuid, p_input int, p_output int, p_cost_micros bigint) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'only the owner can use the tutor' using errcode = '42501'; end if;
  update public.tutor_usage set input_tokens = greatest(p_input, 0), output_tokens = greatest(p_output, 0), cost_micros = greatest(p_cost_micros, 0), settled = true where id = p_id and user_id = (select auth.uid()) and not settled;
end $$;

revoke execute on function public.live_corrections(text), public.publish_correction(uuid, text, text, boolean), public.end_correction(uuid), public.reports_to_review(), public.resolve_report(uuid, text),
  public.tutor_reserve(text, text, bigint, int, int, bigint), public.tutor_settle(uuid, int, int, bigint) from public, anon, authenticated;
grant execute on function public.live_corrections(text), public.publish_correction(uuid, text, text, boolean), public.end_correction(uuid), public.reports_to_review(), public.resolve_report(uuid, text),
  public.tutor_reserve(text, text, bigint, int, int, bigint), public.tutor_settle(uuid, int, int, bigint) to authenticated;
