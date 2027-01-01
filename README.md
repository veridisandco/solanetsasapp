# Solanet app

Private web app: the group's hotels and property on a map, and who owns what.
Plain HTML, CSS and JavaScript with a Supabase backend.

**Never commit real names, real figures, data files or secret keys.** Real data goes
straight into Supabase. Everything in `supabase/seed.sql` is invented.

## Site

`site/` is the whole website. `scripts/build-site.sh` copies it for publishing and adds a
version to the file addresses.

It also makes the trial site, in the `essai/` folder of the published site: the same pages,
named "Solanet – Essai", connected to a separate Supabase project with its own users. That
project gets the same migrations. Its data, like all real data, never comes here.

| File | Content |
| --- | --- |
| `site/js/config.js` | Supabase address, publishable key, main holding, map tiles |
| `site/js/i18n.js` | Every wording, French (default) and English |
| `site/js/auth.js` | Sign-in, access check, shared helpers |
| `site/js/password.js` | Choosing a password, from an admin's one-time link or on "Mon profil" |
| `site/js/pins.js` | Places on the map, their pins and the basemap |
| `site/js/map.js` | Map page: filters, details, totals |
| `site/js/cards.js` | Building blocks of the details panels, shared by the map and the table |
| `site/js/list.js` | Lists of people and companies |
| `site/js/profile.js` | "Mon profil": the visitor's favourite entities, gold on their map |
| `site/js/owners.js` | The table of shareholders on a company's dashboard, up to the people |
| `site/js/table.js` | The table at the bottom of a dashboard: ownership tree, columns, details |
| `site/js/group.js` | The whole group, loaded once: links, assets, figures, holding calculations upwards |
| `site/js/page.js` | The page of one hotel, property, business, company or person |
| `site/js/admin.js` | Admin page: users, "Add a hotel" |

The page addresses are worked out at run time, so the web address appears only in the
hosting settings and in Supabase (Authentication, URL Configuration).

## Database

Every table, view and function is explained in [docs/database.md](docs/database.md).

| Path | Content |
| --- | --- |
| `supabase/migrations/` | Tables and constraints, access rules, calculations (run in order) |
| `supabase/functions/invite/` | Edge Function: creates a listed person's account and a one-time link to choose a password |
| `supabase/seed.sql` | Invented test data; never load it beside real data |
| `supabase/tests/run.sh` | Runs all of it in a throwaway local Postgres 15+ and checks it |

Percentages come from `holding_paths(root)`, `effective_holdings(root)` and
`ownership_totals`. They run with the caller's rights, so a family user's results
cover only what that user may see.

An auth account can only be created for an email already in `public.users`. For the
first admin, add that row in the Supabase SQL editor before creating the account.

The `invite` function is deployed with `verify_jwt` off because it checks the caller
itself (signed in, active admin). Supabase gives it the secret key; nothing to configure.
It sends no email: the admin passes the link on.
Supabase's built-in email sender only writes to members of the Supabase organisation, so
"forgot your password" reaches nobody else until a custom sender is set up (Authentication,
Emails, SMTP). Until then, an admin creates a new link for them.
