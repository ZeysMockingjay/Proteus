#!/usr/bin/env python3
"""Draws the Proteus logo and puts it everywhere it is used.

    proteus/logo.py            draw all files again
    proteus/logo.py 1.3        the same, with a wider blade

Needs python3-gi with GdkPixbuf and an SVG loader for the PNG files.
"""
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
WIDTH = float(sys.argv[1]) if len(sys.argv) > 1 else 1.22

# The right half of each shape. x is measured from the middle line, so that both sides are
# exact mirrors of each other.
BLADE = ((0, 8), [((5, 30), (36, 118), (46, 152)), ((34, 160), (14, 170), (0, 214))])
RIDGE = ((0, 48), [((3, 64), (13, 118), (18, 146)), ((13, 152), (5, 164), (0, 186))])


def mirror(start, segments):
    def p(q, side):
        return f'{120 + side * WIDTH * q[0]:.2f} {q[1]}'
    d, points = 'M' + p(start, 1), [start]
    for a, b, end in segments:
        d += f' C{p(a, 1)} {p(b, 1)} {p(end, 1)}'
        points.append(end)
    for i in range(len(segments) - 1, -1, -1):
        a, b, _ = segments[i]
        d += f' C{p(b, -1)} {p(a, -1)} {p(points[i], -1)}'
    return d + ' Z'


def pane(d):
    return (f'<path d="{d}" fill="url(#body)" stroke="url(#rim)" stroke-width="2.8"/>'
            f'<path d="{d}" fill="url(#sheen)"/>')


outer, ridge = mirror(*BLADE), mirror(*RIDGE)
blade = pane(outer) + f'<path d="{outer}" fill="#0b1118" fill-opacity=".2"/>' + pane(ridge)

DEFS = ('<defs>'
        '<linearGradient id="body" gradientUnits="userSpaceOnUse" x1="120" y1="16" x2="120" y2="214"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#d6e0ea"/><stop offset=".62" stop-color="#93a5b8"/><stop offset="1" stop-color="#d3dee9"/></linearGradient>'
        '<linearGradient id="rim" gradientUnits="userSpaceOnUse" x1="120" y1="16" x2="120" y2="214"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#eef4fa" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity=".9"/></linearGradient>'
        '<linearGradient id="sheen" gradientUnits="userSpaceOnUse" x1="120" y1="40" x2="120" y2="130"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
        '<radialGradient id="flare"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".18" stop-color="#eef6ff" stop-opacity=".5"/><stop offset=".5" stop-color="#bcd6f5" stop-opacity=".12"/><stop offset="1" stop-color="#9fc0e8" stop-opacity="0"/></radialGradient>'
        '<filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="11"/></filter>'
        '</defs>')
SIGN = f'{DEFS}<g filter="url(#glow)" opacity=".38">{blade}</g>{blade}<circle cx="120" cy="20" r="40" fill="url(#flare)"/>'
SVG = '<svg xmlns="http://www.w3.org/2000/svg" {} fill="none" stroke-linecap="round" stroke-linejoin="round">{}</svg>'
place = lambda x, y, k: f'<g transform="translate({x} {y}) scale({k}) translate(-120 -111)">{SIGN}</g>'

TILE = ('<defs><linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c3643"/><stop offset=".55" stop-color="#171c23"/><stop offset="1" stop-color="#0d1014"/></linearGradient>'
        '<linearGradient id="edge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".4" stop-color="#fff" stop-opacity=".14"/><stop offset="1" stop-color="#fff" stop-opacity=".22"/></linearGradient></defs>'
        '<rect x="14" y="14" width="212" height="212" rx="50" fill="url(#tile)"/><rect x="15.5" y="15.5" width="209" height="209" rx="48.5" stroke="url(#edge)" stroke-width="3"/>')

# The word "PROTEUS", kept as outlines so that it looks the same without the font
WORD = (HERE / 'wordmark.txt').read_text().strip()

icon = SVG.format('width="256" height="256" viewBox="0 0 240 240"', TILE + place(120, 121, .85))
logo = SVG.format('width="512" height="512" viewBox="-24 -33 288 288"', SIGN)
banner = SVG.format('viewBox="0 0 900 240"', place(120, 122, .92) + f'<path transform="translate(221 166)" d="{WORD}" fill="#e4ebf2"/>')
# For the login screens: the sign with the name below it
stack = SVG.format('viewBox="0 0 400 346"', f'<g transform="translate(80 24)">{SIGN}</g>'
                   # A dark blur keeps the name readable in front of bright fog
                   f'<g transform="translate(36 330) scale(.508)"><path d="{WORD}" stroke="#05070a" stroke-width="26" opacity=".62" filter="url(#glow)"/><path d="{WORD}" fill="#eef3f8"/></g>')

# Only the edges, for the background of the pages
trace = SVG.format('viewBox="50 0 140 222"',
                   '<defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfeaf6" stop-opacity=".2"/><stop offset="1" stop-color="#dfeaf6" stop-opacity=".07"/></linearGradient>'
                   '<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfeaf6" stop-opacity=".075"/><stop offset="1" stop-color="#dfeaf6" stop-opacity=".02"/></linearGradient></defs>'
                   + ''.join(f'<path d="{d}" fill="url(#f)" stroke="url(#t)" stroke-width=".4"/>' for d in (outer, ridge)))


def png(source, width, height, *targets):
    import gi
    gi.require_version('GdkPixbuf', '2.0')
    from gi.repository import GdkPixbuf
    picture = GdkPixbuf.Pixbuf.new_from_file_at_size(str(source), width, height)
    for target in targets:
        picture.savev(str(target), 'png', [], [])


if __name__ == '__main__':
    images = ROOT / 'resources/images'
    for path, svg in ((HERE / 'icon.svg', icon), (images / 'icon.svg', icon), (HERE / 'logo.svg', logo), (HERE / 'banner.svg', banner), (HERE / 'login.svg', stack)):
        path.write_text(svg)
    png(HERE / 'icon.svg', 256, 256, HERE / 'icon.png', images / 'icon.png')
    png(HERE / 'logo.svg', 512, 512, HERE / 'logo.png')
    png(HERE / 'banner.svg', 1302, 348, HERE / 'banner.png')
    png(HERE / 'login.svg', 800, 692, ROOT / 'native/logo.png')

    # Web pages cannot load files of the app, so the scripts carry their own copies
    for name, values in (('proteusTheme.js', {'drawing': banner, 'loginDrawing': stack, 'trace': trace}), ('proteusFog.js', {'outline': outer, 'ridge': ridge}), ('proteusWelcome.js', {'sign': logo})):
        script = ROOT / 'native' / name
        text = script.read_text()
        for key, value in values.items():
            text, found = re.subn(rf"(const {key} = ')[^']*(';)", lambda m: m[1] + value + m[2], text)
            assert found == 1, f'{key} not found in {name}'
        script.write_text(text)
