# Benchmark

Compares [Jellyfin Desktop](https://github.com/jellyfin/jellyfin-desktop) with Proteus: how long they take to start, to open a library and to open a film, what they use while the home page is open and nobody touches it, how smoothly that page scrolls, and how much work a film is.

## Results

Jellyfin Desktop 2.0.0 and Proteus 1.12.0, on Ubuntu 26.10 and an Intel Core i7-6500U with HD Graphics 520, in the balanced power mode. Measured on 31 December 2026 in 3 rounds, 6 for the starts, and with five films in each round for opening films (only 2 rounds count for Proteus: in the third, the benchmark did not find the 13th poster). The apps took turns, so both had the same conditions. How fast the server answers differs between days, so compare the numbers within this table, not with older versions. In the balanced mode, the processor runs slower, and both apps need a larger part of it than in the results of 1.6.0. Opening films was measured again after its last change, the rest a few hours earlier.

| Median (range) | Jellyfin Desktop | Proteus |
|---|---|---|
| Start until you see your home page | 6.3 s (6.2 s to 7.6 s) | 3.3 s (3.3 s to 3.4 s) |
| Opening it again, kept ready | 2.9 s (2.8 s to 3.1 s) | 55 ms (25 ms to 59 ms) |
| Back to the home page | 1.5 s (1.4 s to 1.5 s) | 8 ms (8 ms to 9 ms) |
| Opening a library, with its posters | 1.5 s (1.5 s to 1.5 s) | 0.2 s (0.2 s to 0.2 s) |
| Posters still empty while you scroll | 58 % (47 % to 79 %) | 2 % (2 % to 2 %) |
| Play until the film runs | 1.9 s (1.9 s to 1.9 s) | 0.5 s (0.4 s to 0.6 s) |
| An open home page | 116 % (82 % to 126 %) | 6 % (6 % to 9 %) |
| Playing a film, H.264 | 58 % (48 % to 60 %) | 29 % (29 % to 29 %) |
| Playing a film, HEVC with 10 bit | 82 % (82 % to 86 %) | 64 % (63 % to 64 %) |
| Memory with the home page open | 626 MB (623 MB to 629 MB) | 519 MB (517 MB to 524 MB) |
| Touchpad: page behind your finger | 41 ms (39 ms to 44 ms) | 23 ms (22 ms to 25 ms) |
| Mouse wheel: pictures a second | 19 (18 to 19) | 59 (59 to 59) |
| Start until your server shows up | 2.9 s (2.8 s to 3.1 s) | 1.6 s (1.6 s to 1.8 s) |
| Start until the first real posters | 4.9 s (4.8 s to 5.7 s) | 4.4 s (4.2 s to 4.6 s) |
| Home page, wait for a poster while scrolling | 662 ms (453 ms to 669 ms) | 12 ms (12 ms to 14 ms) |
| Library, posters still empty while scrolling | 30 % (18 % to 33 %) | 0 % (0 % to 0 %) |
| Opening a library for the first time after a start | 1.9 s (1.7 s to 2.6 s) | 0.9 s (0.8 s to 1.0 s) |
| Opening a library, first posters in place | 0.5 s (0.4 s to 0.5 s) | 0.2 s (0.2 s to 0.2 s) |
| Click on a poster until its page is there | 0.9 s (0.9 s to 1.0 s) | 0.3 s (0.3 s to 0.3 s) |
| Play until the player can be used | 2.2 s (2.1 s to 2.5 s) | 0.4 s (0.4 s to 0.4 s) |
| Start until the connect form, without a server | 1.2 s (1.2 s to 1.5 s) | 1.0 s (1.0 s to 1.1 s) |
| A film of the server in the player, H.264 | 80 % (79 % to 80 %) | 33 % (32 % to 34 %) |
| Memory of that | 667 MB (662 MB to 671 MB) | 570 MB (564 MB to 571 MB) |
| Memory during a film, H.264 | 417 MB (417 MB to 418 MB) | 379 MB (378 MB to 379 MB) |
| Memory during a film, HEVC with 10 bit | 497 MB (493 MB to 499 MB) | 537 MB (535 MB to 538 MB) |
| Touchpad: how uneven the steps are | 55 % (50 % to 61 %) | 20 % (15 % to 26 %) |
| Mouse wheel, first movement after | 67 ms (65 ms to 75 ms) | 60 ms (57 ms to 60 ms) |
| Touchpad, pictures a second | 56 (55 to 57) | 59 (58 to 60) |
| Touchpad, longest pause | 65 ms (50 ms to 68 ms) | 40 ms (39 ms to 42 ms) |
| Longest pause while scrolling and loading | 185 ms (185 ms to 189 ms) | 105 ms (105 ms to 115 ms) |
| Pictures a second while scrolling and loading | 37 (37 to 38) | 53 (52 to 54) |
| Back to the home page, first real posters | 201 ms (186 ms to 220 ms) | 190 ms (150 ms to 275 ms) |
| Back to the home page, all real posters | 1.5 s (1.4 s to 1.5 s) | 0.6 s (0.6 s to 0.6 s) |
| An open home page, without snow | 17 % (16 % to 18 %) | 10 % (8 % to 11 %) |

Median, and the lowest and highest value in brackets.

## What the numbers mean

100 % is one processor core. This laptop has two, which can do two things each. Both apps get the same window: the whole screen (1920 × 1080) for everything with a server and for scrolling, and 1280 × 720 for the rest.

- **Start until you see your home page:** from the start command until at least five posters can be seen in the window with their pictures, and nothing is in front of them. Proteus first shows a copy of the page as it was the last time, and swaps it for the real one once that has all its pictures. The copy can be clicked. The greeting in front of it stays for about a second, and that time is included. When the real posters come in is a line of its own: *first real posters*.
- **Start until your server shows up:** from the start command until the page of the server is drawn for the first time, signed in. The browser engine notes that moment itself. Proteus loads the saved server at once, while Jellyfin Desktop asks it two questions first. This number and the next one depend on the server and the network, but both apps used the same ones, in turns.
- **Opening it again, kept ready:** the setting *Keep Proteus Ready* is on, and the window was closed 8 seconds before. This is the time from a click on the icon, which reaches Proteus through D-Bus, until the page has handed its first picture to the screen. Until version 1.2.0, the icon had to start a second Proteus in a sandbox of its own to wake up the first one, and that took 0.3 seconds. Proteus slept in the meantime, with 0.1 % of a processor core and about as much memory as before. Jellyfin Desktop has no such setting on Linux, so its number is the normal start until its server shows up.
- **Opening a film:** like a person would. The pointer goes to a poster on the home page and rests there for less than a second, then clicks. Two seconds later, it clicks *Play*. Each round opens five films of the server, and the middle one counts. Both apps open the same films, and the server is never told about it, so nothing is marked as watched.
  - *Its page is there* when the title and the *Play* button can be seen. Proteus asks for them while the pointer rests on the poster. Jellyfin Desktop asks after the click.
  - *The player can be used* when its controls can be seen. Jellyfin Desktop shows them after the film has started. Proteus shows them at once, so you can go back or change something while the film is still loading.
  - *The film runs* when mpv says so. Proteus prepares the film while you read its page: it asks the server how to play it, connects to it and loads the first seconds. The answer is only used for exactly the same film, place, sound and subtitles.
- **Posters while you scroll:** a finger scrolls the page quickly for 2.5 seconds, first on the home page, 4 seconds after its first posters, and then in the library of films. The page notes when a poster comes into the window and when its picture is really loaded. *Still empty* is the part of all that time without a picture: 100 % would mean that you see none at all. *Wait for a poster* is that time for an average poster. Proteus loads what comes next in the direction of the finger, and asks for posters of the home page in the quality that Jellyfin uses everywhere else (90 instead of 96), which are about 40 % smaller.
- **Opening a library:** from the home page to the library of films, three times in each round after a first visit, which has its own line. The pointer rests on the link for 0.3 seconds, then clicks. Proteus asks the server for the list while it rests there. *First posters in place* is when at least five posters of the window have their place, still without pictures. *With its posters* is when every poster in the window has its picture. Proteus builds the posters you see first and the rest a moment later, and loads the next pictures while the page is quiet.
- **Playing a film, H.264:** a 1080p film with 15 Mbit/s. The graphics chip decodes it in both apps. Jellyfin Desktop copies every picture back to the processor and then to the graphics chip again. Proteus shows it directly. In Jellyfin Desktop, you can choose that in the settings as well (Hardware Decoding: enabled). This is a comparison of the defaults.
- **Playing a film, HEVC with 10 bit:** a 1080p film with 10 Mbit/s. This graphics chip can't decode it, so the processor does. The difference comes from [Deckard's ffmpeg](https://github.com/timsoret/deckard-ffmpeg) and [proteus-libmpv](https://github.com/ZeysMockingjay/proteus-libmpv). With a newer graphics chip, both films are like the first one. Both are measured without a sound output. With one, both apps needed 4 points more for the first film in version 1.6.0.
- **A film of the server in the player:** the two lines above it play a film without a server, to compare only the players. Here, the app is signed in, a film of the server is opened from its page, and its controls are hidden after a few seconds without the mouse. So this is what a film really needs. Both apps get the same local film with 1080p instead of the one from the server, which doesn't hear about it. Most of the difference comes from the page: in Jellyfin Desktop, it writes the time and moves the timeline several times a second, even while nobody can see them. Since version 1.6.0, Proteus waits with that until the controls come back.
- **An open home page:** on the test server, the add-on [KefinTweaks](https://github.com/ranaldsgift/KefinTweaks) lets it snow on that page in December. Proteus doesn't load the snow, and that is where most of the difference comes from. The line "without snow" shows both apps after the snow was stopped. What is left is the picture behind the page, which changes every ten seconds. Proteus needs less for it: the change is drawn in ten steps instead of about fifty, and a blur behind the progress bars that nobody can see is left out.
- **Memory during a film, HEVC with 10 bit:** the one line where Proteus needs more, about 40 MB. Its decoder keeps more pictures in memory that the graphics chip reads directly.
- **Start until the connect form:** the same without a server, with an empty profile.
- **Memory:** of the app and everything it starts, including the pages, with shared memory counted once. Program files that are in memory count in full, even if another app uses the same ones at the moment. (Before version 1.0.0, they were divided between the apps, so those numbers were lower for both.) What the graphics driver keeps for itself is not included, because the system doesn't show it there. The one exception: since version 1.6.0, the decoder of Proteus writes its pictures right into that memory, so they do count. The home page is open and has been left alone for 14 seconds. Proteus cleans up after 5 seconds without a click or a key. During a film, it is measured without a server, so only the player counts.
- **Back to the home page:** from the search, until at least five posters can be seen with their pictures. In Proteus, they are first those of the copy. The lines with *real posters* are about the page itself: until its first posters have their place, and until it has all posters it starts with. `back_posters` in the results is their number. Most of them are below the visible part.
- **Longest pause while scrolling and loading:** the page goes to the search and back to the home page, and is scrolled while the posters come in. This is the longest time without a new picture. In a Flatpak, Qt always prepares the page for screen readers, which takes up to a tenth of a second at a time. Proteus only does that while a screen reader is running.

- **Space on the disk:** on Linux, Proteus takes 264 MB (372 in version 1.4.0) and Jellyfin Desktop 336 MB, without the runtime from KDE that both share. Proteus leaves out what neither the app nor a page ever loads: developer tools, translations of Qt's own windows, encoders.

How the first picture of a film got faster is measured [in proteus-libmpv](https://github.com/ZeysMockingjay/proteus-libmpv/blob/proteus/proteus/benchmark/README.md).

**What is about the same as in Jellyfin Desktop:** the first movement after a step of the wheel, and the pictures a second with a touchpad once the page is loaded. A 10 bit film needs almost as much memory: 468 MB, and 500 in Jellyfin Desktop.

## Compared with Proteus 1.5.4

Both versions on the same day, in turns, 4 to 7 rounds each. This is the fair way to see what changed.

| Median | 1.5.4 | 1.6.0 | |
|---|---|---|---|
| A film of the server in the player, H.264 | 15.6 % | 11.6 % | −25 % |
| Memory of that | 582 MB | 558 MB | −4 % |
| Playing a film, H.264 | 9.1 % | 9.4 % | about the same |
| Playing a film, HEVC with 10 bit | 63.5 % | 58.0 % | −9 % |
| Memory during a film, H.264 | 374 MB | 374 MB | about the same |
| Memory during a film, HEVC with 10 bit | 467 MB | 466 MB | about the same |
| Play until the film runs | 361 ms | 304 ms | −16 % |
| Play until the player can be used | 300 ms | 296 ms | about the same |
| Click on a poster until its page is there | 244 ms | 251 ms | about the same |
| Start until you see your home page | 3.05 s | 3.04 s | about the same |
| An open home page | 4.8 % | 4.7 % | about the same |
| Memory with the home page open | 513 MB | 516 MB | about the same |

This version is about films. The decoder now writes each picture where the graphics chip can read it, so nothing is copied any more ([how that works](https://github.com/ZeysMockingjay/proteus-libmpv/blob/proteus/proteus/benchmark/README.md#without-a-copy)). That helps films that the processor decodes. And while the controls are hidden, the page doesn't write the time or move the timeline, which helps all films. Everything else is as it was: an open home page has nothing left to save.

## Play, pause and lost pictures

Measured three times for each app with a 1080p film of numbered pictures, 24 a second, on a desktop with 60 pictures a second and a pretend sound output. The film shows its number as a bar code, so it can be seen in the finished pictures of the window which ones are missing.

| Median (range) | Jellyfin Desktop | Proteus |
|---|---|---|
| Click on the film until it stops or goes on | 307 ms (303 ms to 384 ms) | 6 ms (5 ms to 11 ms) |
| Lost pictures in 17 seconds | 5 (5 to 6) | 0 (0 to 0) |

- **Click:** from the press of the button until the player reports it. Jellyfin Desktop waits for 0.3 seconds, because it could become a double click. Proteus acts at once. A double click stops and starts the film, and switches to full screen.
- **Lost pictures:** with PipeWire, the position of the sound moves in steps, and mpv times the film with it. [What was wrong, and how it was fixed](https://github.com/ZeysMockingjay/proteus-libmpv/blob/proteus/proteus/benchmark/README.md#lost-frames).

## Scrolling with real input

The apps get the input of a real touchpad and mouse, through a GNOME desktop that nobody sees. [`scroll.c`](scroll.c) keeps three narrow columns of each finished picture just before it goes to the screen. So it shows what you really see, no matter what the browser engine reports. The home page has been loaded for 12 seconds.

- **Page behind your finger:** six strokes of one second, at 900 and 1080 pixels a second. This is the time between the place where the finger is and the same place on the screen, from the finished picture of the window. The desktop and the screen add a little more, the same for both apps.
- **How uneven the steps are:** how much one step of the page differs from the next one, compared with a whole step. A touchpad reports about a hundred times a second, and a screen shows 60 pictures. In Jellyfin Desktop, a page moves by one report, then by two, then by one. Proteus calculates where the finger is when a picture begins, and sends that just before.
- **Mouse wheel, pictures a second:** 18 steps, one every 0.05 seconds, and back. In Jellyfin Desktop, the page jumps with each step. In Proteus, it glides.
- **Mouse wheel, first movement after:** from one step of the wheel until the page has moved.

What made the difference, compared with version 1.0.0:

- The window could end up preparing each picture one step too early, and then stayed like that. Everything on the screen was 16 ms old. This is how Qt works, so Jellyfin Desktop has that too.
- The browser engine starts its pictures at fixed times. Movements now arrive just before, and not just after.
- While a page moves, the pointer is not on it. Otherwise, each poster that passes under it gets its buttons and loses them again.
- The part of Proteus that spares pages needless work did too much itself: an add-on marks the whole page while it scrolls, and Proteus went through all of it for every picture.

**What is not better:** the first movement after a step of the wheel. The page has to say first which list is under the pointer, and often it is still busy at that moment. That takes about as long in both apps. In the first strokes after a start, single pictures can still be late by 20 to 40 ms, while effects are prepared for the graphics chip.

## Repeat it

Both apps have to be installed and signed in. Maximize both windows, then close them, close other programs, plug in your laptop, and copy the two profiles, so that your own ones are not touched:

```sh
mkdir -m 700 profiles
git clone https://github.com/ZeysMockingjay/proteus-libmpv.git
proteus-libmpv/proteus/benchmark/clips.sh "$PWD/profiles/films"
cp -r ~/.var/app/org.jellyfin.JellyfinDesktop/data/jellyfin-desktop profiles/jellyfin
cp -r ~/.var/app/io.github.zeysmockingjay.Proteus/data/jellyfin-desktop profiles/proteus
node proteus/benchmark/run.mjs "$PWD/profiles" 4 > proteus/benchmark/results.jsonl
python3 proteus/benchmark/scroll.py profiles 4 >> proteus/benchmark/results.jsonl
python3 proteus/benchmark/graph.py
rm -r profiles
```

For "kept ready", somebody has to close the window of Proteus whenever the program asks for it. So that part only runs with `node proteus/benchmark/run.mjs "$PWD/profiles" 4 reopen >> proteus/benchmark/results.jsonl`, before `graph.py`.

`clips.sh` makes the test films. It needs `ffmpeg` with libx264 and libx265, and takes a few minutes. The measurement itself takes about half an hour. The apps take turns, and the first start of each is not counted. The copies contain your login, so don't leave out the last line. You need `node` 22 or newer and `python3`. The part with real input also needs GNOME and `org.kde.Sdk//6.11` from Flathub, and takes about six minutes.

The measurements behind the graph on the main page are in [`results.jsonl`](results.jsonl), one line for each start.

## Going from page to page

[`navigation.mjs`](navigation.mjs) measures one running Proteus, mostly to compare a change with the version before it: a click on a library, the first visit after a start, five libraries in a second, the way back to the same place, search, very large libraries, and memory after going around. It can also add latency, as if the server was far away. Start each version with a copy of your profile and a port, on a window of the same size, and take turns:

```sh
flatpak run io.github.zeysmockingjay.Proteus --config-dir "$PWD/profiles/proteus" --remote-debugging-port=9444 --windowed &
node proteus/benchmark/navigation.mjs 9444 click 5
node proteus/benchmark/navigation.mjs 9444 fresh 5 250      # with 250 ms more latency
node proteus/benchmark/navigation.mjs 9444 rapid 5
node proteus/benchmark/navigation.mjs 9444 return 5
node proteus/benchmark/navigation.mjs 9444 large 5000       # 5,000 films in one page
node proteus/benchmark/navigation.mjs 9444 memory 5
```

Nothing is played, and messages about playing never reach the server. The results are in [PERFORMANCE.md](../../PERFORMANCE.md).

How long the Windows installer takes is measured by [`install-time.ps1`](../windows/install-time.ps1), in turns with the last release. On the computers of GitHub, version 1.12.0 installs in 6.7 and 7.5 s, and 1.10.0 in 12.3 and 14.6 s (medians of 5, on two of them). An update takes just as long.
