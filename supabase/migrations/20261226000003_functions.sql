-- Server-side rules that must hold no matter which client is talking to the database.

-- New account -> profile and preferences rows.
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id, display_name) values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(coalesce(new.email, ''), '@', 1)));
  insert into public.user_preferences (user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- The database clock owns exam time: refreshing, changing the device clock or switching browser cannot move the deadline.
create function public.start_exam(p_mode text, p_title text, p_minutes int, p_config jsonb, p_content_hash text, p_items jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_id uuid;
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if jsonb_array_length(p_items) not between 1 and 200 then raise exception 'an exam needs 1-200 items'; end if;
  insert into public.exam_attempts (user_id, mode, title, minutes, config, content_hash, started_at, expires_at)
  values (v_uid, p_mode, p_title, p_minutes, coalesce(p_config, '{}'), p_content_hash, now(), now() + make_interval(mins => p_minutes)) returning id into v_id;
  insert into public.exam_items (attempt_id, user_id, position, item_kind, question_id, practical_id, content_hash, choice_order, points_possible)
  select v_id, v_uid, i.position, i.item_kind, i.question_id, i.practical_id, i.content_hash, coalesce(i.choice_order, '{}'), coalesce(i.points_possible, 1)
  from jsonb_to_recordset(p_items) as i(position int, item_kind text, question_id text, practical_id text, content_hash text, choice_order text[], points_possible numeric);
  return v_id;
end $$;

-- Answers are accepted only while the attempt is open and before the deadline (5 s of network grace).
create function public.guard_exam_item() returns trigger language plpgsql security definer set search_path = '' as $$
declare a public.exam_attempts;
begin
  if current_setting('app.internal', true) = 'on' then return new; end if;
  select * into a from public.exam_attempts where id = new.attempt_id;
  if a.status <> 'in_progress' then raise exception 'exam already submitted' using errcode = 'P0001'; end if;
  if a.expires_at is not null and now() > a.expires_at + interval '5 seconds' then raise exception 'exam time expired' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger exam_item_guard before update on public.exam_items for each row execute function public.guard_exam_item();

-- Atomic submission: item scores, the evidence rows and the attempt total land together or not at all. Safe to call twice.
create function public.finalize_exam(p_attempt uuid, p_results jsonb) returns public.exam_attempts
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); a public.exam_attempts;
begin
  select * into a from public.exam_attempts where id = p_attempt and user_id = v_uid for update;
  if not found then raise exception 'exam not found' using errcode = 'P0002'; end if;
  if a.status = 'submitted' then return a; end if;
  perform set_config('app.internal', 'on', true);
  update public.exam_items i set points_earned = least(greatest(r.points, 0), i.points_possible)
  from jsonb_to_recordset(p_results) as r(position int, points numeric) where i.attempt_id = p_attempt and i.position = r.position;
  insert into public.question_attempts (user_id, question_id, content_hash, exam_attempt_id, selected, is_correct, confidence, ms_spent, answered_at)
  select v_uid, i.question_id, i.content_hash, p_attempt, array(select jsonb_array_elements_text(i.response)), i.points_earned = i.points_possible, i.confidence, i.ms_spent, coalesce(i.answered_at, now())
  from public.exam_items i where i.attempt_id = p_attempt and i.item_kind = 'question' and jsonb_typeof(i.response) = 'array' and jsonb_array_length(i.response) > 0;
  update public.exam_attempts set status = 'submitted', submitted_at = least(now(), coalesce(expires_at, now())),
    points_earned = (select coalesce(sum(points_earned), 0) from public.exam_items where attempt_id = p_attempt),
    points_possible = (select sum(points_possible) from public.exam_items where attempt_id = p_attempt)
  where id = p_attempt returning * into a;
  perform set_config('app.internal', 'off', true);
  return a;
end $$;

-- Review + reschedule in one transaction. p_expected_reps rejects a stale device instead of overwriting newer progress.
create function public.record_flashcard_review(p_card_key text, p_rating int, p_state jsonb, p_due timestamptz, p_expected_reps int) returns int
language plpgsql security invoker set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); s public.flashcard_schedules;
begin
  select * into s from public.flashcard_schedules where user_id = v_uid and card_key = p_card_key for update;
  if coalesce(s.reps, 0) <> p_expected_reps then raise exception 'stale review: this card was already reviewed elsewhere' using errcode = '40001'; end if;
  insert into public.flashcard_reviews (user_id, card_key, rating, state_before, state_after) values (v_uid, p_card_key, p_rating, s.state, p_state);
  insert into public.flashcard_schedules (user_id, card_key, due_at, state, reps, lapses) values (v_uid, p_card_key, p_due, p_state, 1, coalesce((p_state->>'lapses')::int, 0))
  on conflict (user_id, card_key) do update set due_at = excluded.due_at, state = excluded.state, reps = public.flashcard_schedules.reps + 1, lapses = excluded.lapses, updated_at = now();
  return p_expected_reps + 1;
