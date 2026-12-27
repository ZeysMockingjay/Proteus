# Benchmark

Compares [Jellyfin Desktop](https://github.com/jellyfin/jellyfin-desktop) with Proteus: how long they take to start and to open a film, what they use while the home page is open and nobody touches it, how smoothly that page scrolls, and how much work a film is.

## Results

Jellyfin Desktop 2.0.0 and Proteus 1.1.1, on Ubuntu 26.10 and an Intel Core i7-6500U with HD Graphics 520. Measured on 27 December 2026 in 4 rounds, 8 for everything about the start, and 3 with five films each for opening films. The touchpad and the mouse wheel were measured with Proteus 1.1.0, which scrolls the same way. While the start with a server and opening again were measured, a browser and a chat program were busy as well. That is why these numbers are higher and vary more. For the start, the apps took turns, so both had the same conditions.

| Median (range) | Jellyfin Desktop | Proteus |
|---|---|---|
| Start until your server shows up | 3.7 s (3.0 s to 5.2 s) | 1.9 s (1.5 s to 2.2 s) |
| Opening it again, kept ready | 3.7 s (3.0 s to 5.2 s) | 0.3 s (0.3 s to 0.5 s) |
| Click on a poster until its page is there | 0.9 s (0.8 s to 0.9 s) | 0.3 s (0.3 s to 0.3 s) |
| Play until the player can be used | 2.7 s (2.6 s to 3.0 s) | 0.6 s (0.6 s to 0.9 s) |
| Play until the film runs | 2.5 s (2.5 s to 2.7 s) | 0.8 s (0.7 s to 0.9 s) |
| An open home page | 32 % (30 % to 42 %) | 4 % (3 % to 4 %) |
| Playing a film, H.264 | 30 % (30 % to 31 %) | 10 % (9 % to 10 %) |
| Playing a film, HEVC with 10 bit | 75 % (75 % to 76 %) | 61 % (60 % to 62 %) |
| Memory with the home page open | 621 MB (616 MB to 625 MB) | 518 MB (514 MB to 525 MB) |
| Touchpad: page behind your finger | 37 ms (36 ms to 40 ms) | 18 ms (14 ms to 22 ms) |
| Touchpad: how uneven the steps are | 54 % (44 % to 65 %) | 18 % (14 % to 25 %) |
| Mouse wheel: pictures a second | 19 (19 to 19) | 51 (46 to 54) |
| Start until the first posters | 5.2 s (5.0 s to 6.2 s) | 4.2 s (4.1 s to 4.6 s) |
| Start until the connect form, without a server | 1.1 s (1.1 s to 1.2 s) | 1.0 s (0.9 s to 1.1 s) |
| Memory during a film, H.264 | 418 MB (417 MB to 418 MB) | 402 MB (401 MB to 403 MB) |
| Memory during a film, HEVC with 10 bit | 494 MB (490 MB to 500 MB) | 501 MB (495 MB to 502 MB) |
| Mouse wheel, first movement after | 57 ms (54 ms to 58 ms) | 59 ms (53 ms to 64 ms) |
| Touchpad, pictures a second | 57 (57 to 59) | 59 (58 to 59) |
| Touchpad, longest pause | 39 ms (34 ms to 101 ms) | 35 ms (32 ms to 41 ms) |
| Longest pause while scrolling and loading | 167 ms (164 ms to 170 ms) | 44 ms (42 ms to 48 ms) |
| Pictures a second while scrolling and loading | 49 (45 to 49) | 60 (60 to 60) |
| Back to the home page, first posters | 154 ms (141 ms to 182 ms) | 186 ms (163 ms to 340 ms) |
| Back to the home page, all posters | 1.0 s (1.0 s to 1.0 s) | 0.9 s (0.8 s to 1.0 s) |
| An open home page, without snow | 12 % (11 % to 14 %) | 5 % (5 % to 5 %) |

Median, and the lowest and highest value in brackets.

## What the numbers mean

100 % is one processor core. This laptop has two, which can do two things each. Both apps get the same window: the whole screen (1920 × 1080) for everything with a server and for scrolling, and 1280 × 720 for the rest.

- **Start until your server shows up:** from the start command until the page of the server is drawn for the first time, signed in. The browser engine notes that moment itself. Proteus loads the saved server at once, while Jellyfin Desktop asks it two questions first. This number and the next one depend on the server and the network, but both apps used the same ones, in turns.
- **Opening it again, kept ready:** the setting *Keep Proteus Ready* is on, and the window was closed 8 seconds before. This is the time from the start command until the page is drawn again. Proteus slept in the meantime, with 0.1 % of a processor core and about as much memory as before. Jellyfin Desktop has no such setting on Linux, so its number is the normal start.
- **Opening a film:** like a person would. The pointer goes to a poster on the home page and rests there for less than a second, then clicks. Two seconds later, it clicks *Play*. Each round opens five films of the server, and the middle one counts. Both apps open the same films, and the server is never told about it, so nothing is marked as watched.
  - *Its page is there* when the title and the *Play* button can be seen. Proteus asks for them while the pointer rests on the poster. Jellyfin Desktop asks after the click.
  - *The player can be used* when its controls can be seen. Jellyfin Desktop shows them after the film has started. Proteus shows them at once, so you can go back or change something while the film is still loading.
  - *The film runs* when mpv says so. Proteus prepares the film while you read its page: it connects to the server and loads the first seconds.
- **Playing a film, H.264:** a 1080p film with 15 Mbit/s. The graphics chip decodes it in both apps. Jellyfin Desktop copies every picture back to the processor and then to the graphics chip again. Proteus shows it directly. In Jellyfin Desktop, you can choose that in the settings as well (Hardware Decoding: enabled). This is a comparison of the defaults.
- **Playing a film, HEVC with 10 bit:** a 1080p film with 10 Mbit/s. This graphics chip can't decode it, so the processor does. The difference comes from [Deckard's ffmpeg](https://github.com/timsoret/deckard-ffmpeg) and [proteus-libmpv](https://github.com/ZeysMockingjay/proteus-libmpv). With a newer graphics chip, both films are like the first one.
- **An open home page:** on the test server, the add-on [KefinTweaks](https://github.com/ranaldsgift/KefinTweaks) lets it snow on that page in December. Proteus doesn't load the snow, and that is where most of the difference comes from. The line "without snow" shows both apps after the snow was stopped. What is left is the picture behind the page, which changes every ten seconds. Proteus needs less for it: the change is drawn in ten steps instead of about fifty, and a blur behind the progress bars that nobody can see is left out.
- **Start until the connect form:** the same without a server, with an empty profile.
- **Memory:** of the app and everything it starts, including the pages, with shared memory counted once. Program files that are in memory count in full, even if another app uses the same ones at the moment. (Before version 1.0.0, they were divided between the apps, so those numbers were lower for both.) The home page is open and has been left alone for 14 seconds. Proteus cleans up after 5 seconds without a click or a key. During a film, it is measured without a server, so only the player counts.
- **Back to the home page:** from the search, until the first posters are there, and until the page has all posters it starts with. `back_posters` in the results is their number. Most of them are below the visible part.
- **Longest pause while scrolling and loading:** the page goes to the search and back to the home page, and is scrolled while the posters come in. This is the longest time without a new picture. In a Flatpak, Qt always prepares the page for screen readers, which takes up to a tenth of a second at a time. Proteus only does that while a screen reader is running.

Both apps showed all 24 pictures of a second in both films. How the first picture of a film got faster is measured [in proteus-libmpv](https://github.com/ZeysMockingjay/proteus-libmpv/blob/proteus/proteus/benchmark/README.md).

**What is not better:** when you go back to the home page, the first posters are there after 0.19 seconds, and after 0.15 in Jellyfin Desktop. Until the page has all of them, it takes about as long in both apps. And a 10 bit film needs as much memory as before.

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
