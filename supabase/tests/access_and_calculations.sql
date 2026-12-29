-- Run by run.sh after the migrations and seed. Any failed check stops the run.
\set ON_ERROR_STOP on
\set QUIET on
create schema t; grant usage on schema t to public;
create function t.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAILED: %', label; end if;
  raise notice 'ok  %', label;
end $$;
create function t.fails(stmt text, label text) returns void language plpgsql as $$
begin
  begin execute stmt; exception when others then raise notice 'ok  % (%)', label, sqlerrm; return; end;
  raise exception 'FAILED, was accepted: %', label;
end $$;
create function t.login(mail text) returns void language sql security definer as $$
  select set_config('request.jwt.claim.sub', coalesce((select id::text from auth.users where email = mail), ''), false) $$;
create function t.p(n int) returns uuid language sql immutable as $$ select ('10000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function t.c(n int) returns uuid language sql immutable as $$ select ('20000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function t.r(n int) returns uuid language sql immutable as $$ select ('30000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function t.b(n int) returns uuid language sql immutable as $$ select ('40000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function t.eff(root uuid, target uuid, rt text default 'full_ownership') returns numeric language sql stable as $$
  select round(pct, 6) from public.effective_holdings(root) where owned_id = target and right_type = rt $$;
grant execute on all functions in schema t to public;

\echo '--- sign-in'
insert into public.users (email, role, entity_id, is_active) values
  ('gaelle@example.com', 'family', t.p(7), true), ('sans.fiche@example.com', 'family', null, true),
  ('staff@example.com', 'staff', null, true), ('inactif@example.com', 'family', t.p(6), true);
select t.fails($$insert into auth.users (email) values ('inconnu@example.com')$$, 'unlisted email gets no account');
insert into auth.users (email) values ('admin@example.com');
select t.ok((select auth_user_id is null from public.users where email = 'admin@example.com'), 'unconfirmed email is not linked');
update auth.users set email_confirmed_at = now();
insert into auth.users (email, email_confirmed_at) select email, now() from public.users where email <> 'admin@example.com';
select t.ok((select bool_and(auth_user_id is not null) from public.users), 'confirmed emails are linked');
update public.users set is_active = false where email = 'inactif@example.com';

\echo '--- constraints'
select t.fails(format('insert into public.share_ownerships (owner_entity_id, company_id) values (%L, %L)', t.c(1), t.p(1)), 'a person cannot be owned');
select t.fails(format('insert into public.users (email, role, entity_id) values (%L, %L, %L)', 'x@example.com', 'family', t.c(1)), 'a user cannot be a company');
select t.fails(format('update public.entities set entity_type = %L where id = %L', 'person', t.c(1)), 'entity type is fixed');
select t.fails(format('insert into public.asset_ownerships (owner_entity_id) values (%L)', t.c(1)), 'asset link needs an asset');
select t.fails(format('insert into public.asset_ownerships (owner_entity_id, real_asset_id, business_asset_id) values (%L, %L, %L)', t.c(1), t.r(1), t.b(1)), 'asset link cannot have two assets');
select t.fails(format('insert into public.business_locations (business_asset_id, real_asset_id) values (%L, %L)', t.b(1), t.r(1)), 'same location with empty start date twice');
select t.fails(format('insert into public.business_locations (business_asset_id, real_asset_id, is_main) values (%L, %L, true)', t.b(1), t.r(3)), 'one current main building');
select t.fails(format('insert into public.share_ownerships (owner_entity_id, company_id, number_of_shares) values (%L, %L, 1)', t.c(1), t.c(2)), 'same current shareholding twice');
select t.fails('update public.entities set is_restricted = true where entity_type = ''person''', 'only companies can be restricted');

\echo '--- calculations (as admin, against hand calculations)'
set role authenticated;
select t.login('admin@example.com');
select t.ok((select count(*) from public.entities) = 21, 'admin sees every entity');
-- 50 + 80*30 + 90*20 = 92
select t.ok(t.eff(t.c(1), t.c(4)) = 92, 'Holding in Invest = 92 %, three paths');
-- 90 + (50 + 80*30)*10 = 97.4
select t.ok(t.eff(t.c(1), t.c(3)) = 97.4, 'Holding in Patrimoine = 97.4 %, cross-holding');
-- 80*60 + 92*40 = 84.8
select t.ok(t.eff(t.c(1), t.c(6)) = 84.8, 'Holding in Port = 84.8 %, via two companies');
select t.ok(t.eff(t.c(1), t.b(1)) = 84.8, 'the hotel business is a leaf at 84.8 %');
select t.ok(t.eff(t.c(1), t.c(8)) = 32.2, 'typed percentage used when no share count: 32.2 %');
select t.ok(t.eff(t.p(1), t.c(6)) = 25.44, 'Alice full ownership in Port = 30 % x 84.8');
select t.ok(t.eff(t.p(1), t.c(6), 'usufruct') = 16.96, 'Alice usufruct shown separately = 20 % x 84.8');
-- 25 + 60*15 = 34; 34*80*50 + 60*50 = 43.6
select t.ok(t.eff(t.p(5), t.c(7)) = 43.6, 'Emma in Lac = 43.6 %, via the group and the private holding');
select t.ok(exists (select 1 from public.holding_paths(t.p(1)) where owned_id = t.r(9) and right_type = 'mixed'), 'usufruct then bare ownership is flagged mixed');
-- Known route 20*30*35 = 2.1; the direct link has no percentage.
select t.ok((select pct = 2.1 and paths = 2 and unknown_paths = 1 from public.effective_holdings(t.c(10)) where owned_id = t.c(8)), 'unknown link is reported beside the known 2.1 %, not counted as 0');
select t.ok(not exists (select 1 from public.holding_paths(t.c(1)) where cardinality(path) <> (select count(distinct x) from unnest(path) x)), 'no path revisits an entity');
select t.ok((select usufruct_total = 100 and bare_total = 100 and not is_over_100 from public.ownership_totals where owned_id = t.c(1)), 'main holding totals 100 % on each right');
select t.ok((select usufruct_unknown = 30 from public.ownership_totals where owned_id = t.c(5)), 'closed row ignored, remainder unknown = 30 %');
begin;
insert into public.share_ownerships (owner_entity_id, company_id, number_of_shares) values (t.p(8), t.c(1), 100);
select t.ok((select is_over_100 from public.ownership_totals where owned_id = t.c(1)), 'total above 100 % is flagged (admin can write)');
rollback;
-- A chain of 20 companies: the 16th link is out of reach.
begin;
insert into public.entities (id, entity_type, name) select ('50000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, 'company', 'Chaîne ' || i from generate_series(0, 20) i;
insert into public.share_ownerships (owner_entity_id, company_id, ownership_pct)
  select ('50000000-0000-0000-0000-' || lpad((i - 1)::text, 12, '0'))::uuid, ('50000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, 100 from generate_series(1, 20) i;
select t.ok((select count(*) = 15 from public.holding_paths('50000000-0000-0000-0000-000000000000')), 'stops at 15 levels');
rollback;

\echo '--- family, Nord branch'
select t.login('famille.nord@example.com');
select t.ok((select count(*) from public.entities where entity_type = 'person') = 8, 'sees names of the family');
select t.ok((select array_agg(distinct owner_entity_id order by owner_entity_id) from public.share_ownerships s join public.entities e on e.id = owner_entity_id and e.entity_type = 'person') = array[t.p(1), t.p(2)], 'sees only own branch''s personal holdings');
select t.ok(not exists (select 1 from public.entities where id = t.c(9)), 'restricted holding hidden');
select t.ok(not exists (select 1 from public.share_ownerships where t.c(9) in (owner_entity_id, company_id)), 'its links hidden');
select t.ok(not exists (select 1 from public.financials where entity_id = t.c(9)), 'its figures hidden');
select t.ok(not exists (select 1 from public.valuations where company_id = t.c(9)), 'its values hidden');
select t.ok(not exists (select 1 from public.documents where entity_id = t.c(9)), 'its documents hidden');
select t.ok(not exists (select 1 from public.hotel_details where business_asset_id = t.b(6)), 'hotel held only through it hidden');
select t.ok(not exists (select 1 from public.financials where business_asset_id = t.b(6)), 'that hotel''s figures hidden');
select t.ok(not exists (select 1 from public.real_assets where id = t.r(7)), 'its building hidden even with no recorded owner');
select t.ok(exists (select 1 from public.hotel_details where business_asset_id = t.b(2)), 'hotel also held through the group stays visible');
select t.ok(exists (select 1 from public.hotel_details where business_asset_id = t.b(4)), 'hotel with unknown owners stays visible');
select t.ok((select count(*) from public.hotel_details) = 12, 'sees 12 of 13 hotels');
select t.ok(not exists (select 1 from public.holding_paths(t.p(5))) and not exists (select 1 from public.holding_paths(t.c(9))), 'calculations leak nothing');
select t.ok(t.eff(t.p(1), t.c(6)) = 25.44, 'own percentages are right');
select t.ok((select count(*) from public.users) = 1, 'sees only own user row');
select t.fails('insert into public.entities (entity_type, name) values (''company'', ''X'')', 'family cannot add');
with u as (update public.entities set name = 'X' returning 1) select t.ok(count(*) = 0, 'family cannot edit') from u;
with u as (update public.users set role = 'admin' returning 1) select t.ok(count(*) = 0, 'family cannot promote itself') from u;
with u as (delete from public.valuations returning 1) select t.ok(count(*) = 0, 'family cannot delete') from u;

\echo '--- family, Sud branch, with rights in the restricted holding'
select t.login('famille.sud@example.com');
select t.ok((select count(*) from public.financials where entity_id = t.c(9)) = 2, 'sees its figures');
select t.ok((select count(*) from public.hotel_details) = 13, 'sees all 13 hotels');
select t.ok(not exists (select 1 from public.share_ownerships where owner_entity_id in (t.p(1), t.p(2))), 'does not see Nord personal holdings');

\echo '--- family, Sud branch, without rights in it'
select t.login('gaelle@example.com');
select t.ok(not exists (select 1 from public.entities where id = t.c(9)), 'restricted holding hidden');
select t.ok((select count(*) from public.hotel_details) = 12, 'sees 12 of 13 hotels');

\echo '--- other accounts'
select t.login('sans.fiche@example.com');
select t.ok((select count(*) from public.hotel_details) = 12 and exists (select 1 from public.entities where id = t.c(1)), 'family user with no person: group only');
select t.ok(not exists (select 1 from public.share_ownerships s join public.entities e on e.id = s.owner_entity_id where e.entity_type = 'person'), '... and no personal holdings');
create temp table seen (who text, n bigint);
select t.login('staff@example.com');
insert into seen select 'staff', (select count(*) from public.entities) + (select count(*) from public.users) + (select count(*) from public.hotel_details);
select t.login('inactif@example.com');
insert into seen select 'inactive', (select count(*) from public.entities) + (select count(*) from public.users) + (select count(*) from public.hotel_details);
select t.login('nobody');
insert into seen select 'no account', (select count(*) from public.entities) + (select count(*) from public.users) + (select count(*) from public.hotel_details);
select t.ok(n = 0, who || ' sees nothing') from seen;
set role anon;
select t.fails('select * from public.entities', 'signed-out visitor is refused');
select t.fails(format('select * from public.holding_paths(%L)', t.c(1)), 'signed-out visitor cannot calculate');
reset role;

\echo '--- favourite entities'
set role authenticated;
select t.login('admin@example.com');
insert into public.favourite_entities (entity_id) values (t.c(1)), (t.c(9));
select t.ok((select count(*) from public.favourite_entities) = 2, 'an admin keeps a list');
select t.login('famille.nord@example.com');
select t.ok((select count(*) from public.favourite_entities) = 0, 'nobody sees another list');
insert into public.favourite_entities (entity_id) values (t.c(2));
select t.ok((select count(*) from public.favourite_entities) = 1, 'a family user keeps their own');
select t.fails(format('insert into public.favourite_entities (entity_id) values (%L)', t.c(9)), 'not an entity they cannot see');
select t.login('admin@example.com');
create temp table other as select id from public.users where email = 'famille.nord@example.com';
grant select on other to authenticated;
select t.fails(format('insert into public.favourite_entities (user_id, entity_id) values (%L, %L)', (select id from other), t.c(3)), 'nor on someone else''s list');
delete from public.favourite_entities;
select t.login('famille.nord@example.com');
select t.ok((select count(*) from public.favourite_entities) = 1, 'emptying a list leaves the others');
select t.login('staff@example.com');
select t.fails(format('insert into public.favourite_entities (entity_id) values (%L)', t.c(1)), 'staff have no list');
set role anon;
select t.fails('select * from public.favourite_entities', 'signed-out visitor is refused');
reset role;

\echo '--- after changes'
update public.users set is_active = false where email = 'famille.sud@example.com';
set role authenticated;
select t.login('famille.sud@example.com');
select t.ok((select count(*) from public.entities) = 0, 'deactivated user loses access at once');
reset role;
update public.users set email = 'nouvelle@example.com' where email = 'famille.nord@example.com';
set role authenticated;
select t.login('famille.nord@example.com');
select t.ok((select count(*) from public.entities) = 0, 'changing the listed email cuts off the old account');
reset role;
-- Sold: with no current owner, a private hotel must not become public.
update public.users set is_active = true;
update public.asset_ownerships set end_date = '2026-01-01' where business_asset_id = t.b(6);
set role authenticated;
select t.login('gaelle@example.com');
select t.ok(not exists (select 1 from public.hotel_details where business_asset_id = t.b(6)), 'a private hotel once sold stays hidden');
reset role;

\echo '--- admin page'
set role authenticated;
select t.login('admin@example.com');
select t.fails('update public.users set is_active = false where email = ''admin@example.com''', 'an admin cannot deactivate their own access');
select t.fails('update public.users set role = ''family'' where email = ''admin@example.com''', '... nor give up the admin role');
select t.fails('delete from public.users where email = ''admin@example.com''', '... nor delete their own row');
update public.users set entity_id = t.p(1) where email = 'admin@example.com';
select t.ok((select entity_id = t.p(1) from public.users where email = 'admin@example.com'), '... but can link it to a person');
insert into public.users (email, role) values ('invite@example.com', 'family');
update public.users set is_active = false where email = 'invite@example.com';
select t.ok((select not is_active from public.users where email = 'invite@example.com'), 'an admin can add and deactivate others');
create temp table n on commit preserve rows as select (select count(*) from public.entities) e, (select count(*) from public.real_assets) r, (select count(*) from public.business_assets) b, (select count(*) from public.hotel_details) h;
create temp table x as select public.add_hotel(hotel_name => ' Hôtel Essai ', rooms => 12, brand => ' ', city => 'Pau', latitude => 43.3, longitude => -0.37, new_manager => 'Nouvelle Gestion') as id;
select t.ok(exists (select 1 from public.hotel_details h join public.business_locations l using (business_asset_id) join public.real_assets r on r.id = l.real_asset_id join public.entities m on m.id = h.manager_entity_id join public.business_assets b on b.id = h.business_asset_id
  where h.id = x.id and l.is_main and b.name = 'Hôtel Essai' and b.business_type = 'hotel' and h.rooms = 12 and h.brand is null and r.name = 'Hôtel Essai' and r.city = 'Pau' and r.latitude = 43.3 and m.name = 'Nouvelle Gestion'), 'add_hotel creates hotel, business, building, location and manager') from x;
select t.fails('select public.add_hotel(hotel_name => ''Raté'', stars => 9, new_manager => ''Fantôme'')', 'a wrong value is refused');
select t.fails(format('select public.add_hotel(hotel_name => ''Raté'', manager_id => %L, new_manager => ''X'')', t.c(5)), 'two managers are refused');
select t.ok((select count(*) from public.entities) = n.e + 1 and (select count(*) from public.real_assets) = n.r + 1 and (select count(*) from public.business_assets) = n.b + 1 and (select count(*) from public.hotel_details) = n.h + 1, '... and leaves nothing behind') from n;
select t.fails(format('insert into public.hotel_details (business_asset_id) values (%L)', t.b(7)), 'a restaurant cannot have hotel details');
select t.fails(format('update public.hotel_details set business_asset_id = %L where business_asset_id = %L', t.b(7), t.b(1)), 'hotel details cannot move to a restaurant');
select t.fails(format('update public.business_assets set business_type = ''other'' where id = %L', t.b(1)), 'a hotel with details keeps its type');
update public.business_assets set name = name, business_type = 'other' where id = t.b(7);
select t.ok((select business_type = 'other' from public.business_assets where id = t.b(7)), 'other businesses can change type');
select t.login('gaelle@example.com');
select t.fails('select public.add_hotel(hotel_name => ''Intrus'')', 'family cannot add a hotel');
set role anon;
select t.fails('select public.add_hotel(hotel_name => ''Intrus'')', 'signed-out visitor cannot add a hotel');
reset role;
select t.ok((select count(*) = 13 and bool_and(relrowsecurity) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'), 'row level security on all 13 tables');
\echo 'ALL CHECKS PASSED'
