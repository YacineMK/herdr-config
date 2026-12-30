#!/usr/bin/env bash
# Copies this config into Herdr and turns the layout on. Safe to run again after a change.
set -euo pipefail
cd "$(dirname "$0")"
app="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
[ -d "$app" ] || { echo "No Herdr folder at $app: open Herdr once first." >&2; exit 1; }

cp -r themes layouts mods AGENTS.local.md "$app/"

# Adds our shortcuts to keys.json and leaves every other section alone.
python3 - keys.json "$app/keys.json" <<'PY'
import json, os, shutil, sys
ours, target = sys.argv[1:]
keys = json.load(open(target)) if os.path.exists(target) else {}
merged = {**keys, **json.load(open(ours))}
if merged != keys:
    if keys:
        shutil.copy(target, target + ".bak")
    with open(target + ".new", "w") as f:
        json.dump(merged, f, indent=2)
    os.replace(target + ".new", target)
PY

for mod in mods/*/; do herdr-app check "$app/$mod"; done
herdr-app do layout.switch --name tokyo
