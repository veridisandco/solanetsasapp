# Solanet app

Private web app: the group's hotels and property on a map, and who owns what.
Plain HTML, CSS and JavaScript with a Supabase backend.

**Never commit real names, real figures, data files or secret keys.** Real data goes
straight into Supabase. Everything in `supabase/seed.sql` is invented.

## Site

`site/` is the whole website and the only folder to publish. No build step.

| File | Content |
| --- | --- |
| `site/js/config.js` | Supabase address, publishable key, main holding, map tiles |
| `site/js/i18n.js` | Every wording, French (default) and English |
| `site/js/auth.js` | Sign-in, access check, shared helpers |
| `site/js/pins.js` | Places on the map, their pins and the basemap |
| `site/js/map.js` | Map page: filters, details, totals |
| `site/js/cards.js` | Building blocks of the details panels, shared by the map and the table |
| `site/js/list.js` | Lists of people and companies |
| `site/js/table.js` | Table view: ownership tree, columns, details |

The page addresses are worked out at run time, so the web address appears only in the
hosting settings and in Supabase (Authentication, URL Configuration).

## Database

| Path | Content |
| --- | --- |
| `supabase/migrations/` | Tables and constraints, access rules, calculations (run in order) |
| `supabase/seed.sql` | Invented test data; never load it beside real data |
| `supabase/tests/run.sh` | Runs all of it in a throwaway local Postgres 15+ and checks it |

Percentages come from `holding_paths(root)`, `effective_holdings(root)` and
`ownership_totals`. They run with the caller's rights, so a family user's results
cover only what that user may see.

An auth account can only be created for an email already in `public.users`. For the
first admin, add that row in the Supabase SQL editor before creating the account.
