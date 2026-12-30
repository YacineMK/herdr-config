# herdr-config

My setup for the [Herdr](https://herdr.dev) desktop app: Tokyo Night, a VS Code-style side panel and
shortcuts that stay out of the terminal's way.

## Install

```sh
git clone https://github.com/YacineMK/herdr-config && cd herdr-config
./install.sh
```

Open Herdr once before installing. The script copies the files into `~/.config/herdr-app`, adds the
shortcuts to your `keys.json` (the old one is kept as `keys.json.bak`) and switches to the `tokyo` layout.
Run it again after editing anything here. `ctrl-shift-l` cycles back to Herdr's own layouts.

It is made for Linux. It needs `python3`, the MesloLGS Nerd Font, and `gh` logged in for pull requests.

## Panels

| Keys | Panel | What it does |
|---|---|---|
| `ctrl-shift-e` | Explorer | Files of the focused terminal's folder, opened in `$EDITOR` (or micro) |
| `ctrl-shift-g` | Changes | Herdr's Git panel: diffs and commits |
| `ctrl-shift-d` | Servers | Dev servers running on this computer, opened in the browser |
| `ctrl-shift-r` | Pull requests | Your open GitHub pull requests and their checks |

Press the same keys again to close the panel. `ctrl-shift-s` splits the terminal down.

## Tests

```sh
node --test tests/*.test.mjs
```
