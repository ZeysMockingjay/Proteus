# Proteus

A glassy desktop player for Jellyfin, based on [Jellyfin Desktop](https://github.com/jellyfin/jellyfin-desktop).
It keeps every feature of the original. Unofficial: not made or supported by the Jellyfin project.

## What is different

- Own name, icon and Flatpak ID, so it installs next to the original app
- Silver glass look (`native/proteusTheme.js`), on top of the theme of your server.
  Switch it off with "Glass Look" in Client Settings.
- The connect screen in the same style

The settings file, the user agent and the client name sent to the server are unchanged on
purpose: copied logins keep working, and so do rules on the server.

## Build

    proteus/build.sh

## Get new versions of Jellyfin Desktop

    git fetch upstream
    git merge upstream/master

`upstream` is https://github.com/jellyfin/jellyfin-desktop.git. Changes to the original files
are kept small, so this should rarely conflict.

Licensed under GPL-2.0, like Jellyfin Desktop.
