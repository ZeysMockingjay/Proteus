# Benchmark

Compares [Jellyfin Desktop](https://github.com/jellyfin/jellyfin-desktop) with Proteus: how long they take to start, what they use while the home page is open and nobody touches it, how smoothly that page scrolls, and how much work a film is.

## Results

Jellyfin Desktop 2.0.0 and Proteus, based on its development version of 20 December 2026, on Ubuntu 26.10 and an Intel Core i7-6500U with HD Graphics 520. Measured on 27 December 2026 in 4 rounds, and 8 for the start until the form or the server shows up.

| Median (range) | Jellyfin Desktop | Proteus |
|---|---|---|
| Start until your server shows up | 3.8 s (3.6 s to 5.8 s) | 3.0 s (2.7 s to 5.9 s) |
| Memory with the home page open | 638 MB (633 MB to 640 MB) | 546 MB (541 MB to 550 MB) |
| Longest pause while scrolling | 184 ms (171 ms to 230 ms) | 83 ms (64 ms to 139 ms) |
| Playing a film, H.264 | 31 % (31 % to 31 %) | 14 % (14 % to 14 %) |
| Playing a film, HEVC with 10 bit | 77 % (76 % to 77 %) | 62 % (62 % to 63 %) |
| An open home page | 41 % (36 % to 44 %) | 8 % (7 % to 8 %) |
| Start until the first posters | 5.2 s (5.0 s to 5.6 s) | 4.4 s (4.1 s to 4.7 s) |
| Start until the connect form, without a server | 1.5 s (1.4 s to 1.6 s) | 1.2 s (1.2 s to 1.4 s) |
| Memory during a film, H.264 | 444 MB (443 MB to 445 MB) | 427 MB (427 MB to 428 MB) |
| Memory during a film, HEVC with 10 bit | 524 MB (516 MB to 526 MB) | 520 MB (519 MB to 520 MB) |
| Pictures a second while scrolling | 46 (28 to 47) | 55 (53 to 57) |
| An open home page, without snow | 12 % (10 % to 14 %) | 8 % (7 % to 8 %) |

Median, and the lowest and highest value in brackets.

## What the numbers mean

100 % is one processor core. This laptop has two, which can do two things each.

- **Start until your server shows up:** from the start command until the page of the server is drawn for the first time, signed in. The browser engine notes that moment itself. Proteus loads the saved server at once, while Jellyfin Desktop asks it two questions first. This number and the next one depend on the server and the network, but both apps used the same ones, in turns.
- **Playing a film, H.264:** a 1080p film with 15 Mbit/s. The graphics chip decodes it in both apps. Jellyfin Desktop copies every picture back to the processor and then to the graphics chip again. Proteus shows it directly. In Jellyfin Desktop, you can choose that in the settings as well (Hardware Decoding: enabled). This is a comparison of the defaults.
- **Playing a film, HEVC with 10 bit:** a 1080p film with 10 Mbit/s. This graphics chip can't decode it, so the processor does. The difference comes from [Deckard's ffmpeg](https://github.com/timsoret/deckard-ffmpeg) and [proteus-libmpv](https://github.com/ZeysMockingjay/proteus-libmpv). With a newer graphics chip, both films are like the first one.
- **An open home page:** on the test server, the add-on [KefinTweaks](https://github.com/ranaldsgift/KefinTweaks) lets it snow on that page in December. Proteus doesn't load the snow, and that is where most of the difference comes from. The line "without snow" shows both apps after the snow was stopped. What is left is the picture behind the page, which changes every ten seconds. Proteus needs less for it, because it leaves out a blur behind the progress bars that nobody can see.
- **Start until the connect form:** the same without a server, with an empty profile.
- **Memory:** of the app and everything it starts, including the pages, with shared memory counted once. The home page is open and has been left alone for 14 seconds. Proteus cleans up after 5 seconds without a click or a key. During a film, it is measured without a server, so only the player counts.
- **Longest pause while scrolling:** the page goes to the search and back to the home page, and is scrolled while the posters come in. This is the longest time without a new picture. In a Flatpak, Qt always prepares the page for screen readers, which takes up to a tenth of a second at a time. Proteus only does that while a screen reader is running.

Both apps showed all 24 pictures of a second in both films. How the first picture of a film got faster is measured [in proteus-libmpv](https://github.com/ZeysMockingjay/proteus-libmpv/blob/proteus/proteus/benchmark/README.md).

**What is not better:** going back to the home page. The first posters are there after 0.2 seconds in both apps, but until the page with all its 207 posters is complete, Proteus takes 1.27 seconds and Jellyfin Desktop 1.02 (medians of 8). The glass makes that page a little more work.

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

`clips.sh` makes the test films. It needs `ffmpeg` with libx264 and libx265, and takes a few minutes. The measurement itself takes about 25 minutes. The apps take turns, and the first start of each is not counted. The copies contain your login, so don't leave out the last line. You need `node` 22 or newer and `python3`.

The measurements behind the graph on the main page are in [`results.jsonl`](results.jsonl), one line for each start.
