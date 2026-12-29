#!/usr/bin/env python3
"""Prints the results of run.mjs and draws them as the graph on the main page."""
import json
import pathlib
import statistics
import sys

HERE = pathlib.Path(__file__).parent
FONT = "-apple-system,'Segoe UI',Ubuntu,Cantarell,'Noto Sans',Helvetica,Arial,sans-serif"
THEMES = {
    'light': {'card': '#f6f7f8', 'track': '#e6e8eb', 'other': '#b9bdc4', 'text': '#1f2328', 'dim': '#656c76', 'own': '#4b515b'},
    'dark': {'card': '#15181d', 'track': '#23272e', 'other': '#4d535d', 'text': '#f0f2f5', 'dim': '#9198a1', 'own': '#d5d9e0'},
}
WIDTH, HEIGHT, GAP, PADDING, COLUMNS = 1000, 196, 16, 26, 3
CARD = (WIDTH - 2 * GAP) / 3
PERCENT = lambda v: f'{v:.0f} % CPU'
SECONDS = lambda v: f'{v / 1000:.1f} s' if v >= 100 else f'{v:.0f} ms'
MEGABYTES = lambda v: f'{v:.0f} MB'
MILLISECONDS = lambda v: f'{v:.0f} ms'
NUMBER = lambda v: f'{v:.0f}'
SHARE = lambda v: f'{v:.0f} %'
CARDS = (
    ('home_seen_ms', 'Start until you see your home page', 'faster', SECONDS),
    ('reopen_ms', 'Opening it again, kept ready', 'faster', SECONDS),
    ('back_seen_ms', 'Back to the home page', 'faster', SECONDS),
    ('library_pictures_ms', 'Opening a library, with its posters', 'faster', SECONDS),
    ('home_empty_percent', 'Posters still empty while you scroll', 'fewer', SHARE),
    ('film_first_picture_ms', 'Play until the film runs', 'faster', SECONDS),
    ('idle_cpu_percent', 'An open home page', 'less', PERCENT),
    ('h264', 'Playing a film, H.264', 'less', PERCENT),
    ('hevc10', 'Playing a film, HEVC with 10 bit', 'less', PERCENT),
    ('memory_mb', 'Memory with the home page open', 'less', MEGABYTES),
    ('finger_behind_ms', 'Touchpad: page behind your finger', 'less', MILLISECONDS),
    ('wheel_pictures_per_second', 'Mouse wheel: pictures a second', 'more', NUMBER),
)
ROWS = (
    ('open_ms', 'Start until your server shows up', SECONDS),
    ('home_ms', 'Start until the first real posters', SECONDS),
    ('home_poster_wait_ms', 'Home page, wait for a poster while scrolling', MILLISECONDS),
    ('library_empty_percent', 'Library, posters still empty while scrolling', SHARE),
    ('library_first_ms', 'Opening a library for the first time after a start', SECONDS),
    ('library_ms', 'Opening a library, first posters in place', SECONDS),
    ('film_page_ms', 'Click on a poster until its page is there', SECONDS),
    ('film_controls_ms', 'Play until the player can be used', SECONDS),
    ('start_ms', 'Start until the connect form, without a server', SECONDS),
    ('player_cpu_percent', 'A film of the server in the player, H.264', PERCENT),
    ('player_memory_mb', 'Memory of that', MEGABYTES),
    ('h264_memory_mb', 'Memory during a film, H.264', MEGABYTES),
    ('hevc10_memory_mb', 'Memory during a film, HEVC with 10 bit', MEGABYTES),
    ('finger_uneven_percent', 'Touchpad: how uneven the steps are', SHARE),
    ('wheel_first_ms', 'Mouse wheel, first movement after', MILLISECONDS),
    ('finger_pictures_per_second', 'Touchpad, pictures a second', NUMBER),
    ('finger_longest_pause_ms', 'Touchpad, longest pause', MILLISECONDS),
    ('scroll_longest_pause_ms', 'Longest pause while scrolling and loading', MILLISECONDS),
    ('scroll_pictures_per_second', 'Pictures a second while scrolling and loading', NUMBER),
    ('back_first_ms', 'Back to the home page, first real posters', MILLISECONDS),
    ('back_complete_ms', 'Back to the home page, all real posters', SECONDS),
    ('idle_without_snow_cpu_percent', 'An open home page, without snow', PERCENT),
)


