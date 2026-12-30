# herdr-config

My setup for the [Herdr](https://herdr.dev) desktop app: near-black with Tokyo Night colors, floating cards
and a night sky behind the sidebar. Shortcuts stay out of the terminal's way.

## Install

```sh
git clone https://github.com/YacineMK/herdr-config && cd herdr-config
./install.sh
```

Open Herdr once before installing. The script copies the files into `~/.config/herdr-app`, adds the
shortcuts to your `keys.json` (your original is kept as `keys.json.bak`) and switches to the `tokyo` layout.
Run it again after editing anything here. `ctrl-shift-l` cycles back to Herdr's own layouts.

It is made for Linux. It needs `python3`, the MesloLGS Nerd Font, and `gh` logged in for pull requests.

## Panels

| Keys | Panel | What it does |
|---|---|---|
| `ctrl-shift-e` | Files | The focused terminal's folder with git colors, opened in `$EDITOR` (or Fresh) |
| `ctrl-shift-g` | Changes | Herdr's Git panel: diffs and commits |
| `ctrl-shift-d` | Docker | Containers by Compose project: start, stop, restart, or click for logs |
| `ctrl-shift-r` | Pull requests | Your open GitHub pull requests and their checks |

Open any mix of them, from the keyboard or the buttons at the top right. The same keys close a panel.
`ctrl-shift-s` splits the terminal down. Dev servers running on this computer are listed in the sidebar,
above what Spotify, YouTube or any other player is playing, with controls (through `busctl`, part of systemd).

## Editor

[Fresh](https://github.com/sinelaw/fresh) with VS Code keys, Tokyo Night, and completion, errors and snippets for Go and Python.
Install it with its [script](https://github.com/sinelaw/fresh#installation), then the language servers:

```sh
GOBIN=~/.local/bin go install golang.org/x/tools/gopls@latest
uv tool install basedpyright
uv tool install ruff
```

Snippets are in `fresh/snippets/`, in VS Code's format. Type a prefix such as `iferr`, `tdt` or `ifmain`, then Tab.
Language servers start once you trust a project, which Fresh asks the first time. `install.sh` never replaces
an existing `~/.config/fresh/config.json`.

## Look

Settings > Look switches the sky between Night, Dusk, Aurora and Off, and the space tiles between letters
and colors. Colors live in `themes/tokyo-night.json`. After editing a picture in `backgrounds/`, restart Herdr.

## Tests

```sh
node --test tests/*.test.mjs
python3 -m unittest discover tests
```

## Credits

The look is inspired by [herdr-code](https://github.com/hexxt-git/herdr-code). `mods/tab-row` is adapted from
[Herdr](https://github.com/herdrdev/herdr-app)'s own tab row, under its Apache-2.0 [license](mods/tab-row/LICENSE). File icons are from
[Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme) ([MIT](mods/explorer/material/LICENSE)).
