# Solanet app

Private web app: the group's hotels and property on a map, and who owns what.
Plain HTML, CSS and JavaScript with a Supabase backend.

**Never commit real names, real figures, data files or secret keys.** Real data goes
straight into Supabase. Everything in `supabase/seed.sql` is invented.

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
