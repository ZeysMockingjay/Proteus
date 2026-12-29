#!/bin/bash
# Builds Proteus and installs it for this user, next to the original Jellyfin app.
# Needs, from Flathub: org.flatpak.Builder, org.kde.Sdk//6.11, io.qt.qtwebengine.BaseApp//6.11
# Build files go next to the project folder: build-app, build-state and build-repo.
# Extra options go to the builder. BRANCH=test builds a second version next to the normal one,
# INSTALL=no only builds.
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
OUT=$(dirname "$ROOT")
APP=io.github.zeysmockingjay.Proteus
BRANCH=${BRANCH:-master}
# FLATPAK_USER_DIR: the Flatpak version of the builder otherwise looks in its own folder.
nice -n 10 flatpak run --no-documents-portal --env=FLATPAK_USER_DIR="$HOME/.local/share/flatpak" \
    --command=flatpak-builder org.flatpak.Builder --user --force-clean --ccache \
    --disable-rofiles-fuse --state-dir="$OUT/build-state" --default-branch="$BRANCH" \
    --repo="$OUT/build-repo" "$@" "$OUT/build-app" "$ROOT/proteus/$APP.yml"
[ "$INSTALL" = no ] && exit 0
# Installed by the Flatpak of this computer. The builder would write its own path into the
# launcher, and the desktop hides launchers that it can not start.
flatpak install --user --noninteractive --reinstall "$OUT/build-repo" "$APP//$BRANCH"
# The version that was installed last gets the icon. That must stay the normal one.
if [ "$BRANCH" != master ] && flatpak info --user "$APP//master" > /dev/null 2>&1; then
    flatpak make-current --user "$APP" master
fi
grep -q '^Exec=/app/' "$HOME/.local/share/flatpak/exports/share/applications/$APP.desktop" && { echo 'The launcher is broken'; exit 1; }
exit 0
