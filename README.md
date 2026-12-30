# herdr-config

My setup for the [Herdr](https://herdr.dev) desktop app, made for backend work: projects split into Work and
Personal, and Git, Docker, pull requests and dev servers one key away from the terminal.

![The whole window: grouped spaces, agents and music on the left, a terminal in the middle, files and Docker on the right](images/overview.png)

## Install

Open Herdr once, then:

```sh
git clone https://github.com/YacineMK/herdr-config && cd herdr-config
./install.sh
```

The script copies the files into `~/.config/herdr-app`, adds the shortcuts to your `keys.json` (the original is
kept as `keys.json.bak`) and switches to the `tokyo` layout. `ctrl-shift-l` cycles back to Herdr's own layouts.

**Needs:** Linux, `python3` and the MesloLGS Nerd Font. Pull requests also need `gh`, logged in.

## Spaces

<img src="images/spaces.png" width="330" align="right" alt="The menu of a space, with Move to Personal and New group">

Spaces sit under **Work** and **Personal**.

- Projects inside a `work/` or `personal/` folder go to their group on their own.
- Drag a space to another group, or right-click it and pick **Move to**.
- Right-click a space for **New group…**, or a group's name to rename or remove it.
- Click a group's name to fold it. Its **+** opens a new space there.

<br clear="right">

## Panels

![The Files, Changes, Docker and Pull requests panels](images/panels.png)

| Keys | Panel | What it does |
|---|---|---|
| `ctrl-shift-e` | Files | The terminal's folder with Git colors. A click opens the file in `$EDITOR` (or micro) |
| `ctrl-shift-g` | Changes | Diffs and commits |
| `ctrl-shift-d` | Docker | Containers by Compose project: start, stop, restart, or click for logs |
| `ctrl-shift-r` | Pull requests | Your open GitHub pull requests and their checks |
| `ctrl-shift-s` | | Splits the terminal down |

Open any mix of them, from the keyboard or the buttons at the top right. The same keys close a panel.

The sidebar also lists the dev servers running on this computer, and controls for what Spotify, YouTube or any
other player is playing.

## Look

![The Night, Dusk and Aurora skies](images/skies.png)

**Settings > Look** switches the sky between Night, Dusk, Aurora and Off.

## Change it

| To change | Edit |
|---|---|
| Colors | `themes/tokyo-night.json` |
| Shortcuts | `keys.json` |
| Where things sit | `layouts/tokyo.json` |
| Skies | `backgrounds/`, then restart Herdr |
| Panels | `mods/` |

Run `./install.sh` again after an edit.

## Credits

- The look is inspired by [herdr-code](https://github.com/hexxt-git/herdr-code).
- `mods/tab-row` and parts of `mods/space-groups` come from [Herdr](https://github.com/herdrdev/herdr-app), under Apache-2.0 ([license](mods/tab-row/LICENSE)).
- File icons are from [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme), under MIT ([license](mods/explorer/material/LICENSE)).
