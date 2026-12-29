-- Percentages are always computed. Everything here runs with the caller's own
-- rights, so results only ever include rows that caller may read.

create view public.current_links with (security_invoker = true) as
  select s.id, s.owner_entity_id as owner_id, s.company_id as owned_id, 'company' as owned_kind,
    s.right_type,
    coalesce(100 * s.number_of_shares / c.total_shares, s.ownership_pct) as pct,
    s.number_of_shares, s.amount_invested, s.confidence
  from public.share_ownerships s join public.entities c on c.id = s.company_id
  where s.end_date is null
  union all
  select a.id, a.owner_entity_id, coalesce(a.real_asset_id, a.business_asset_id),
    case when a.real_asset_id is not null then 'real_asset' else 'business_asset' end,
    a.right_type, a.ownership_pct, null, null, a.confidence
  from public.asset_ownerships a
  where a.end_date is null;

-- Every path from a root, at most 15 links long, never revisiting an entity.
-- pct is null when any link on the path has no known percentage.
-- right_type is 'mixed' when a path combines usufruct and bare ownership.
create function public.holding_paths(root_id uuid)
returns table (owned_id uuid, owned_kind text, path uuid[], right_type text, pct numeric)
language sql stable set search_path = '' as $$
  with recursive links as materialized (
    select l.owner_id, l.owned_id, l.owned_kind, l.right_type, l.pct from public.current_links l
  ),
  walk as (
    select l.owned_id, l.owned_kind, array[l.owner_id, l.owned_id] as path, l.right_type, l.pct
    from links l where l.owner_id = root_id and l.owned_id <> root_id
    union all
    select l.owned_id, l.owned_kind, w.path || l.owned_id,
      case
        when l.right_type = w.right_type or l.right_type = 'full_ownership' then w.right_type
        when w.right_type = 'full_ownership' then l.right_type
        else 'mixed' end,
      w.pct * l.pct / 100
    from walk w join links l on l.owner_id = w.owned_id
    where l.owned_id <> all (w.path) and cardinality(w.path) <= 15
  )
  select w.owned_id, w.owned_kind, w.path, w.right_type, w.pct from walk w
$$;

-- Paths summed per owned thing, one row per right type (never added together).
-- pct is the known part; unknown_paths > 0 means the real figure may be higher.
create function public.effective_holdings(root_id uuid)
returns table (owned_id uuid, owned_kind text, right_type text, pct numeric, paths bigint, unknown_paths bigint)
language sql stable set search_path = '' as $$
  select p.owned_id, p.owned_kind, p.right_type, sum(p.pct), count(*), count(*) filter (where p.pct is null)
  from public.holding_paths(root_id) p
  group by p.owned_id, p.owned_kind, p.right_type
$$;

-- Full ownership carries both rights, so it counts towards each total.
create view public.ownership_totals with (security_invoker = true) as
  select t.*,
    greatest(100 - usufruct_total, 0) as usufruct_unknown,
    greatest(100 - bare_total, 0) as bare_unknown,
    greatest(usufruct_total, bare_total) > 100.01 as is_over_100
  from (
    select owned_id, owned_kind,
      coalesce(sum(pct) filter (where right_type <> 'bare_ownership'), 0) as usufruct_total,
      coalesce(sum(pct) filter (where right_type <> 'usufruct'), 0) as bare_total,
      count(*) filter (where pct is null) as links_without_pct
    from public.current_links group by owned_id, owned_kind
  ) t;

revoke all on public.current_links, public.ownership_totals from public, anon, authenticated;
grant select on public.current_links, public.ownership_totals to authenticated;
revoke all on function public.holding_paths(uuid), public.effective_holdings(uuid) from public, anon;
grant execute on function public.holding_paths(uuid), public.effective_holdings(uuid) to authenticated;
