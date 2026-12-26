-- The roles and default privileges a hosted Supabase project already has.
create role anon nologin noinherit; create role authenticated nologin noinherit; create role service_role nologin noinherit bypassrls;
create role authenticator login noinherit; grant anon, authenticated, service_role to authenticator;
-- The same limits as on the hosted platform (pg_db_role_setting, checked 2026-12-26). up.sh adds safeupdate.
alter role anon set statement_timeout = '3s'; alter role authenticated set statement_timeout = '8s';
alter role authenticator set statement_timeout = '8s'; alter role authenticator set lock_timeout = '8s';
create role supabase_auth_admin login createrole noinherit; create schema auth authorization supabase_auth_admin;
alter role supabase_auth_admin set search_path = auth; grant create on database postgres to supabase_auth_admin;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
grant usage on schema auth to anon, authenticated, service_role, postgres;
