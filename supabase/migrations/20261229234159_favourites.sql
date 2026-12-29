-- Each user's favourite entities. Display only: places they own, directly or not, are gold on
-- that user's map. Nobody reads or changes another user's list from the app.

create function private.my_user_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.users where auth_user_id = (select auth.uid()) and is_active and role in ('admin', 'family')
$$;

-- Its own id, not the pair, as the key: with the pair, the API would see a second link between
-- users and entities, and refuse the query that opens every page.
create table public.favourite_entities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default private.my_user_id() references public.users on delete cascade,
  entity_id uuid not null references public.entities on delete cascade,
  unique (user_id, entity_id)
);
create index on public.favourite_entities (entity_id);

alter table public.favourite_entities enable row level security;
revoke all on public.favourite_entities from public, anon, authenticated;
grant select, insert, delete on public.favourite_entities to authenticated;

create policy own_list_read on public.favourite_entities for select to authenticated using (
  user_id = (select private.my_user_id()));
create policy own_list_remove on public.favourite_entities for delete to authenticated using (
  user_id = (select private.my_user_id()));
-- Only an entity this user may see: the inner query follows the access rules of entities.
create policy own_list_add on public.favourite_entities for insert to authenticated with check (
  user_id = (select private.my_user_id())
  and exists (select 1 from public.entities e where e.id = entity_id));

revoke all on function private.my_user_id() from public, anon, authenticated;
grant execute on function private.my_user_id() to authenticated;
