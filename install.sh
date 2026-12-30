#!/usr/bin/env bash
# Copies this config into Herdr and turns the layout on. Safe to run again after a change.
set -euo pipefail
cd "$(dirname "$0")"
app="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
[ -d "$app" ] || { echo "No Herdr folder at $app: open Herdr once first." >&2; exit 1; }

# Every copied file reloads the mods on screen and can cut their work short, so show another layout meanwhile.
herdr-app do layout.switch --name main >/dev/null
cp -r themes backgrounds layouts mods AGENTS.local.md "$app/"

# Adds our shortcuts to keys.json and leaves every other section alone.
python3 - keys.json "$app/keys.json" <<'PY'
import json, os, shutil, sys
ours, target = sys.argv[1:]
keys = json.load(open(target)) if os.path.exists(target) else {}
merged = {**keys, **json.load(open(ours))}
if merged != keys:
    if keys and not os.path.exists(target + ".bak"):
        shutil.copy(target, target + ".bak")
    with open(target + ".new", "w") as f:
        json.dump(merged, f, indent=2)
    os.replace(target + ".new", target)
PY

# The Fresh editor: settings you changed there are kept, snippets come from here.
fresh="${XDG_CONFIG_HOME:-$HOME/.config}/fresh"
mkdir -p "$fresh/snippets" "$HOME/.local/bin"
[ -e "$fresh/config.json" ] || cp fresh/config.json "$fresh/"
cp fresh/snippets/*.json "$fresh/snippets/"
install -m 755 fresh/snippets-ls "$HOME/.local/bin/"

for mod in mods/*/; do herdr-app check "$app/$mod"; done
herdr-app do layout.switch --name tokyo
