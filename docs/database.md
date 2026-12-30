# Database guide

What each table, view and function is for. The SQL itself is in `supabase/migrations/`,
run in order; this page explains it. `supabase/tests/run.sh` fails when a table, view or
function is missing from this page.

## Rules that apply everywhere

- **A missing link means unknown, not none.** A building without a recorded owner has an
  unknown owner.
- **A current row has an empty `end_date`.** To record a sale, fill in `end_date` and add
  the new owner's row. Don't delete the old one.
- **Percentages of indirect holdings are never stored.** They are calculated from the links.
- **Right types**: `full_ownership` (pleine propriété), `usufruct` (usufruit),
  `bare_ownership` (nue-propriété). Different rights are never added together.
- **Murs and fonds are separate things**: `real_assets` is the building or land,
  `business_assets` is the business run in it.

## Tables

| Table | One row is | Good to know |
| --- | --- | --- |
| `entities` | A person or a company | `entity_type` can never change. `family_branch` decides who sees a person's holdings. `is_restricted` keeps a company to those with rights in it. `total_shares` is the company's number of shares |
| `share_ownerships` | An owner's share of a company | Give `number_of_shares` or `ownership_pct`. The number of shares wins when `total_shares` is known |
| `real_assets` | A building, forest or piece of land (murs) | Needs both latitude and longitude to appear on the map |
| `business_assets` | A business (fonds): hotel, restaurant, outfitter, other | **This is the list of hotels**: `business_type = 'hotel'` |
| `asset_ownerships` | An owner's share of one building or one business | Exactly one of `real_asset_id` and `business_asset_id` is filled in |
| `business_locations` | A business operating in a building | At most one current main location per business |
| `hotel_details` | What only a hotel has: brand, rooms, stars, status, manager | At most one row per hotel, so use a left join (below). The manager runs the hotel and may own nothing. `is_group_placeholder` marks a row standing for several hotels not yet listed one by one |
| `leases` | A lease on a building or a business | `commercial_lease` (bail commercial) or `management_lease` (location-gérance) |
| `financials` | One year's figures of a company or a business | One row per year |
| `valuations` | A value of a company, building or business at a date | `book` (comptable) or `estimated` |
| `documents` | A document's title, type and year | A document with no entity is visible to admins only. The site doesn't show documents yet |
| `users` | Someone on the guest list | `role` is admin, family or staff (staff sees nothing in V1). `auth_user_id` is filled in automatically, never by hand |
| `favourite_entities` | A user's favourite company or person | Only colours that user's map |

```sql
-- Every hotel, with its details when known
select b.name, d.brand, d.rooms, d.stars
from business_assets b
left join hotel_details d on d.business_asset_id = b.id
where b.business_type = 'hotel';
```

## Calculations

These run with the caller's own rights: a family user's results cover only what that user
may see. In the Supabase SQL editor, they cover everything.

| Name | Gives | Used by |
| --- | --- | --- |
| `current_links` (view) | Every current direct link, owner to company, building or business, with its percentage | The site, and the calculations below |
| `ownership_totals` (view) | For each thing owned: the total recorded, what is still unknown, and whether it exceeds 100 % | Checking the data |
| `holding_paths(root_id)` | Every path from one owner to everything it holds, with the percentage of each path | Dashboards, "Détails" pop-up |
| `effective_holdings(root_id)` | The same paths added up: one row per thing held and right type | Map, dashboards, gold pins |

**How a percentage is worked out.** Along a path, percentages are multiplied: 80 % of a
company that holds 60 % of a business makes 48 %. Then all the paths to the same thing are added.

- A path never goes through the same entity twice, so cross-holdings are not counted in a loop.
- A path has at most 15 links.
- `pct` is empty for a path with an unknown percentage on it. `unknown_paths` above 0 means the
  real figure may be higher.
- `right_type` is `mixed` when a path combines usufruct and bare ownership. Its multiplied
  percentage is not a firm share of the income or of the capital: it depends on what the
  companies pay out. The site shows it in italics and
  leaves it out of the Income and Capital columns.

```sql
-- Everything a company holds, directly or not
select * from effective_holdings((select id from entities where name = 'Tilleul Holding'));

-- Recorded shares that add up to more than 100 %
select * from ownership_totals where is_over_100;
```

## Adding a hotel

`add_hotel(...)` is behind "Add a hotel" on the Admin page. In one go it creates the business,
its building, the location linking them, the hotel details and, if needed, the managing company.
Owners are left out on purpose: they stay unknown until recorded. Only an admin can use it.

## Who sees what

The rules are in the database (row level security), not in the site.

- **Admin**: reads and changes everything.
- **Family**: reads only, apart from their own favourites. Sees every person's name, but only the
  holdings, assets and figures that `visible_ids()` allows.
- **Not listed, inactive or staff**: nothing.

| Function | What it does |
| --- | --- |
| `private.my_role()` | The caller's role; empty for anyone not listed or inactive |
| `private.my_user_id()` | The caller's row in `users`, for the favourites |
| `private.visible_ids()` | What a family user may see: their own branch, what is shared between branches, and what no single other branch owns alone. A restricted company shows only to those with rights in it, whatever their branch |

## Automatic checks

Triggers: they run by themselves when a row changes.

| Function | Runs on | What it does |
| --- | --- | --- |
| `private.check_entity_type()` | `share_ownerships`, `valuations`, `users` | Refuses a person where a company is expected, and the reverse |
| `private.keep_entity_type()` | `entities` | Refuses turning a person into a company, or the reverse |
| `private.check_hotel_details()` | `hotel_details` | Accepts only a business of type hotel |
| `private.keep_hotel_type()` | `business_assets` | A hotel stays a hotel as long as it has details |
| `private.reject_unlisted_email()` | Supabase accounts | Refuses an account for an email that is not on the guest list and active |
| `private.derive_auth_user_id()` | `users` | Links the guest to the account with the same email |
| `private.relink_user()` | Supabase accounts | Updates that link when an account is created or its email changes |
| `private.keep_own_access()` | `users` | Stops an admin removing their own access from the app |

`public.rls_auto_enable()` also exists in the live database. It is not in the migrations: it was
there from the project's setup, not written for this app. It turns on row level security for
any new table in the `public` schema.

## Outside SQL

The Edge Function `supabase/functions/invite/` creates a guest's account and a one-time link to
choose a password. It is written in TypeScript and deployed separately from the migrations.

## Changing the database

1. Add a new numbered file in `supabase/migrations/`. Never edit one already applied.
2. Update this page and run `supabase/tests/run.sh`.
3. Apply the file to Supabase, and give it the number Supabase recorded.
