# Benchmark

Compares [Jellyfin Desktop](https://github.com/jellyfin/jellyfin-desktop) with Proteus: how much work a film is, what they use while the home page is open and nobody touches it, and how long they take to start.

## Results

Jellyfin Desktop 2.0.0 and Proteus, based on its development version of 20 December 2026, on Ubuntu 26.10 and an Intel Core i7-6500U with HD Graphics 520. Measured on 27 December 2026 in 4 rounds, and 8 for the start.

| Median (range) | Jellyfin Desktop | Proteus |
|---|---|---|
| Playing a film, H.264 | 31 % (31 % to 32 %) | 13 % (13 % to 14 %) |
| Playing a film, HEVC with 10 bit | 82 % (80 % to 82 %) | 66 % (66 % to 67 %) |
| An open home page | 44 % (40 % to 46 %) | 9 % (7 % to 10 %) |
| An open home page, without snow | 11 % (7 % to 14 %) | 6 % (5 % to 8 %) |
| Start of the app | 1.2 s (1.2 s to 1.3 s) | 1.2 s (1.2 s to 1.3 s) |
| Memory | 584 MB (576 MB to 590 MB) | 600 MB (597 MB to 603 MB) |

Median, and the lowest and highest value in brackets.

## What the numbers mean

100 % is one processor core. This laptop has two, which can do two things each.

- **Playing a film, H.264:** a 1080p film with 15 Mbit/s. The graphics chip decodes it in both apps. Jellyfin Desktop copies every picture back to the processor and then to the graphics chip again. Proteus shows it directly. In Jellyfin Desktop, you can choose that in the settings as well (Hardware Decoding: enabled). This is a comparison of the defaults.
- **Playing a film, HEVC with 10 bit:** a 1080p film with 10 Mbit/s. This graphics chip can't decode it, so the processor does. The difference comes from [Deckard's ffmpeg](https://github.com/timsoret/deckard-ffmpeg) and [proteus-libmpv](https://github.com/ZeysMockingjay/proteus-libmpv). With a newer graphics chip, both films are like the first one.
- **An open home page:** on the test server, the add-on [KefinTweaks](https://github.com/ranaldsgift/KefinTweaks) lets it snow on that page in December. Proteus doesn't load the snow, and that is where most of the difference comes from. The line "without snow" shows both apps after the snow was stopped. What is left is the picture behind the page, which changes every ten seconds. Proteus needs less for it, because it leaves out a blur behind the progress bars that nobody can see.
- **Start of the app:** from the start command until the login form can be used, with an empty profile. No server has a part in it. How long the home page takes after that depends on your server and your network, so it is not compared (`home_ms` in the results).
- **Memory:** of the app and everything it starts, with shared memory counted once, while the home page is open.

Both apps showed all 24 pictures of a second in both films. How the first picture of a film got faster is measured [in proteus-libmpv](https://github.com/ZeysMockingjay/proteus-libmpv/blob/proteus/proteus/benchmark/README.md).

**What is not better:** scrolling through a home page that is still loading. It stops for moments in both apps, because the browser has to apply the styles of the server's theme and add-ons to every new poster.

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

`clips.sh` makes the test films. It needs `ffmpeg` with libx264 and libx265, and takes a few minutes. The measurement itself takes about 15 minutes. The apps take turns, and the first start of each is not counted. The copies contain your login, so don't leave out the last line. You need `node` 22 or newer and `python3`.

The measurements behind the graph on the main page are in [`results.jsonl`](results.jsonl), one line for each start.
