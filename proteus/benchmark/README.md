# Benchmark

Compares [Jellyfin Desktop](https://github.com/jellyfin/jellyfin-desktop) with Proteus: how long they take to start and to open a film, what they use while the home page is open and nobody touches it, how smoothly that page scrolls, and how much work a film is.

## Results

Jellyfin Desktop 2.0.0 and Proteus, based on its development version of 20 December 2026, on Ubuntu 26.10 and an Intel Core i7-6500U with HD Graphics 520. Measured on 27 December 2026 in 4 rounds, 8 for everything about the start, and 3 for the films, because the charger was unplugged in the fourth.

| Median (range) | Jellyfin Desktop | Proteus |
|---|---|---|
| Start until your server shows up | 3.4 s (3.2 s to 3.7 s) | 2.4 s (2.3 s to 2.6 s) |
| Opening it again, kept ready | 3.4 s (3.2 s to 3.7 s) | 0.3 s (0.2 s to 0.3 s) |
| An open home page | 45 % (42 % to 47 %) | 5 % (5 % to 6 %) |
| Playing a film, H.264 | 33 % (32 % to 33 %) | 10 % (9 % to 10 %) |
| Playing a film, HEVC with 10 bit | 84 % (84 % to 84 %) | 69 % (69 % to 70 %) |
| Memory with the home page open | 642 MB (636 MB to 644 MB) | 539 MB (538 MB to 540 MB) |
| Start until the first posters | 5.8 s (5.6 s to 6.6 s) | 5.0 s (4.6 s to 5.3 s) |
| Start until the connect form, without a server | 1.3 s (1.3 s to 1.3 s) | 1.1 s (1.1 s to 1.1 s) |
| Memory during a film, H.264 | 445 MB (444 MB to 445 MB) | 420 MB (417 MB to 421 MB) |
| Memory during a film, HEVC with 10 bit | 527 MB (525 MB to 527 MB) | 514 MB (511 MB to 516 MB) |
| Longest pause while scrolling | 189 ms (173 ms to 193 ms) | 104 ms (70 ms to 175 ms) |
| Pictures a second while scrolling | 40 (39 to 41) | 51 (50 to 52) |
| Back to the home page, first posters | 164 ms (156 ms to 235 ms) | 194 ms (152 ms to 348 ms) |
| Back to the home page, all posters | 1.3 s (1.2 s to 1.5 s) | 1.5 s (1.5 s to 1.6 s) |
| An open home page, without snow | 16 % (15 % to 17 %) | 6 % (5 % to 6 %) |

Median, and the lowest and highest value in brackets.

## What the numbers mean

100 % is one processor core. This laptop has two, which can do two things each.

- **Start until your server shows up:** from the start command until the page of the server is drawn for the first time, signed in. The browser engine notes that moment itself. Proteus loads the saved server at once, while Jellyfin Desktop asks it two questions first. This number and the next one depend on the server and the network, but both apps used the same ones, in turns.
- **Opening it again, kept ready:** the setting *Keep Proteus Ready* is on, and the window was closed 8 seconds before. This is the time from the start command until the page is drawn again. Proteus slept in the meantime, with 0.1 % of a processor core and about 550 MB of memory. Jellyfin Desktop has no such setting on Linux, so its number is the normal start.
- **Opening a film:** like a person would. The pointer goes to a poster on the home page and rests there for less than a second, then clicks. Two seconds later, it clicks *Play*. Each round opens five films of the server, and the middle one counts. Both apps open the same films, and the server is never told about it, so nothing is marked as watched.
  - *Its page is there* when the title and the *Play* button can be seen. Proteus asks for them while the pointer rests on the poster. Jellyfin Desktop asks after the click.
  - *The player can be used* when its controls can be seen. Jellyfin Desktop shows them after the film has started. Proteus shows them at once, so you can go back or change something while the film is still loading.
  - *The film runs* when mpv says so. Proteus prepares the film while you read its page: it connects to the server and loads the first seconds.
- **Playing a film, H.264:** a 1080p film with 15 Mbit/s. The graphics chip decodes it in both apps. Jellyfin Desktop copies every picture back to the processor and then to the graphics chip again. Proteus shows it directly. In Jellyfin Desktop, you can choose that in the settings as well (Hardware Decoding: enabled). This is a comparison of the defaults.
- **Playing a film, HEVC with 10 bit:** a 1080p film with 10 Mbit/s. This graphics chip can't decode it, so the processor does. The difference comes from [Deckard's ffmpeg](https://github.com/timsoret/deckard-ffmpeg) and [proteus-libmpv](https://github.com/ZeysMockingjay/proteus-libmpv). With a newer graphics chip, both films are like the first one.
- **An open home page:** on the test server, the add-on [KefinTweaks](https://github.com/ranaldsgift/KefinTweaks) lets it snow on that page in December. Proteus doesn't load the snow, and that is where most of the difference comes from. The line "without snow" shows both apps after the snow was stopped. What is left is the picture behind the page, which changes every ten seconds. Proteus needs less for it: the change is drawn in ten steps instead of about fifty, and a blur behind the progress bars that nobody can see is left out.
- **Start until the connect form:** the same without a server, with an empty profile.
- **Memory:** of the app and everything it starts, including the pages, with shared memory counted once. The home page is open and has been left alone for 14 seconds. Proteus cleans up after 5 seconds without a click or a key. During a film, it is measured without a server, so only the player counts.
- **Back to the home page:** from the search, until the first posters are there, and until all 207 are. Most of them are far below the visible part.
- **Longest pause while scrolling:** the page goes to the search and back to the home page, and is scrolled while the posters come in. This is the longest time without a new picture. In a Flatpak, Qt always prepares the page for screen readers, which takes up to a tenth of a second at a time. Proteus only does that while a screen reader is running.

Both apps showed all 24 pictures of a second in both films. How the first picture of a film got faster is measured [in proteus-libmpv](https://github.com/ZeysMockingjay/proteus-libmpv/blob/proteus/proteus/benchmark/README.md).

**What is not better:** going back to the home page. The first posters are there after about 0.2 seconds in both apps, but until all of them are, Proteus takes 1.5 seconds and Jellyfin Desktop 1.3. The glass makes that page a little more work.

## Scrolling with real input

The table above was measured before Proteus got its own window bar and its own way of scrolling. This compares Proteus before and after that change. The complete home page is scrolled with a wheel (16 steps, one every 0.08 seconds) and with a touchpad (1.2 seconds, two flicks for each start), sent through the desktop like real input. Both versions took turns, with two starts each, so these are rough numbers.

| | Before | After |
|---|---|---|
| Wheel, pictures a second | 37 (36 and 38) | 57 (54 and 59) |
| Wheel, 95 % of the pictures come within | 79 ms | 26 ms |
| Touchpad, pictures a second | 49 (48 to 50) | 56 (52 to 58) |
| Touchpad, 95 % of the pictures come within | 36 ms | 25 ms |

Shortly after a start, one pause of about 0.1 seconds is still normal, while rows of posters are built and effects are prepared for the graphics chip (0.2 seconds at worst, once in all runs). That was the same before. After that, scrolling runs at 59 to 60 pictures a second.

## Repeat it

Both apps have to be installed and signed in. Close them, close other programs, plug in your laptop, and copy the two profiles, so that your own ones are not touched:

```sh
mkdir -m 700 profiles
git clone https://github.com/ZeysMockingjay/proteus-libmpv.git
proteus-libmpv/proteus/benchmark/clips.sh "$PWD/profiles/films"
cp -r ~/.var/app/org.jellyfin.JellyfinDesktop/data/jellyfin-desktop profiles/jellyfin
cp -r ~/.var/app/io.github.zeysmockingjay.Proteus/data/jellyfin-desktop profiles/proteus
node proteus/benchmark/run.mjs "$PWD/profiles" 4 > proteus/benchmark/results.jsonl
python3 proteus/benchmark/graph.py
rm -r profiles
```

For "kept ready", somebody has to close the window of Proteus whenever the program asks for it. So that part only runs with `node proteus/benchmark/run.mjs "$PWD/profiles" 4 reopen >> proteus/benchmark/results.jsonl`, before `graph.py`.

`clips.sh` makes the test films. It needs `ffmpeg` with libx264 and libx265, and takes a few minutes. The measurement itself takes about half an hour. The apps take turns, and the first start of each is not counted. The copies contain your login, so don't leave out the last line. You need `node` 22 or newer and `python3`.

The measurements behind the graph on the main page are in [`results.jsonl`](results.jsonl), one line for each start.
