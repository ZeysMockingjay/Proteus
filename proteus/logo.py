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


def facets():
    """The blade as cut glass: eight flat facets, each as bright as its angle to the light makes it.
    native/proteusGlass.js draws the same ones, with a light that moves."""
    def p(q, side):
        return f'{120 + side * WIDTH * q[0]:.2f} {q[1]}'
    top, [(a1, b1, wide), (a2, b2, low)] = BLADE
    rtop, [(c1, d1, rwide), (c2, d2, rlow)] = RIDGE
    middle = (0, 140)
    light = (-0.42, -0.62, 0.85)
    size = sum(v * v for v in light) ** 0.5
    light = [v / size for v in light]
    out = []
    for side in (1, -1):
        shapes = [
            (f'M{p(top, 1)}C{p(a1, side)} {p(b1, side)} {p(wide, side)}L{p(rwide, side)}C{p(d1, side)} {p(c1, side)} {p(rtop, 1)}Z', (0.60, -0.16)),
            (f'M{p(wide, side)}C{p(a2, side)} {p(b2, side)} {p(low, 1)}L{p(rlow, 1)}C{p(d2, side)} {p(c2, side)} {p(rwide, side)}Z', (0.34, 0.58)),
            (f'M{p(rtop, 1)}C{p(c1, side)} {p(d1, side)} {p(rwide, side)}L{p(middle, 1)}Z', (0.27, -0.10)),
            (f'M{p(middle, 1)}L{p(rwide, side)}C{p(c2, side)} {p(d2, side)} {p(rlow, 1)}Z', (0.16, 0.30))]
        for d, (nx, ny) in shapes:
            n = (side * nx, ny, (1 - nx * nx - ny * ny) ** 0.5)
            falls = max(0, sum(x * y for x, y in zip(n, light)))
            half = (light[0], light[1], light[2] + 1)
            mirrors = max(0, sum(x * y for x, y in zip(n, half)) / sum(v * v for v in half) ** 0.5) ** 34
            v = min(1, 0.04 + 0.70 * falls + 0.55 * mirrors)
            colour = '#' + ''.join(f'{round(c + (255 - c) * v):02x}' for c in (70, 90, 114))
            out.append(f'<path d="{d}" fill="{colour}"/>')
    # The edges between them, and the light that glass gathers at its lower end
    seams = ''.join(f'M{p(top, 1)}L{p(rtop, 1)}M{p(wide, side)}L{p(rwide, side)}L{p(middle, 1)}M{p(rtop, 1)}C{p(c1, side)} {p(d1, side)} {p(rwide, side)}C{p(c2, side)} {p(d2, side)} {p(rlow, 1)}' for side in (1, -1))
    seams += f'M{p(rtop, 1)}L{p(rlow, 1)}L{p(low, 1)}'
    return ''.join(out) + f'<path d="{outer}" fill="url(#gather)"/><path d="{seams}" stroke="#fff" stroke-opacity=".34" stroke-width="1.1"/>'


outer, ridge = mirror(*BLADE), mirror(*RIDGE)
blade = f'{facets()}<path d="{outer}" fill="url(#sheen)"/><path d="{outer}" stroke="#fff" stroke-opacity=".9" stroke-width="2.4"/>'

DEFS = ('<defs>'
        '<linearGradient id="sheen" gradientUnits="userSpaceOnUse" x1="120" y1="40" x2="120" y2="130"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
        '<radialGradient id="gather" gradientUnits="userSpaceOnUse" cx="128" cy="182" r="46"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset=".45" stop-color="#e6f0fb" stop-opacity=".22"/><stop offset="1" stop-color="#dbe8f6" stop-opacity="0"/></radialGradient>'
        '<filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="11"/></filter>'
        '</defs>')
SIGN = f'{DEFS}<g filter="url(#glow)" opacity=".3">{blade}</g>{blade}'
SVG = '<svg xmlns="http://www.w3.org/2000/svg" {} fill="none" stroke-linecap="round" stroke-linejoin="round">{}</svg>'
place = lambda x, y, k: f'<g transform="translate({x} {y}) scale({k}) translate(-120 -111)">{SIGN}</g>'

TILE = ('<defs><linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d242d"/><stop offset="1" stop-color="#0c0f13"/></linearGradient>'
        '<linearGradient id="edge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".4" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity=".14"/></linearGradient></defs>'
        '<rect x="14" y="14" width="212" height="212" rx="50" fill="url(#tile)"/><rect x="15.5" y="15.5" width="209" height="209" rx="48.5" stroke="url(#edge)" stroke-width="2"/>')

# The word "PROTEUS", kept as outlines so that it looks the same without the font
WORD = (HERE / 'wordmark.txt').read_text().strip()

icon = SVG.format('width="256" height="256" viewBox="0 0 240 240"', TILE + place(120, 121, .85))
logo = SVG.format('width="512" height="512" viewBox="-24 -33 288 288"', SIGN)
banner = SVG.format('viewBox="0 0 900 240"', place(120, 122, .92) + f'<path transform="translate(221 166)" d="{WORD}" fill="#e4ebf2"/>')
# For the login screens: the sign with the name below it
stack = SVG.format('viewBox="0 0 400 346"', f'<g transform="translate(80 24)">{SIGN}</g>'
                   # A dark blur keeps the name readable in front of bright fog
                   f'<g transform="translate(36 330) scale(.508)"><path d="{WORD}" stroke="#05070a" stroke-width="26" opacity=".62" filter="url(#glow)"/><path d="{WORD}" fill="#eef3f8"/></g>')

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
    for name, values in (('proteusTheme.js', {'drawing': banner, 'loginDrawing': stack}), ('proteusFog.js', {'outline': outer, 'ridge': ridge}), ('proteusWelcome.js', {'sign': logo})):
        script = ROOT / 'native' / name
        text = script.read_text()
        for key, value in values.items():
            text, found = re.subn(rf"(const {key} = ')[^']*(';)", lambda m: m[1] + value + m[2], text)
            assert found == 1, f'{key} not found in {name}'
        script.write_text(text)
