-- Solanet app V1: the twelve tables and their constraints.
-- A current row has an empty end_date. A missing link means unknown, not none.

create schema if not exists private;
revoke all on schema private from public;

create table public.entities (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('person', 'company')),
  name text not null check (btrim(name) <> ''),
  first_name text,
  family_branch text check (btrim(family_branch) <> ''),
  legal_form text,
  country text,
  region text,
  siren text check (siren ~ '^[0-9]{9}$'),
  total_shares numeric check (total_shares > 0),
  is_restricted boolean not null default false,
  constraint only_companies_are_restricted check (entity_type = 'company' or not is_restricted)
);

create table public.share_ownerships (
  id uuid primary key default gen_random_uuid(),
  owner_entity_id uuid not null references public.entities,
  company_id uuid not null references public.entities,
  right_type text not null default 'full_ownership'
    check (right_type in ('full_ownership', 'usufruct', 'bare_ownership')),
  ownership_pct numeric check (ownership_pct > 0 and ownership_pct <= 100),
  number_of_shares numeric check (number_of_shares > 0),
  amount_invested numeric,
  start_date date,
  end_date date,
  source_document text,
  confidence text not null default 'unknown' check (confidence in ('confirmed', 'assumed', 'unknown')),
  check (end_date >= start_date)
);
-- Two current rows for the same link would be counted twice.
create unique index share_ownerships_one_current
  on public.share_ownerships (owner_entity_id, company_id, right_type) where end_date is null;
create index on public.share_ownerships (company_id);

create table public.real_assets (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  real_asset_type text not null check (real_asset_type in ('hotel', 'forest', 'residential', 'office', 'land')),
  address text,
  city text,
  country text,
  region text,
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  check (num_nonnulls(latitude, longitude) <> 1)
);

create table public.business_assets (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  business_type text not null check (business_type in ('hotel', 'restaurant', 'outfitter', 'other')),
  country text,
  local_legal_form text
);

create table public.asset_ownerships (
  id uuid primary key default gen_random_uuid(),
  owner_entity_id uuid not null references public.entities,
  real_asset_id uuid references public.real_assets,
  business_asset_id uuid references public.business_assets,
  right_type text not null default 'full_ownership'
    check (right_type in ('full_ownership', 'usufruct', 'bare_ownership')),
  ownership_pct numeric check (ownership_pct > 0 and ownership_pct <= 100),
  start_date date,
  end_date date,
  source_document text,
  confidence text not null default 'unknown' check (confidence in ('confirmed', 'assumed', 'unknown')),
  check (num_nonnulls(real_asset_id, business_asset_id) = 1),
  check (end_date >= start_date)
);
create unique index asset_ownerships_one_current
  on public.asset_ownerships (owner_entity_id, real_asset_id, business_asset_id, right_type)
  nulls not distinct where end_date is null;
create index on public.asset_ownerships (real_asset_id);
create index on public.asset_ownerships (business_asset_id);

create table public.business_locations (
  id uuid primary key default gen_random_uuid(),
  business_asset_id uuid not null references public.business_assets,
  real_asset_id uuid not null references public.real_assets,
  is_main boolean not null default false,
  use_description text,
  start_date date,
  end_date date,
  unique nulls not distinct (business_asset_id, real_asset_id, start_date),
  check (end_date >= start_date)
);
create unique index business_locations_one_current_main
  on public.business_locations (business_asset_id) where is_main and end_date is null;
create index on public.business_locations (real_asset_id);

create table public.hotels (
  id uuid primary key default gen_random_uuid(),
  business_asset_id uuid not null unique references public.business_assets,
  name text not null check (btrim(name) <> ''),
  brand text,
  rooms integer check (rooms > 0),
  stars smallint check (stars between 1 and 5),
  status text not null default 'operating' check (status in ('operating', 'development', 'closed')),
  manager_entity_id uuid references public.entities,
  is_group_placeholder boolean not null default false
);

create table public.leases (
  id uuid primary key default gen_random_uuid(),
  lease_type text not null check (lease_type in ('commercial_lease', 'management_lease')),
  landlord_entity_id uuid references public.entities,
  tenant_entity_id uuid references public.entities,
  real_asset_id uuid references public.real_assets,
  business_asset_id uuid references public.business_assets,
  annual_rent numeric check (annual_rent >= 0),
  currency text not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  start_date date,
  end_date date,
  check (num_nonnulls(real_asset_id, business_asset_id) = 1),
  check (end_date >= start_date)
);

create table public.financials (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid references public.entities,
  business_asset_id uuid references public.business_assets,
  fiscal_year integer not null check (fiscal_year between 1900 and 2200),
  currency text not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  revenue numeric,
  ebitda numeric,
  net_result numeric,
  equity numeric,
  total_assets numeric,
  debt numeric,
  dividends numeric,
  check (num_nonnulls(entity_id, business_asset_id) = 1),
  unique nulls not distinct (entity_id, business_asset_id, fiscal_year)
);

create table public.valuations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.entities,
  real_asset_id uuid references public.real_assets,
  business_asset_id uuid references public.business_assets,
  valuation_type text not null check (valuation_type in ('book', 'estimated')),
  amount numeric not null,
  currency text not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  as_of_date date not null,
  note text,
  check (num_nonnulls(company_id, real_asset_id, business_asset_id) = 1)
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null check (btrim(title) <> ''),
  document_type text not null check (document_type in ('ag_report', 'accounts', 'other')),
  year integer check (year between 1900 and 2200),
  entity_id uuid references public.entities,
  storage_path text
);

create table public.users (
  id uuid primary key default gen_random_uuid(),
  -- Always derived from email by a trigger, never set by hand.
  auth_user_id uuid references auth.users on delete set null,
  email text not null unique check (email = lower(btrim(email)) and email like '%_@_%'),
  role text not null check (role in ('admin', 'family', 'staff')),
  entity_id uuid references public.entities,
  is_active boolean not null default true,
  unique (auth_user_id) deferrable initially immediate
);

-- Entity type rules -------------------------------------------------------

create function private.check_entity_type() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  ref_id uuid := (to_jsonb(new) ->> tg_argv[0])::uuid;
begin
  if ref_id is not null and not exists (
    select 1 from public.entities where id = ref_id and entity_type = tg_argv[1]
  ) then
    raise exception '%.% must refer to a %', tg_table_name, tg_argv[0], tg_argv[1]
      using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger company_is_company before insert or update on public.share_ownerships
  for each row execute function private.check_entity_type('company_id', 'company');
create trigger company_is_company before insert or update on public.valuations
  for each row execute function private.check_entity_type('company_id', 'company');
create trigger entity_is_person before insert or update on public.users
  for each row execute function private.check_entity_type('entity_id', 'person');

create function private.keep_entity_type() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'entity_type cannot be changed' using errcode = 'check_violation';
end $$;
create trigger keep_entity_type before update on public.entities
  for each row when (old.entity_type is distinct from new.entity_type)
  execute function private.keep_entity_type();
