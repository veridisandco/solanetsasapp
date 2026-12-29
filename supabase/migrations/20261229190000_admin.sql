-- For the Admin page: protects admins from locking themselves out, and adds a hotel in one go.

-- An admin cannot remove their own access. As every change is made by an active
-- admin, at least one always remains. Not applied to the SQL editor.
create function private.keep_own_access() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.auth_user_id = (select auth.uid()) and (tg_op = 'DELETE'
    or (new.email, new.role, new.is_active) is distinct from (old.email, old.role, old.is_active)) then
    raise exception 'You cannot change your own access' using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end $$;
create trigger keep_own_access before update or delete on public.users
  for each row execute function private.keep_own_access();

-- Creates the business, its building, the location linking them, the hotel and,
-- when new_manager is given, the managing company. All of it or nothing.
-- Runs with the caller's rights: only an admin may insert.
-- Owners are left out on purpose: they stay unknown until recorded.
create function public.add_hotel(
  hotel_name text, brand text default null, rooms integer default null, stars integer default null,
  status text default 'operating', building_name text default null, address text default null,
  city text default null, country text default null,
  latitude double precision default null, longitude double precision default null,
  manager_id uuid default null, new_manager text default null
) returns uuid
language plpgsql set search_path = '' as $$
declare
  clean_name text := btrim(hotel_name);
  clean_country text := nullif(btrim(country), '');
  building_id uuid;
  business_id uuid;
  hotel_id uuid;
begin
  if manager_id is not null and nullif(btrim(new_manager), '') is not null then
    raise exception 'Give an existing manager or a new one, not both' using errcode = 'check_violation';
  end if;
  if nullif(btrim(new_manager), '') is not null then
    insert into public.entities (entity_type, name) values ('company', btrim(new_manager))
      returning id into manager_id;
  end if;
  insert into public.business_assets (name, business_type, country)
    values (clean_name, 'hotel', clean_country) returning id into business_id;
  insert into public.real_assets (name, real_asset_type, address, city, country, latitude, longitude)
    values (coalesce(nullif(btrim(building_name), ''), clean_name), 'hotel', nullif(btrim(address), ''),
      nullif(btrim(city), ''), clean_country, add_hotel.latitude, add_hotel.longitude) returning id into building_id;
  insert into public.business_locations (business_asset_id, real_asset_id, is_main)
    values (business_id, building_id, true);
  insert into public.hotels (business_asset_id, name, brand, rooms, stars, status, manager_entity_id)
    values (business_id, clean_name, nullif(btrim(add_hotel.brand), ''), add_hotel.rooms,
      add_hotel.stars, add_hotel.status, manager_id) returning id into hotel_id;
  return hotel_id;
end $$;

revoke all on function private.keep_own_access() from public, anon, authenticated;
revoke all on function public.add_hotel from public, anon;
grant execute on function public.add_hotel to authenticated;
