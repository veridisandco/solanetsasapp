-- The parts of a Supabase project the migrations rely on, for a plain Postgres.
-- "postgres" on Supabase is not a superuser; app_owner plays that part here.
create role app_owner createrole;
create role anon; create role authenticated; create role service_role bypassrls;
grant anon, authenticated, service_role to app_owner;
create schema auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(), email text unique,
  email_confirmed_at timestamptz, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as
  $$ select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
grant usage on schema auth to app_owner, authenticated, service_role;
grant all on auth.users to app_owner;
grant create on database postgres to app_owner;
alter schema public owner to app_owner;
