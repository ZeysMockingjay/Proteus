<div align="center">

<img src="../proteus/icon.png" alt="" width="96" />

# Proteus

**A clean, glassy desktop player for Jellyfin.**<br />
Every feature of the original, in silver and glass.

<sub>Based on <a href="https://github.com/jellyfin/jellyfin-desktop">Jellyfin Desktop</a> by the Jellyfin project and its contributors</sub>

<img src="../proteus/page/proteus.webp" alt="The connect screen of Proteus. A light moves behind a blade of glass as the pointer moves. It shines softly through haze, and the glass bundles it into bright lines" width="760" />

<sub>The light follows your pointer, and rests when you do. The glass really bends it.</sub>

<br />

<a href="https://buymeacoffee.com/MaximilianRosenbaum"><img src="../proteus/page/coffee.svg" alt="Buy me a coffee" height="48" /></a>

<sub>I build Proteus in my free time. If it makes your film night a little nicer, a coffee keeps me going.</sub>

</div>

## Features

- **Quick:** goes straight to your server. You see your home page in half the time, and at once whenever you come back to it
- **Quicker still:** turn on *Keep Proteus Ready* in Client Settings, and closing the window only puts it to sleep. The next time, it is back at once, right where you were
- **Light:** needs less memory, less of your processor and less of your disk, and cleans up after itself while you are away
- **Its own engine:** [a tuned mpv](https://github.com/ZeysMockingjay/proteus-libmpv), and [the fast ffmpeg of Deckard Player](https://github.com/timsoret/deckard-ffmpeg)
- **Answers at once:** play and pause take a few milliseconds. On Linux, the sound output stays awake during a break, so sound and picture start together, and films keep all of their 24 pictures per second
- **Exact colours:** [checked against known values](https://github.com/ZeysMockingjay/proteus-libmpv/blob/proteus/proteus/benchmark/README.md#are-the-colours-right), from DVD to HDR and Dolby Vision
- **Plays more formats directly** than a browser, so your server has to convert less. Films go straight to your graphics chip, and sound straight to your receiver if you like
- **One fine design** for every page, from the posters to the settings: thin lines, quiet glass, bright text. The player leaves the stage to the film. On GNOME, the window bar belongs to it too: it is made of the page behind it
- **Posters are there when you get to them:** what comes next is loaded in the direction you scroll, and libraries show no empty places at all in our test
- **Scrolls smoothly:** the page follows your finger more closely than in Jellyfin Desktop and in even steps, a wheel glides instead of jumping, and a flick runs out gently instead of stopping dead
- **Keeps up with your pointer:** the light follows it at once, and a poster only gets its buttons when you stay on it, not when you pass
- **Works with your server:** its theme and its add-ons stay. Only seasonal pictures and snow are left out
- **Libraries open sooner:** Proteus asks for their list while your pointer is on the link. The posters you see come first, and the rest follows while you look at them. A library you have opened before is on the screen right after the click, also after a new start
- **Films open sooner:** Proteus gets the page of a film while your pointer rests on its poster. Title, text and buttons are drawn right after the click, also for series and episodes, and after a film. While you read that page, it gets the first seconds of the film and the server's answer on how to play it. If you left it halfway, it gets them from there
- **Search is always there:** a field in the middle of the bar. Just type, or press *Ctrl F*
- **Finds your language:** the audio button is there for every film, with the language you prefer right next to it
- **Says hello:** a short greeting that fits the time of day, while the first posters load. Your name and the switch are in Client Settings. *Welcome Screen* in the menu of your user brings back the light and the logo whenever you like
- **Updates that don't get in the way:** a small message says when a new version is ready. One click restarts Proteus and brings your film back at the same place
- **Three themes:** *Proteus Lens*, *Proteus Glass* with more glass, and *Legacy Jellyfin* for the plain original look
- **Keeps itself up to date** in the background: new versions are built and tested on GitHub, and load while you use the app
- Installs next to Jellyfin Desktop, and can take over its login

<div align="center">

<img src="../proteus/page/controls.webp" alt="The settings in a window with a bar of glass. The buttons of the window light up under the pointer, the page glides up and down, and a list opens from its glass field" width="760" />

<sub>The window bar, fields and lists are glass too. They light up where your pointer is.</sub>

<br />

<img src="../proteus/page/player.webp" alt="A film in Proteus: a moonlit lake fills the window. Below it are a thin line for the time, with small gaps between the chapters, and one row of fine symbols" width="760" />

<sub>The film comes first. The controls are one thin line and one row of symbols, and disappear when you rest.</sub>

</div>

## Compared with Jellyfin Desktop

<img src="../proteus/page/comparison.svg" alt="From the start until you see your home page, it takes 6.3 seconds in Jellyfin Desktop and 3.3 seconds in Proteus. If Proteus is kept ready, opening it again takes 55 milliseconds. Going back to the home page takes 1.5 seconds and 8 milliseconds. A library is there with its posters after 1.5 seconds and 0.2 seconds. While you scroll the home page quickly, 58 % of the posters in the window are still empty, and 2 %. After Play, the film runs after 1.9 seconds and 0.5 seconds. An open home page uses 116 % of a processor core and 6 %. An H.264 film uses 58 % and 29 %. A 10 bit HEVC film uses 82 % and 64 %. Memory with the home page open is 626 and 519 MB. While you scroll, the page is 41 and 23 milliseconds behind your finger. A mouse wheel gets 19 and 59 pictures a second." width="1000" />

<sub>Proteus 1.12.0, measured with the default settings on a laptop from 2016 in its balanced power mode, where 10 bit films are decoded by the processor. The home page was measured in December, on a server whose KefinTweaks add-on lets it snow. Proteus leaves the snow out. Without it, the open page is 17 % and 10 %. *Kept ready* is a setting that is off by default: Proteus then sleeps instead of closing, and keeps its memory. After a start and on the way back, Proteus first shows the home page as it was the last time, and swaps in the new one when that is complete. [All numbers, and how to repeat the test](../proteus/benchmark/README.md)</sub>

## The engine: proteus-libmpv

Every film in Proteus plays through [proteus-libmpv](https://github.com/ZeysMockingjay/proteus-libmpv), its own tuned version of [mpv](https://mpv.io). Films start and jump much sooner, also from a server that is far away, and the graphics chip has less to do. When the processor has to decode a film, the graphics chip reads the pictures right where they were written, without a copy.

<a href="https://github.com/ZeysMockingjay/proteus-libmpv"><img src="../proteus/page/libmpv.svg" alt="Compared with mpv 0.42: the first picture of a film appears after 51 instead of 155 milliseconds, and after 401 instead of 780 if the film is on a distant server. A jump takes 16 instead of 20 milliseconds, and 112 instead of 210 on a distant server. For each picture, the graphics chip works 6.1 instead of 6.7 milliseconds with a 1080p film, and 7.0 instead of 23.6 milliseconds with a 4K film." width="1000" /></a>

<sub>The engine alone, compared with mpv 0.42 on the same laptop. [All numbers](https://github.com/ZeysMockingjay/proteus-libmpv/blob/proteus/proteus/benchmark/README.md)</sub>

## Installation

### Windows

Get `Proteus-…-setup.exe` from the [latest release](https://github.com/ZeysMockingjay/Proteus/releases/latest) and start it. It needs Windows 10 or 11 and no administrator. Windows may warn about an unknown publisher, because the file is not signed: choose *More info*, then *Run anyway*. There is also a `portable.zip` that runs without installing, but does not update itself.

The engine is the same as on Linux. The window has the frame of Windows, in the color of Proteus.

### Linux

With [Flatpak](https://flatpak.org/setup/), for PCs with an Intel or AMD processor (x86_64):

```sh
flatpak remote-add --user --if-not-exists flathub https://dl.flathub.org/repo/flathub.flatpakrepo
flatpak install --user https://zeysmockingjay.github.io/Proteus/proteus.flatpakref
```

New versions come from the same place. Proteus asks once whether it may update itself, and then loads them in the background.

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

To build it yourself on Linux: the first time downloads about 5 GB of tools and takes up to half an hour, later ones take a few minutes.

```sh
flatpak install --user flathub org.flatpak.Builder org.kde.Sdk//6.11 io.qt.qtwebengine.BaseApp//6.11
git clone https://github.com/ZeysMockingjay/Proteus.git
Proteus/proteus/build.sh
```

- [`native/proteusLens.js`](../native/proteusLens.js) is the look *Proteus Lens*, on top of [`native/proteusTheme.js`](../native/proteusTheme.js), which is *Proteus Glass*, [`native/proteusIcons.js`](../native/proteusIcons.js) the symbols, [`native/proteusGlass.js`](../native/proteusGlass.js) the glass of the logo, [`native/proteusLists.js`](../native/proteusLists.js) the lists, and [`native/proteusFog.js`](../native/proteusFog.js) the light on the login screens.
- [`src/ui/WindowBar.qml`](../src/ui/WindowBar.qml) and [`src/ui/WindowFrame.cpp`](../src/ui/WindowFrame.cpp) are the window bar, the round corners and the shadow, and [`src/ui/Scrolling.cpp`](../src/ui/Scrolling.cpp) is the way the page scrolls. `PROTEUS_SYSTEM_FRAME=1` brings back the bar that Qt draws.
- [`native/proteusSpeed.js`](../native/proteusSpeed.js) rewrites slow style rules of themes and add-ons and spares them needless work, and [`native/proteusMemory.js`](../native/proteusMemory.js) cleans up while nobody uses the page. Both can be turned off in Client Settings.
- [`native/proteusHome.js`](../native/proteusHome.js) keeps copies of the home page and of the libraries and shows them until the real ones are ready, [`native/proteusQuick.js`](../native/proteusQuick.js) draws the page of a film until the real one is there, and [`src/system/DesktopActivation.cpp`](../src/system/DesktopActivation.cpp) lets the desktop wake Proteus up.
- [`native/proteusCards.js`](../native/proteusCards.js) shows a library after its first posters are built, and loads the next ones while the page is quiet.
- [`native/proteusAhead.js`](../native/proteusAhead.js) fetches what will probably be needed next, also the first seconds of a film ([`native/proteusWay.js`](../native/proteusWay.js) tells it when the page changes), and [`native/proteusPlayer.js`](../native/proteusPlayer.js) are the menus of the player.
- [`native/proteusWelcome.js`](../native/proteusWelcome.js) is the greeting, [`native/proteusLight.js`](../native/proteusLight.js) the light behind the small logo (drawn once from the login screen by [`proteus/light.mjs`](../proteus/light.mjs)), [`native/proteusAbout.js`](../native/proteusAbout.js) the card in Client Settings.
- [`proteus/windows/setup-look.iss`](../proteus/windows/setup-look.iss) is the window of the Windows setup, in front of the normal wizard of Inno Setup, and [`setup-look.py`](../proteus/windows/setup-look.py) draws its pictures.
- [`src/system/UpdateComponent.cpp`](../src/system/UpdateComponent.cpp) gets updates: from Flatpak on Linux, and from the releases of this project on Windows. For a new version, raise [`proteus/VERSION`](../proteus/VERSION), write what is new into `proteus/releases/v1.6.0.md` and the [app description](../proteus/io.github.zeysmockingjay.Proteus.metainfo.xml), and push it. Then start the release with `git push origin HEAD:refs/tags/v1.6.0`. (Don't use `git tag` for that: the old versions of Jellyfin have the same names.) GitHub builds, installs and tests both versions, and publishes them.
- [Would Proteus be faster in Rust?](../proteus/RUST.md) Measured, and answered.
- [`src/player/MpvLibrary.cpp`](../src/player/MpvLibrary.cpp) loads the player once there is something to see, so nobody waits for it.
- [`src/player/SoundWaker.cpp`](../src/player/SoundWaker.cpp) keeps the sound output awake while a film is paused, so that Bluetooth headphones are ready at once.
- [`proteus/windows.sh`](https://github.com/ZeysMockingjay/proteus-libmpv/blob/proteus/proteus/windows.sh) of proteus-libmpv builds the engine for Windows. GitHub runs it for every new version of the engine.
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

The font is [Geist](https://github.com/vercel/geist-font) by Vercel, under the [SIL Open Font License](../proteus/fonts/OFL.txt). The light on the login screens follows [Importance Sampling Techniques for Path Tracing in Participating Media](https://doi.org/10.1111/j.1467-8659.2012.03148.x) (Kulla and Fajardo, 2012) for the haze, and [Caustics Mapping](https://doi.org/10.1109/TVCG.2007.32) (Shah, Konttinen and Pattanaik, 2007) for the glass.

Films play through [mpv](https://mpv.io) and [ffmpeg](https://ffmpeg.org), with the ffmpeg improvements that Tim Soret made for [Deckard Player](https://deckardplayer.com).

Some ideas come from other people who make Jellyfin faster: building a library bit by bit and loading posters ahead from [the desktop client of drodriguez97](https://github.com/drodriguez97/jellyfin-desktop), and looking for controllers less often from [the fork of Alex Stapleton](https://github.com/AlexStapleton/jellyfin-desktop).

Proteus is not made or supported by the Jellyfin project. Found a bug? Please [report it here](https://github.com/ZeysMockingjay/Proteus/issues), not to Jellyfin.

[GPL-2.0](../LICENSE), like Jellyfin Desktop
