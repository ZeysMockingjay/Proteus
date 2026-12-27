# Benchmark

Compares [Jellyfin Desktop](https://github.com/jellyfin/jellyfin-desktop) with Proteus: how long they take to start, and what they use while the home page is open and nobody touches it.

## Results

Jellyfin Desktop 2.0.0 and Proteus, based on its development version of 20 December 2026, on Ubuntu 26.10 and an Intel Core i7-6500U with HD Graphics 520. Measured on 27 December 2026 in 4 rounds, and 6 for the start.

| Median (range) | Jellyfin Desktop | Proteus |
|---|---|---|
| Work on an open home page | 36 % (34 % to 38 %) | 11 % (9 % to 14 %) |
| Start of the app | 1.5 s (1.5 s to 4.2 s) | 1.5 s (1.5 s to 4.2 s) |
| Memory | 596 MB (553 MB to 620 MB) | 640 MB (635 MB to 647 MB) |
| Work on an open home page, without snow | 9 % (3 % to 11 %) | 1 % (0 % to 5 %) |

Median, and the lowest and highest value in brackets.

## What the numbers mean

- **Work on an open home page:** how much of one processor core the app uses while the home page is open and nobody touches it. On the test server, the add-on [KefinTweaks](https://github.com/ranaldsgift/KefinTweaks) lets it snow on that page in December. Proteus doesn't load the snow, and that is where most of the difference comes from. The last line shows both apps after the snow was stopped. These values change a lot from one run to the next, so they only show that both need little.
- **Start of the app:** from the start command until the login form can be used, with an empty profile. No server has a part in it. How long the home page takes after that depends on your server and your network: it varied between 5 and 12 seconds, so it is not compared (`home_ms` in the results).
- **Memory:** of the app and everything it starts, with shared memory counted once.

Playing films was not compared. Both apps use the same mpv (0.42.0) and the same ffmpeg (7.1.3) for it.

## Repeat it

Both apps have to be installed and signed in. Close them, close other programs, plug in your laptop, and copy the two profiles, so that your own ones are not touched:

```sh
mkdir -m 700 profiles
cp -r ~/.var/app/org.jellyfin.JellyfinDesktop/data/jellyfin-desktop profiles/jellyfin
cp -r ~/.var/app/io.github.zeysmockingjay.Proteus/data/jellyfin-desktop profiles/proteus
node proteus/benchmark/run.mjs "$PWD/profiles" 4 > proteus/benchmark/results.jsonl
python3 proteus/benchmark/graph.py
rm -r profiles
```

This takes about five minutes. The apps take turns, and the first start of each is not counted. The copies contain your login, so don't leave out the last line. You need `node` 22 or newer and `python3`.

The measurements behind the graph on the main page are in [`results.jsonl`](results.jsonl), one line for each start.
