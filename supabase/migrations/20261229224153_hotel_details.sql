-- "hotels" is not the list of hotels: that is business_assets with the type 'hotel'.
-- It holds what only a hotel has, at most one row per business. Its name now says so:
--   select ... from business_assets b left join hotel_details d on d.business_asset_id = b.id

do $$
begin
  if exists (select 1 from public.hotels h join public.business_assets b on b.id = h.business_asset_id where h.name <> b.name) then
    raise exception 'Some hotels have another name in business_assets: correct them first';
  end if;
  if exists (select 1 from public.hotels h join public.business_assets b on b.id = h.business_asset_id where b.business_type <> 'hotel') then
    raise exception 'Some rows of hotels are about a business that is not a hotel: correct them first';
  end if;
end $$;

-- Access rules and grants follow the table.
alter table public.hotels rename to hotel_details;
do $$
declare c text;
begin
  for c in select conname from pg_constraint where conrelid = 'public.hotel_details'::regclass and conname like 'hotels\_%' loop
    execute format('alter table public.hotel_details rename constraint %I to %I', c, 'hotel_details_' || substr(c, 8));
  end loop;
end $$;

-- The name is the business's, stored once.
alter table public.hotel_details drop column name;

-- Only a hotel has hotel details, and it stays a hotel as long as it has them.
create function private.check_hotel_details() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.business_assets where id = new.business_asset_id and business_type = 'hotel') then
    raise exception 'hotel_details.business_asset_id must refer to a business of type hotel' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger business_is_hotel before insert or update on public.hotel_details
  for each row execute function private.check_hotel_details();

create function private.keep_hotel_type() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.hotel_details where business_asset_id = new.id) then
    raise exception 'This business has hotel details: delete them before changing its type' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger keep_hotel_type before update on public.business_assets
  for each row when (old.business_type = 'hotel' and new.business_type <> 'hotel')
  execute function private.keep_hotel_type();

revoke all on function private.check_hotel_details(), private.keep_hotel_type() from public, anon, authenticated;

-- Same as before, without the second name.
create or replace function public.add_hotel(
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
  insert into public.hotel_details (business_asset_id, brand, rooms, stars, status, manager_entity_id)
    values (business_id, nullif(btrim(add_hotel.brand), ''), add_hotel.rooms,
      add_hotel.stars, add_hotel.status, manager_id) returning id into hotel_id;
  return hotel_id;
end $$;