def claim(old, new, word):
    ratio = new / old if word == 'more' else old / new
    if 0.96 < ratio < 1.04:
        return 'The same'
    if ratio < 1:
        return f'{(old / new - 1) * 100:.0f} % less' if word == 'more' else f'{(new / old - 1) * 100:.0f} % more'
    return f'{ratio:.{0 if ratio >= 10 else 1}f}× {word}' if ratio >= 1.5 else f'{(ratio - 1 if word == "more" else 1 - new / old) * 100:.0f} % {word}'


def card(theme, index, label, head, rows):
    x, y = index % COLUMNS * (CARD + GAP), index // COLUMNS * (HEIGHT + GAP)
    left, right = x + PADDING, x + CARD - PADDING
    longest = max(value for _, value, _ in rows)
    parts = [
        f'<rect x="{x:.1f}" width="{CARD:.1f}" height="{HEIGHT}" rx="8" fill="{theme["card"]}"/>',
        f'<text x="{left:.1f}" y="36" font-size="15" fill="{theme["dim"]}">{label}</text>',
        f'<text x="{left:.1f}" y="74" font-size="32" font-weight="500" letter-spacing="-0.6" fill="{theme["own"]}">{head}</text>',
    ]
    for place, (name, value, text) in enumerate(rows):
        own, line = place == 1, 116 + place * 38
        look = f'font-size="15" fill="{theme["text" if own else "dim"]}"' + (' font-weight="600"' if own else '')
        parts += [
            f'<text x="{left:.1f}" y="{line}" {look}>{name}</text>',
            f'<text x="{right:.1f}" y="{line}" {look} text-anchor="end">{text}</text>',
            f'<rect x="{left:.1f}" y="{line + 10}" width="{right - left:.1f}" height="4" rx="2" fill="{theme["track"]}"/>',
            f'<rect x="{left:.1f}" y="{line + 10}" width="{(right - left) * value / longest:.1f}" height="4" rx="2" fill="{theme["own" if own else "other"]}"/>',
        ]
    return f'<g transform="translate(0 {y})">\n' + '\n'.join(parts) + '\n</g>'


def compare(key):
    values = [[r[key] for r in results if r['app'] == app and key in r] for app in ('jellyfin', 'proteus')]
    return values, [statistics.median(v) for v in values]


def row(label, key, show):
    values, middle = compare(key)
    return (f'| {label} | ' + ' | '.join(f'{show(m)} ({show(min(v))} to {show(max(v))})' for m, v in zip(middle, values)) + ' |').replace(' CPU', '')


results = [json.loads(line) for line in (HERE / 'results.jsonl').read_text().splitlines()]
for result in results:
    if result['app'] == 'jellyfin' and 'open_ms' in result:     # It always starts anew
        result['reopen_ms'] = result['open_ms']
    if 'film' in result:
        result[result['film']] = result['film_cpu_percent']
        result[result['film'] + '_memory_mb'] = result['film_memory_mb']
content = []
print('| Median (range) | Jellyfin Desktop | Proteus |\n|---|---|---|')
for key, label, word, show in CARDS:
    _, (old, new) = compare(key)
    content.append((label, claim(old, new, word), (('Jellyfin Desktop', old, show(old)), ('Proteus', new, show(new)))))
    print(row(label, key, show))
for key, label, show in ROWS:
    print(row(label, key, show))
TOTAL = (len(CARDS) + COLUMNS - 1) // COLUMNS * (HEIGHT + GAP) - GAP
drawn = {}
for name, theme in THEMES.items():
    body = '\n'.join(card(theme, i, *c) for i, c in enumerate(content))
    drawn[name] = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{TOTAL}" '
                   f'viewBox="0 0 {WIDTH} {TOTAL}" font-family="{FONT}">\n{body}\n</svg>\n')
PAGE = HERE.parent / 'page'
sys.path.insert(0, str(PAGE))
sys.dont_write_bytecode = True
from both import both
(PAGE / 'comparison.svg').write_text(both(drawn['light'], drawn['dark']))
