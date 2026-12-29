#!/usr/bin/env bash
# Copies site/ to the folder to publish (default: _site) and stamps every script and style address
# with this version, so browsers never mix a new page with an old cached file.
set -euo pipefail
cd "$(dirname "$0")/.."
out="${1:-_site}"
rm -rf "$out"
cp -R site "$out"
version="$(git rev-parse --short HEAD)"
sed -i -E "s#((href|src)=\"(css|js)/[A-Za-z0-9_-]+\.(css|js))\"#\1?v=$version\"#g" "$out"/*.html
echo "Built $out, version $version"