end $$;

create function public.touch_lesson(p_lesson text, p_anchor text, p_seconds int, p_read boolean) returns void
language plpgsql security invoker set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_sec int := least(greatest(coalesce(p_seconds, 0), 0), 120);
begin
  insert into public.lesson_progress (user_id, lesson_id, last_anchor, seconds, sections_read)
  values (v_uid, p_lesson, p_anchor, v_sec, case when p_read then array[p_anchor] else '{}' end)
  on conflict (user_id, lesson_id) do update set last_anchor = coalesce(excluded.last_anchor, public.lesson_progress.last_anchor),
    seconds = public.lesson_progress.seconds + v_sec, updated_at = now(),
    sections_read = case when p_read and not (p_anchor = any (public.lesson_progress.sections_read)) then public.lesson_progress.sections_read || p_anchor else public.lesson_progress.sections_read end;
  update public.lesson_progress lp set finished_at = now() where lp.user_id = v_uid and lp.lesson_id = p_lesson and lp.finished_at is null
    and not exists (select 1 from public.lesson_sections s where s.lesson_id = p_lesson and not (s.anchor = any (lp.sections_read)));
end $$;

-- Adds time to the current session, or opens a new one after a 10 minute gap. Each heartbeat is capped at 2 minutes.
create function public.log_study(p_activity text, p_ref text, p_seconds int) returns void
language plpgsql security invoker set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_sec int := least(greatest(coalesce(p_seconds, 0), 0), 120); v_id uuid;
begin
  select id into v_id from public.study_sessions where user_id = v_uid and activity = p_activity and ref is not distinct from p_ref
    and last_seen_at > now() - interval '10 minutes' order by last_seen_at desc limit 1;
  if v_id is null then insert into public.study_sessions (user_id, activity, ref, seconds) values (v_uid, p_activity, p_ref, v_sec);
  else update public.study_sessions set seconds = seconds + v_sec, last_seen_at = now() where id = v_id; end if;
end $$;

create function public.export_my_data() returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare t text; r jsonb; out jsonb := '{}';
begin
  foreach t in array public.user_tables() loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from public.%I x where x.user_id = (select auth.uid())', t) into r;
    out := out || jsonb_build_object(t, r);
  end loop;
  return out;
end $$;

-- Adds back rows that are missing; never overwrites a row that already exists. Ownership is always forced to the caller.
create function public.restore_my_data(p_data jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare t text; v_uid uuid := (select auth.uid()); n int; out jsonb := '{}';
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  perform set_config('app.internal', 'on', true);
  foreach t in array public.user_tables() loop
    if jsonb_typeof(p_data->t) = 'array' then
      execute format('insert into public.%1$I select (jsonb_populate_record(null::public.%1$I, e || jsonb_build_object(''user_id'', $2))).* from jsonb_array_elements($1) e on conflict do nothing', t)
        using p_data->t, v_uid;
      get diagnostics n = row_count; out := out || jsonb_build_object(t, n);
    end if;
  end loop;
  perform set_config('app.internal', 'off', true);
  return out;
end $$;

-- Notes, bookmarks, highlights and personal cards are the user's own writing, so a progress reset keeps them.
create function public.reset_progress(p_confirm text) returns void language plpgsql security definer set search_path = '' as $$
declare t text; v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_confirm is distinct from 'RESET MY PROGRESS' then raise exception 'confirmation phrase does not match'; end if;
  foreach t in array array['question_attempts','exam_items','exam_attempts','mistake_resolutions','practical_attempts','flashcard_reviews','flashcard_schedules',
    'lesson_progress','study_sessions','teach_backs','daily_goals','achievements'] loop
    execute format('delete from public.%I where user_id = $1', t) using v_uid;
  end loop;
end $$;

create function public.delete_my_account(p_confirm text) returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_confirm is distinct from 'DELETE MY ACCOUNT' then raise exception 'confirmation phrase does not match'; end if;
  delete from auth.users where id = v_uid;   -- cascades to every user-owned table
end $$;

do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function public.user_tables(), public.start_exam(text,text,int,jsonb,text,jsonb), public.finalize_exam(uuid,jsonb),
  public.record_flashcard_review(text,int,jsonb,timestamptz,int), public.touch_lesson(text,text,int,boolean), public.log_study(text,text,int),
  public.export_my_data(), public.restore_my_data(jsonb), public.reset_progress(text), public.delete_my_account(text) to authenticated;
