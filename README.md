# herdr-catatia-layout

My Herdr layout: the Over9k sidebar, plus collapsible and nestable folders over the
space rows, plus a dialog to manage those folders from the UI.

```
CATATIA
  Prayer365
    prayer-365-dashboard
    prayer-365-mobile-app
WEARESECTION
  Senoko Energy
    senoko-backend
```

## What is in here

| Path | What it is |
| --- | --- |
| `mods/sidebar-catatia/` | Copy of the Over9k "Spaces" sidebar mod with the folder layer added |
| `mods/folder-edit/` | The New folder / Edit folder dialog (name, icon, path rule, parent, delete) |
| `layouts/catatia.json` | The layout tree; only the sidebar points at our mod, everything else still uses Over9k's mods |
| `folders.example.json` | Starting folder definitions, copied only when no config exists yet |
| `install.sh` | Copies the mods and layout into the Herdr config |

## Install on another device

```sh
git clone https://github.com/YosaRama/herdr-catatia-layout.git
cd herdr-catatia-layout
./install.sh
herdr-app do layout.switch '{"name":"catatia"}'
```

Needs Herdr 0.1.21 or newer. Restart Herdr if the sidebar looks empty.

## Using the folders

- **Right-click a folder row** → Edit folder: name, emoji or image path, path rule, parent, or Delete.
- **Right-click the "This computer" header** → New folder at top level.
- **Chevron on a folder row** folds and unfolds the whole branch.
- **`+` on a folder row** opens a new space at that folder's path. The `+` on the computer header is Herdr's own: a new space.
- Folders and their fold state survive restarts.
- **Hermes sessions show their sub-agents.** A Hermes terminal is drawn as an agent row
  (its launcher is python, so the title identifies it), and each `delegate_task` child gets
  a row under it: the goal, how long it has run, `done` for two minutes after it finishes.
  The rows come from `~/.hermes/state.db`, matched by the folder the session runs in.
- **Hermes background commands and cron runs are rows too**, one level in under the same
  agent, from `~/.hermes/processes.json` and `~/.hermes/cron/executions.db`. Running only.
  Icons tell them apart: robot = sub-agent (nothing to stop), CPU chip = background command
  (labelled `command`), clock = cron run (labelled `cron`). A click opens the log; hovering
  `command` or `cron` shows an X that kills the real process. A sub-agent cannot be stopped
  from here — Hermes has no cancel — so it has no X.
- An agent's children stay folded: click the small count chip on the agent row to open them.

### How a space picks its folder

`match` holds one or more path rules, separated by commas. `~` means the home folder
of any user, `*` matches one path segment, and a rule without a leading `/` or `~`
matches a folder name at any depth. The deepest matching rule wins, so
`~/Documents/PROJECT/CATATIA/prayer365` beats `~/Documents/PROJECT/CATATIA`.

Spaces that match no rule but live under `~/Documents/PROJECT` still group by their
top folder there, with no config needed. Everything else stays unfiled.

### Folders the path made

Ones that came from a path (like `WEARESECTION` before it is renamed) are not in the
config. Edit one and it becomes a real entry; delete one and it goes on `hidden`, so
the path cannot bring it back.

## Files it writes

- `~/.config/herdr-space-folders.json` — folders, `hidden` list, `at` timestamp. The
  sidebar reads it again every 8 seconds, so edits show up without a restart.

## Notes

- Mods must be **copied** into `~/.config/herdr-app/mods/`, never symlinked: a
  symlinked mod is not watched and never reloads.
- This sidebar is a frozen copy of Over9k's. Over9k updates do not touch it, which is
  the point, but their sidebar fixes also will not arrive. To take one: diff the new
  `over9k/main.js` against `~/.config/herdr-app/mods/over9k.bak-*` and merge by hand.
- `mods/over9k.bak-spacefolders-181525` on the machine that built this is the clean
  Over9k sidebar the folder layer was cut into.
- `gpui-kit.d.ts` is shipped by Herdr and is ignored here.
