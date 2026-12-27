#!/bin/bash
# Builds Proteus and installs it for this user, next to the original Jellyfin app.
# Needs, from Flathub: org.flatpak.Builder, org.kde.Sdk//6.11, io.qt.qtwebengine.BaseApp//6.11
# Build files go next to the project folder: build-app and build-state.
ROOT=$(cd "$(dirname "$0")/.." && pwd)
OUT=$(dirname "$ROOT")
# FLATPAK_USER_DIR: the Flatpak version of the builder otherwise looks in its own folder.
exec nice -n 10 flatpak run --env=FLATPAK_USER_DIR="$HOME/.local/share/flatpak" \
    --command=flatpak-builder org.flatpak.Builder --user --install --force-clean --ccache \
    --disable-rofiles-fuse --state-dir="$OUT/build-state" "$OUT/build-app" \
    "$ROOT/proteus/io.github.zeysmockingjay.Proteus.yml"
