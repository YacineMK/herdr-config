#!/usr/bin/env bash
# Copies this config into Herdr and turns the layout on. Safe to run again after a change.
set -euo pipefail
cd "$(dirname "$0")"
app="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
[ -d "$app" ] || { echo "No Herdr folder at $app: open Herdr once first." >&2; exit 1; }

cp -r themes layouts mods "$app/"

for mod in mods/*/; do herdr-app check "$app/$mod"; done
herdr-app do layout.switch --name tokyo
