# Benchmark

Compares [Jellyfin Desktop](https://github.com/jellyfin/jellyfin-desktop) with Proteus: how long they take to start, to open a library and to open a film, what they use while the home page is open and nobody touches it, how smoothly that page scrolls, and how much work a film is.

## Results

Jellyfin Desktop 2.0.0 and Proteus 1.5.4, on Ubuntu 26.10 and an Intel Core i7-6500U with HD Graphics 520. Measured on 28 December 2026 in 4 rounds, 8 for the starts, and with five films in each of 2 rounds for opening films. The apps took turns, so both had the same conditions. Three small versions came out that day: starts, libraries and films were measured with 1.5.1, posters and scrolling with 1.5.3, and the rest with 1.5.4. Nothing about the earlier parts has changed since. The server was much slower in the evening, when the first and the third line were measured, so compare them within this table, not with older versions.

| Median (range) | Jellyfin Desktop | Proteus |
|---|---|---|
| Start until you see your home page | 9.2 s (7.3 s to 11.6 s) | 3.6 s (3.1 s to 3.7 s) |
| Opening it again, kept ready | 3.1 s (2.9 s to 7.0 s) | 32 ms (18 ms to 52 ms) |
| Back to the home page | 1.3 s (1.2 s to 1.6 s) | 16 ms (16 ms to 18 ms) |
| Opening a library, with its posters | 1.5 s (1.4 s to 1.5 s) | 0.3 s (0.3 s to 0.4 s) |
| Posters still empty while you scroll | 45 % (35 % to 69 %) | 3 % (2 % to 8 %) |
| Play until the film runs | 2.1 s (2.1 s to 2.1 s) | 0.4 s (0.3 s to 0.4 s) |
| An open home page | 45 % (37 % to 52 %) | 5 % (5 % to 5 %) |
| Playing a film, H.264 | 31 % (31 % to 31 %) | 9 % (9 % to 10 %) |
| Playing a film, HEVC with 10 bit | 78 % (78 % to 79 %) | 63 % (62 % to 64 %) |
| Memory with the home page open | 622 MB (617 MB to 625 MB) | 515 MB (513 MB to 516 MB) |
| Touchpad: page behind your finger | 41 ms (33 ms to 42 ms) | 24 ms (13 ms to 27 ms) |
| Mouse wheel: pictures a second | 19 (19 to 20) | 58 (58 to 59) |
| Start until your server shows up | 3.1 s (2.9 s to 7.0 s) | 1.5 s (1.5 s to 1.9 s) |
| Start until the first real posters | 7.5 s (5.8 s to 10.1 s) | 5.1 s (5.1 s to 5.6 s) |
| Home page, wait for a poster while scrolling | 550 ms (527 ms to 565 ms) | 22 ms (15 ms to 54 ms) |
| Library, posters still empty while scrolling | 27 % (25 % to 28 %) | 0 % (0 % to 0 %) |
| Opening a library for the first time after a start | 1.9 s (1.5 s to 2.0 s) | 0.7 s (0.6 s to 0.8 s) |
| Opening a library, first posters in place | 0.4 s (0.4 s to 0.5 s) | 0.1 s (0.1 s to 0.1 s) |
| Click on a poster until its page is there | 0.8 s (0.8 s to 0.9 s) | 0.3 s (0.3 s to 0.3 s) |
| Play until the player can be used | 2.4 s (2.3 s to 2.6 s) | 0.3 s (0.3 s to 0.3 s) |
| Start until the connect form, without a server | 1.2 s (1.2 s to 1.2 s) | 0.9 s (0.9 s to 0.9 s) |
| Memory during a film, H.264 | 418 MB (417 MB to 418 MB) | 377 MB (377 MB to 378 MB) |
| Memory during a film, HEVC with 10 bit | 498 MB (485 MB to 506 MB) | 470 MB (469 MB to 477 MB) |
| Touchpad: how uneven the steps are | 46 % (44 % to 53 %) | 24 % (22 % to 33 %) |
| Mouse wheel, first movement after | 52 ms (47 ms to 55 ms) | 49 ms (45 ms to 59 ms) |
| Touchpad, pictures a second | 57 (56 to 58) | 59 (57 to 59) |
| Touchpad, longest pause | 59 ms (40 ms to 235 ms) | 64 ms (60 ms to 71 ms) |
| Longest pause while scrolling and loading | 183 ms (166 ms to 219 ms) | 40 ms (36 ms to 48 ms) |
| Pictures a second while scrolling and loading | 42 (41 to 44) | 60 (59 to 60) |
| Back to the home page, first real posters | 282 ms (169 ms to 642 ms) | 131 ms (123 ms to 139 ms) |
| Back to the home page, all real posters | 1.3 s (1.2 s to 1.6 s) | 0.5 s (0.5 s to 0.6 s) |
| An open home page, without snow | 11 % (10 % to 14 %) | 5 % (5 % to 6 %) |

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
- **Playing a film, HEVC with 10 bit:** a 1080p film with 10 Mbit/s. This graphics chip can't decode it, so the processor does. The difference comes from [Deckard's ffmpeg](https://github.com/timsoret/deckard-ffmpeg) and [proteus-libmpv](https://github.com/ZeysMockingjay/proteus-libmpv). With a newer graphics chip, both films are like the first one. Both are measured without a sound output. With one, both apps need 4 points more for the first film: 35 % and 13 %.
- **An open home page:** on the test server, the add-on [KefinTweaks](https://github.com/ranaldsgift/KefinTweaks) lets it snow on that page in December. Proteus doesn't load the snow, and that is where most of the difference comes from. The line "without snow" shows both apps after the snow was stopped. What is left is the picture behind the page, which changes every ten seconds. Proteus needs less for it: the change is drawn in ten steps instead of about fifty, and a blur behind the progress bars that nobody can see is left out.
- **Start until the connect form:** the same without a server, with an empty profile.
- **Memory:** of the app and everything it starts, including the pages, with shared memory counted once. Program files that are in memory count in full, even if another app uses the same ones at the moment. (Before version 1.0.0, they were divided between the apps, so those numbers were lower for both.) The home page is open and has been left alone for 14 seconds. Proteus cleans up after 5 seconds without a click or a key. During a film, it is measured without a server, so only the player counts.
- **Back to the home page:** from the search, until at least five posters can be seen with their pictures. In Proteus, they are first those of the copy. The lines with *real posters* are about the page itself: until its first posters have their place, and until it has all posters it starts with. `back_posters` in the results is their number. Most of them are below the visible part.
- **Longest pause while scrolling and loading:** the page goes to the search and back to the home page, and is scrolled while the posters come in. This is the longest time without a new picture. In a Flatpak, Qt always prepares the page for screen readers, which takes up to a tenth of a second at a time. Proteus only does that while a screen reader is running.

- **Space on the disk:** on Linux, Proteus takes 264 MB (372 in version 1.4.0) and Jellyfin Desktop 336 MB, without the runtime from KDE that both share. Proteus leaves out what neither the app nor a page ever loads: developer tools, translations of Qt's own windows, encoders.

How the first picture of a film got faster is measured [in proteus-libmpv](https://github.com/ZeysMockingjay/proteus-libmpv/blob/proteus/proteus/benchmark/README.md).

**What is about the same as in Jellyfin Desktop:** the longest pause with a touchpad once the page is loaded, and the first movement after a step of the wheel. A 10 bit film needs almost as much memory: 470 MB, and 498 in Jellyfin Desktop.

## Compared with Proteus 1.4.0

Both versions on the same day, in turns, 2 to 8 rounds each. This is the fair way to see what changed: the server is faster at some times of the day than at others.

| Median | 1.4.0 | 1.5.4 | |
|---|---|---|---|
| Back to the home page | 65 ms | 16 ms | −75 % |
| Back to the home page, first real posters | 546 ms | 120 ms | −78 % |
| Back to the home page, all real posters | 1.18 s | 532 ms | −55 % |
| Home page, posters still empty while you scroll | 18.5 % | 4.0 % | −79 % |
| Longest pause while scrolling and loading | 84 ms | 39 ms | −54 % |
| Opening a library for the first time after a start | 1.09 s | 699 ms | −36 % |
| Opening a library, with its posters | 452 ms | 357 ms | −21 % |
| Opening a library, first posters in place | 213 ms | 126 ms | −41 % |
| Play until the film runs | 756 ms | 404 ms | −47 % |
| Play until the player can be used | 744 ms | 296 ms | −60 % |
| Click on a poster until its page is there | 279 ms | 268 ms | −4 % |
| Start until you see your home page | 4.31 s | 3.78 s | −12 % |
| Start until your server shows up | 1.77 s | 1.56 s | −12 % |
| Start until the connect form, without a server | 1.09 s | 937 ms | −14 % |
| Touchpad: page behind your finger | 21 ms | 18 ms | −13 % |
| Touchpad: how uneven the steps are | 20 % | 17 % | −14 % |
| Touchpad, longest pause | 73 ms | 65 ms | −12 % |
| Mouse wheel, first movement after | 54 ms | 50 ms | −7 % |
| Mouse wheel: pictures a second | 50 | 59 | +19 % |
| Playing a film, H.264 | 9.1 % | 9.2 % | about the same |
| Playing a film, HEVC with 10 bit | 63.5 % | 63.6 % | about the same |
| Memory during a film, H.264 | 382 MB | 378 MB | about the same |
| Space on the disk, Linux | 372 MB | 264 MB | −29 % |

What did not get better is at a limit. An H.264 film is mostly the work of the graphics driver and the desktop, a 10 bit film mostly that of ffmpeg. The screen shows 60 pictures a second, and no picture of a film was lost before either. An open home page needs 3 to 6 % of a processor core and a bit more than 500 MB in both versions.

## Play, pause and lost pictures

Measured three times for each app with a 1080p film of numbered pictures, 24 a second, on a desktop with 60 pictures a second and a pretend sound output. The film shows its number as a bar code, so it can be seen in the finished pictures of the window which ones are missing.

| Median (range) | Jellyfin Desktop | Proteus |
|---|---|---|
| Click on the film until it stops or goes on | 310 ms (303 ms to 389 ms) | 6 ms (4 ms to 18 ms) |
| Lost pictures in 17 seconds | 5 (4 to 8) | 0 (0 to 0) |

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
