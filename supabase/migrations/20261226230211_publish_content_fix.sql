-- Publishing failed on hosted Supabase with 'UPDATE requires a WHERE clause', so no content and no progress was stored.
-- The time limit: API requests get 8 seconds, which will be too short for the finished content. PostgREST applies
-- a function's own statement_timeout to the request.
create or replace function public.sync_content(p_hash text, p jsonb) returns void language plpgsql security definer set search_path = '' set statement_timeout = '60s' as $$
declare t text; pk text; sets text; cols text;
begin
  if not public.is_owner() then raise exception 'only the owner can publish content' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(702);
  if p_hash is not distinct from (select content_hash from public.content_releases order by id desc limit 1) then return; end if;
  -- Retire, never delete, anything a user's history may refer to.
  -- Hosted Supabase refuses an UPDATE without WHERE in API requests (safeupdate), also inside functions.
  update public.lessons set retired = true where not retired; update public.questions set retired = true where not retired;
  update public.practicals set retired = true where not retired; update public.flashcards set retired = true where not retired;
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
