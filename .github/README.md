<div align="center">

<img src="../proteus/icon.png" alt="" width="96" />

# Proteus

**A clean, glassy desktop player for Jellyfin.**<br />
Every feature of the original, in silver and glass.

<sub>Based on <a href="https://github.com/jellyfin/jellyfin-desktop">Jellyfin Desktop</a> by the Jellyfin project and its contributors</sub>

<img src="../proteus/page/proteus.webp" alt="The connect screen of Proteus. Light shines through fog behind a silver blade, and its rays swing around the blade as the pointer moves" width="760" />

<sub>The light on the login screen follows your pointer, and rests when you do.</sub>

<br />

<a href="https://buymeacoffee.com/MaximilianRosenbaum"><picture><source media="(prefers-color-scheme: dark)" srcset="../proteus/page/coffee-dark.svg" /><img src="../proteus/page/coffee-light.svg" alt="Buy me a coffee" height="48" /></picture></a>

<sub>I build Proteus in my free time. If it makes your film night a little nicer, a coffee keeps me going.</sub>

</div>

## Features

- Plays more formats directly, so your server has to convert less
- Hardware decoding and audio passthrough, through [mpv](https://mpv.io) and ffmpeg
- A floating glass bar, silver buttons, and a fine line on the posters that lights up near your pointer
- Works with the theme and the add-ons of your server, but leaves out seasonal pictures and snow
- Installs next to Jellyfin Desktop, and can take over its login
- Prefer the plain look? Turn off *Glass Look* in Client Settings

## Compared with Jellyfin Desktop

<picture><source media="(prefers-color-scheme: dark)" srcset="../proteus/page/comparison-dark.svg" /><img src="../proteus/page/comparison-light.svg" alt="With an open home page, Jellyfin Desktop uses 36 % of a processor core and Proteus 11 %. Both start in 1.5 seconds. Jellyfin Desktop needs 596 MB of memory, Proteus 640 MB." width="1000" /></picture>

<sub>Measured in December, on a server whose KefinTweaks add-on lets it snow on the home page. Proteus leaves the snow out, and that saves most of the work. Films play the same in both. [All numbers, and how to repeat the test](../proteus/benchmark/README.md)</sub>

## Installation

For Linux with [Flatpak](https://flatpak.org/setup/). The first build downloads about 5 GB of tools. Later ones take a few minutes.

```sh
flatpak remote-add --user --if-not-exists flathub https://dl.flathub.org/repo/flathub.flatpakrepo
flatpak install --user flathub org.flatpak.Builder org.kde.Sdk//6.11 io.qt.qtwebengine.BaseApp//6.11
git clone https://github.com/ZeysMockingjay/Proteus.git
Proteus/proteus/build.sh
```

<details>
<summary>Take over your login from Jellyfin Desktop</summary>

Close both apps, and copy the profile before you start Proteus for the first time:

```sh
mkdir -p ~/.var/app/io.github.zeysmockingjay.Proteus/data
cp -r ~/.var/app/org.jellyfin.JellyfinDesktop/data/jellyfin-desktop ~/.var/app/io.github.zeysmockingjay.Proteus/data/
```

The two apps then share one login. If you sign out in one of them, you may have to sign in again in the other.

</details>

<details>
<summary>Change the code</summary>

- [`native/proteusTheme.js`](../native/proteusTheme.js) is the glass look, and [`native/proteusFog.js`](../native/proteusFog.js) the light on the login screens.
- [`proteus/logo.py`](../proteus/logo.py) draws the logo and puts it everywhere it is used.
- The user agent, the client name and the settings files are the same as in Jellyfin Desktop on purpose, so that logins and rules on the server keep working.

To get new versions of Jellyfin Desktop:

```sh
git remote add upstream https://github.com/jellyfin/jellyfin-desktop.git
git fetch upstream
git merge upstream/master
```

</details>

## Credits

Proteus is made by Maximilian Rosenbaum and based on **[Jellyfin Desktop](https://github.com/jellyfin/jellyfin-desktop)**, built over many years by the Jellyfin project and [its contributors](https://github.com/jellyfin/jellyfin-desktop/graphs/contributors). If you like the player itself, they deserve your thanks first.

Proteus is not made or supported by the Jellyfin project. Found a bug? Please [report it here](https://github.com/ZeysMockingjay/Proteus/issues), not to Jellyfin.

[GPL-2.0](../LICENSE), like Jellyfin Desktop
