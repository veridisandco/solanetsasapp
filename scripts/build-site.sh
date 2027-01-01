#!/usr/bin/env bash
# Copies site/ to the folder to publish (default: _site) and stamps every script and style address
# with this version, so browsers never mix a new page with an old cached file.
# Then makes the trial site in its "essai" folder: the same pages, connected to the trial database.
set -euo pipefail
cd "$(dirname "$0")/.."
out="${1:-_site}"
# The trial project on Supabase. Both are public, as in site/js/config.js: never a secret key here.
trial_project='aaltcesvipqoxfvegtlr'
trial_key='sb_publishable_AMYk4WVsbIhpNyQ-DwvvFw_zl0e17Ni'

rm -rf "$out"
cp -R site "$out"
version="$(git rev-parse --short HEAD)"
sed -i -E "s#((href|src)=\"(css|js)/[A-Za-z0-9_-]+\.(css|js))\"#\1?v=$version\"#g" "$out"/*.html

project="$(sed -nE "s#.*SUPABASE_URL: 'https://([a-z]+)\.supabase\.co'.*#\1#p" site/js/config.js)"
[ -n "$project" ] || { echo 'Project not found in site/js/config.js'; exit 1; }
mkdir "$out/essai"
cp -R site/. "$out/essai"
cp "$out"/*.html "$out/essai"
sed -i "s#$project#$trial_project#g" "$out"/essai/*.html "$out/essai/js/config.js"
sed -i -E "s#(SUPABASE_KEY: ')[^']*'#\1$trial_key'#" "$out/essai/js/config.js"
# Another name, so nobody takes one for the other.
sed -i "s#'app.name': \['Solanet', 'Solanet'\]#'app.name': ['Solanet – Essai', 'Solanet – Trial']#" "$out/essai/js/i18n.js"
sed -i -E 's#(data-i18n="app.name">Solanet)<#\1 – Essai<#; s#<title>#<title>Essai · #' "$out"/essai/*.html
# The trial site must never reach the main database, nor the reverse.
if grep -rqF "$project" "$out/essai" || ! grep -qF "$trial_key" "$out/essai/js/config.js" \
  || grep -rqF --exclude-dir=essai "$trial_project" "$out" || ! grep -qF 'Solanet – Essai' "$out/essai/js/i18n.js"; then
  echo 'The trial site is not separate from the main one'; exit 1
fi
echo "Built $out, version $version, with its trial site in $out/essai"
