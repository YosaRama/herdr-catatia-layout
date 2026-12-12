#!/bin/sh
# Copies this layout into Herdr. Re-runnable: it replaces only what it owns.
#   ./install.sh [herdr config dir]     (default: ~/.config/herdr-app)
set -e

HERE=$(cd "$(dirname "$0")" && pwd)
APP="${1:-$HOME/.config/herdr-app}"
CONF="$HOME/.config/herdr-space-folders.json"

[ -d "$APP" ] || { echo "no Herdr at $APP"; exit 1; }
mkdir -p "$APP/mods" "$APP/layouts"

for m in sidebar-catatia folder-edit files-catatia; do
  rm -rf "$APP/mods/$m"
  cp -R "$HERE/mods/$m" "$APP/mods/$m"
  echo "mod  -> $APP/mods/$m"
done

cp "$HERE/layouts/catatia.json" "$HERE/layouts/catatia.svg" "$APP/layouts/"
echo "layout -> $APP/layouts/catatia.json"

if [ -f "$CONF" ]; then
  echo "folders: kept your $CONF"
else
  cp "$HERE/folders.example.json" "$CONF"
  echo "folders: wrote the example $CONF"
fi

echo
echo "switch to it:  herdr-app do layout.switch '{\"name\":\"catatia\"}'"
