#!/usr/bin/env bash
# Runs the migrations, test data and checks in a throwaway Postgres (15 or later).
set -euo pipefail
cd "$(dirname "$0")/.."
bin=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)
[ -n "$bin" ] && PATH="$bin:$PATH"
dir=$(mktemp -d)
as=()
if [ "$(id -u)" = 0 ]; then chown postgres "$dir"; as=(runuser -u postgres --); fi
trap '"${as[@]}" env PATH="$PATH" pg_ctl -D "$dir/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$dir"' EXIT
run() { (cd "$dir" && "${as[@]}" env PATH="$PATH" "$@"); }
run initdb -D "$dir/db" -U root_user -A trust -E UTF8 --locale=C.UTF-8 >/dev/null
run pg_ctl -D "$dir/db" -o "-k $dir -c listen_addresses= -c fsync=off" -l "$dir/log" -w start >/dev/null
sql() { run psql -X -q -v ON_ERROR_STOP=1 -h "$dir" -U root_user -d postgres "$@"; }
sql -f - < tests/supabase_stub.sql
for f in migrations/*.sql seed.sql; do
  { echo 'set role app_owner;'; cat "$f"; } | sql -1 -f -
done
sql -t -f - < tests/access_and_calculations.sql 2>&1 | sed -E 's/^psql:[^ ]* (NOTICE: *)?//; /^ *$/d'
# Every table, view and function is explained in the database guide.
for name in $(sql -At -c "select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'v')
  union select proname from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace)"); do
  grep -qE "\`(private\.)?$name[\`(]" ../docs/database.md || { echo "Missing from docs/database.md: $name"; exit 1; }
done
echo 'DATABASE GUIDE COMPLETE'
