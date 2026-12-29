-- Who can sign in, and what each role reads. Enforced here, not in the site.

-- Sign-in accounts --------------------------------------------------------

-- An auth account may exist only for a listed, active email.
create function private.reject_unlisted_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.users where email = lower(new.email) and is_active) then
    raise exception 'This email address has not been invited';
  end if;
  return new;
end $$;
create trigger reject_unlisted_email before insert or update of email on auth.users
  for each row execute function private.reject_unlisted_email();

-- users.auth_user_id always follows the confirmed auth account for that email.
-- Changing the email therefore cuts off the previous account.
create function private.derive_auth_user_id() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.auth_user_id := (
    select a.id from auth.users a
    where lower(a.email) = new.email and a.email_confirmed_at is not null
    order by a.created_at limit 1
  );
  return new;
end $$;
create trigger derive_auth_user_id before insert or update on public.users
  for each row execute function private.derive_auth_user_id();

create function private.relink_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.users set email = email
  where email = lower(new.email) or auth_user_id = new.id;
  return null;
end $$;
create trigger relink_user after insert or update of email, email_confirmed_at on auth.users
  for each row execute function private.relink_user();

-- Role and visibility -----------------------------------------------------

-- Null for anyone unlisted or inactive.
create function private.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.users where auth_user_id = (select auth.uid()) and is_active
$$;

-- Ids a family user may see: companies, buildings, businesses, and the people
-- whose holdings they may see (their own branch). Empty for every other role.
--
-- Each thing collects a key from every route that leads to it:
--   'open'    from the viewer's branch, a restricted company they hold rights
--             in, or an unrestricted company with no recorded owner;
--   a branch  from another branch's people, or a restricted company the viewer
--             has no rights in.
-- A thing whose routes all come from one other branch is private to it.
-- A person with no branch recorded is treated as someone else's.
create function private.visible_ids() returns uuid[]
language sql stable security definer set search_path = '' as $$
  with recursive me as (
    select u.entity_id, e.family_branch
    from public.users u left join public.entities e on e.id = u.entity_id
    where u.auth_user_id = (select auth.uid()) and u.is_active and u.role = 'family'
  ),
  links as (
    select owner_entity_id as src, company_id as dst, end_date from public.share_ownerships
    union all
    select owner_entity_id, coalesce(real_asset_id, business_asset_id), end_date
    from public.asset_ownerships
  ),
  -- What the viewer holds rights in today, directly or indirectly.
  held as (
    select entity_id as id from me where entity_id is not null
    union
    select l.dst from held h join links l on l.src = h.id where l.end_date is null
  ),
  places as (
    select business_asset_id, real_asset_id from public.business_locations where end_date is null
  ),
  edges as (
    select src, dst from links where end_date is null
    -- Something sold keeps the visibility of its past owners.
    union
    select l.src, l.dst from links l
    where not exists (select 1 from links c where c.dst = l.dst and c.end_date is null)
    -- With no recorded owner, a building follows its business and vice versa.
    union
    select p.business_asset_id, p.real_asset_id from places p
    where not exists (select 1 from links l where l.dst = p.real_asset_id)
    union
    select p.real_asset_id, p.business_asset_id from places p
    where not exists (select 1 from links l where l.dst = p.business_asset_id)
  ),
  people as (
    select e.id, e.family_branch,
      coalesce(e.id = me.entity_id or e.family_branch = me.family_branch, false) as is_mine
    from public.entities e cross join me where e.entity_type = 'person'
  ),
  keys as (
    select id as node, case when is_mine then 'open' else 'b:' || coalesce(family_branch, id::text) end as key
    from people
    union
    select e.id, case
      when not e.is_restricted or e.id in (select id from held) then 'open'
      else 'b:' || coalesce(e.family_branch, e.id::text) end
    from public.entities e
    where e.entity_type = 'company'
      and (e.is_restricted or not exists (select 1 from edges x where x.dst = e.id))
    union
    select x.dst, k.key
    from keys k join edges x on x.src = k.node
    where not exists (select 1 from public.entities r where r.id = x.dst and r.is_restricted)
  ),
  things as (
    select id from public.entities where entity_type = 'company'
    union all select id from public.real_assets
    union all select id from public.business_assets
  ),
  open_things as (
    select t.id from things t left join keys k on k.node = t.id
    group by t.id
    having count(k.key) = 0 or bool_or(k.key = 'open')
      -- Two branches share it, so it belongs to neither alone.
      or count(distinct k.key) > 1
  )
  select coalesce(array_agg(v.id), '{}') from (
    select id from open_things union all select id from people where is_mine
  ) v
  where exists (select 1 from me)
$$;

-- Policies ----------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['entities', 'share_ownerships', 'real_assets', 'business_assets',
    'asset_ownerships', 'business_locations', 'hotels', 'leases', 'financials', 'valuations',
    'documents', 'users']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format($p$create policy admin_all on public.%I for all to authenticated
      using ((select private.my_role()) = 'admin')
      with check ((select private.my_role()) = 'admin')$p$, t);
  end loop;
end $$;

-- People's names are visible to all family users; their holdings are not.
create policy family_read on public.entities for select to authenticated using (
  (select private.my_role()) = 'family'
  and (entity_type = 'person' or id = any ((select private.visible_ids())::uuid[])));

create policy family_read on public.share_ownerships for select to authenticated using (
  owner_entity_id = any ((select private.visible_ids())::uuid[])
  and company_id = any ((select private.visible_ids())::uuid[]));

create policy family_read on public.real_assets for select to authenticated using (
  id = any ((select private.visible_ids())::uuid[]));

create policy family_read on public.business_assets for select to authenticated using (
  id = any ((select private.visible_ids())::uuid[]));

create policy family_read on public.asset_ownerships for select to authenticated using (
  owner_entity_id = any ((select private.visible_ids())::uuid[])
  and coalesce(real_asset_id, business_asset_id) = any ((select private.visible_ids())::uuid[]));

create policy family_read on public.business_locations for select to authenticated using (
  business_asset_id = any ((select private.visible_ids())::uuid[])
  and real_asset_id = any ((select private.visible_ids())::uuid[]));

create policy family_read on public.hotels for select to authenticated using (
  business_asset_id = any ((select private.visible_ids())::uuid[]));

create policy family_read on public.leases for select to authenticated using (
  coalesce(real_asset_id, business_asset_id) = any ((select private.visible_ids())::uuid[])
  and (landlord_entity_id is null or landlord_entity_id = any ((select private.visible_ids())::uuid[]))
  and (tenant_entity_id is null or tenant_entity_id = any ((select private.visible_ids())::uuid[])));

create policy family_read on public.financials for select to authenticated using (
  coalesce(entity_id, business_asset_id) = any ((select private.visible_ids())::uuid[]));

create policy family_read on public.valuations for select to authenticated using (
  coalesce(company_id, real_asset_id, business_asset_id) = any ((select private.visible_ids())::uuid[]));

-- A document with no entity stays admin-only.
create policy family_read on public.documents for select to authenticated using (
  entity_id = any ((select private.visible_ids())::uuid[]));

create policy own_row on public.users for select to authenticated using (
  auth_user_id = (select auth.uid()) and (select private.my_role()) = 'family');

-- Grants ------------------------------------------------------------------

grant usage on schema public to authenticated, service_role;
-- For the invitation Edge Function only.
grant select, insert, update on public.users to service_role;

revoke all on all functions in schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.my_role(), private.visible_ids() to authenticated;
