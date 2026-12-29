-- The holdings of interest. What one of them owns, directly or not, counts as held: a full pin
-- on the map. Anything else is outlined. An admin marks them:
--   update public.entities set is_main_holding = true where name = '...';
alter table public.entities add column is_main_holding boolean not null default false;
comment on column public.entities.is_main_holding is 'Holding of interest: what it owns, directly or not, counts as held on the map';
