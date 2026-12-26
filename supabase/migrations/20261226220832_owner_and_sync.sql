-- Private by default, enforced in the database: the first account becomes the owner, and after that nobody
-- can register unless the owner has added their email to private.allowed_emails.
create schema private;
revoke all on schema private from public, anon, authenticated;
create table private.owners (user_id uuid primary key references auth.users(id) on delete cascade);
create table private.allowed_emails (email text primary key check (email = lower(email)));

create function private.guard_signup() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(701);   -- two simultaneous first sign-ups cannot both become owner
  if exists (select 1 from private.owners) and not exists (select 1 from private.allowed_emails where email = lower(new.email)) then
    raise exception 'registration is closed' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_signup before insert on auth.users for each row execute function private.guard_signup();

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id, display_name) values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(coalesce(new.email, ''), '@', 1)));
  insert into public.user_preferences (user_id) values (new.id);
  if not exists (select 1 from private.owners) then insert into private.owners (user_id) values (new.id); end if;
  return new;
end $$;

create function public.is_owner() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.owners where user_id = (select auth.uid())) $$;
-- Tells the sign-in page whether first-run setup is still open. Reveals one bit and nothing about anybody.
create function public.setup_open() returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from private.owners) $$;

-- Content sync. The app calls this with the owner's own session after a deployment, so no service-role key is needed anywhere.
-- Rows are matched by primary key and updated in place: attempts, notes and schedules keep pointing at the same ids.
create function public.sync_content(p_hash text, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare t text; pk text; sets text; cols text;
begin
  if not public.is_owner() then raise exception 'only the owner can publish content' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(702);
  if p_hash is not distinct from (select content_hash from public.content_releases order by id desc limit 1) then return; end if;
  -- Retire, never delete, anything a user's history may refer to.
  update public.lessons set retired = true; update public.questions set retired = true; update public.practicals set retired = true; update public.flashcards set retired = true;
  foreach t in array array['exam_versions','domains','objectives','topics','source_references','lessons','lesson_sections','lesson_topics','lesson_references',
    'content_revisions','questions','question_choices','question_topics','question_answer_keys','question_explanations','practicals','practical_topics','practical_scoring','flashcards'] loop
    if jsonb_typeof(p->t) is distinct from 'array' then continue; end if;
    select string_agg(quote_ident(a.attname), ',') into pk from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey) where i.indrelid = format('public.%I', t)::regclass and i.indisprimary;
    select string_agg(quote_ident(k), ',') into cols from jsonb_object_keys(p->t->0) k;
    if cols is null then continue; end if;
    select string_agg(format('%1$I = excluded.%1$I', k), ',') into sets from jsonb_object_keys(p->t->0) k where not (k = any (string_to_array(replace(pk, '"', ''), ',')));
    -- Pure link and part tables mirror the release exactly.
    if t in ('lesson_sections','lesson_topics','lesson_references','question_choices','question_topics','practical_topics','practical_scoring') then
      execute format('delete from public.%1$I x where not exists (select 1 from jsonb_populate_recordset(null::public.%1$I, $1) n where (%2$s) = (%3$s))', t,
        (select string_agg('x.' || c, ',') from unnest(string_to_array(pk, ',')) c), (select string_agg('n.' || c, ',') from unnest(string_to_array(pk, ',')) c)) using p->t;
    end if;
    execute format('insert into public.%1$I (%2$s) select %2$s from jsonb_populate_recordset(null::public.%1$I, $1) on conflict (%3$s) do %4$s', t, cols, pk,
      case when sets is null then 'nothing' else 'update set ' || sets end) using p->t;
  end loop;
  insert into public.content_releases (content_hash) values (p_hash);
end $$;

revoke execute on function public.is_owner(), public.setup_open(), public.sync_content(text, jsonb) from public, anon, authenticated;
grant execute on function public.is_owner(), public.sync_content(text, jsonb) to authenticated;
grant execute on function public.setup_open() to anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
