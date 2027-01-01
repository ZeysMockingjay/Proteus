#!/usr/bin/env python3
"""Draws everything that the setup of Windows shows, in the look of the app (Proteus Lens).

    proteus/windows/setup-look.py                  the pictures, into bundle/win/look
    proteus/windows/setup-look.py --preview a.png  also how the pages look with them

The setup can only show pictures, so all lights are drawn here, with the numbers of the app: the buttons and words
of native/proteusLens.js, the moving light of bladelight.frag, the outlines of proteus/logo.py. Where they go is
said in setup-look.iss, which has the same sizes. Needs Pillow.
"""
import math
import random
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'bundle/win/look'
GROUND = (9, 13, 18)                            # also in setup-look.iss
WIDTH, HEIGHT = 640, 480                        # the window
LOGO, FRAMES, SHARP = 300, 60, 1.5              # the logo with its light: size, pictures, and points per point
SCALES = (1, 1.25, 1.5, 2)                      # of Windows, for everything with letters
CELL, STEPS = (220, 56), 6                      # one button or word, and how many pictures from rest to hover
WORD = 158                                      # as much of a cell as a word gets, so that three fit next to each other
TINT = (0.86, 0.94, 1.03)
random.seed(7)


# ---- The ground and the logo. How bright a point is decides its color, so they need 256 colors together.

def colors():
    out = []
    for v in range(256):
        a = v / 255
        out += [min(255, max(0, round(g * (1 - a) + 255 * a * (c * (1 - a) + a)))) for g, c in zip(GROUND, TINT)]
    return out


def ellipse(size, center, radius, curve):
    """An ellipse of light as a mask. curve: how strong it is, from 0 to 1, by the distance from 0 to 1"""
    w, h = max(1, round(radius[0] * 2)), max(1, round(radius[1] * 2))
    spot = Image.radial_gradient('L').resize((w, h), Image.BICUBIC)
    # (that picture reaches 255 in its corners, so the circle inside it ends at 181)
    spot = spot.point([round(255 * max(0, min(1, curve(min(1, v / 180.3))))) for v in range(256)])
    out = Image.new('L', size)
    out.paste(spot, (round(center[0] - radius[0]), round(center[1] - radius[1])))
    return out


def soft(u):
    return (1 - u * u) ** 2


def shine(x, y):
    """The quiet light behind the logo, in steps of brightness, not rounded yet"""
    u = math.hypot((x - WIDTH / 2) / 330, (y - LOGO / 2 - 6) / 160)
    return 10 * soft(u) if u < 1 else 0


def rounded(v, loud):
    """Steps of such dark colors can be seen, unless chance decides where one ends"""
    return int(v + 0.5 + (random.random() - 0.5) * loud)


def ground(scale):
    w, h = round(WIDTH * scale), round(HEIGHT * scale)
    picture = Image.new('L', (w, h))
    picture.putdata([rounded(shine((x + 0.5) / scale, (y + 0.5) / scale), 1) for y in range(h) for x in range(w)])
    return picture


def curve(points):
    line = [points[0]]
    for k in range(1, len(points), 3):
        a, b, c, d = line[-1], *points[k:k + 3]
        line += [tuple(a[n] * (1 - t) ** 3 + 3 * b[n] * t * (1 - t) ** 2 + 3 * c[n] * t * t * (1 - t) + d[n] * t ** 3 for n in (0, 1))
                 for t in (s / 24 for s in range(1, 25))]
    return line


def outline(text):
    """The closed lines of a path that knows M, L, Q and Z"""
    out, line = [], []
    for kind, numbers in re.findall(r'([MLQZ])([^MLQZ]*)', text):
        n = [float(v) for v in numbers.split()]
        if kind == 'M':
            line = [(n[0], n[1])]
        elif kind == 'L':
            line.append((n[0], n[1]))
        elif kind == 'Q':
            a = line[-1]
            line += [tuple(a[i] * (1 - t) ** 2 + 2 * n[i] * t * (1 - t) + n[i + 2] * t * t for i in (0, 1)) for t in (s / 10 for s in range(1, 11))]
        else:
            out.append(line)
    return out


def logo():
    """The blade with the name below it, 60 times, with the lamp going once around"""
    size, smooth, wide = round(LOGO * SHARP), 4, 2.16      # (one cell shows this much of the drawing, see proteusGlass.js)
    sheet = Image.open(ROOT / 'resources/images/light@2x.jpg').convert('L')
    cw, ch = sheet.width // 5, sheet.height // 7
    cells = [[sheet.crop((i * cw, j * ch, (i + 1) * cw, (j + 1) * ch)).resize((size, size), Image.LANCZOS) for i in range(5)] for j in range(7)]
    k = size * smooth / (224 * wide)
    blade = curve([(0, 8), (5, 30), (36, 118), (46, 152), (34, 160), (14, 170), (0, 214)])
    ridge = curve([(0, 48), (3, 64), (13, 118), (18, 146), (13, 152), (5, 164), (0, 186)])
    place = lambda x, y, side: (side * x * 1.22 * k + size * smooth / 2, (y - 111) * k + size * smooth / 2)
    lines = Image.new('L', (size, size))
    for paths, strength, width in (([ridge, [(46, 152), (18, 146)]], 0.2, 1.1), ([blade], 0.72, 2.4)):
        picture = Image.new('L', (size * smooth,) * 2)
        pen = ImageDraw.Draw(picture)
        for path in paths:
            for side in (1, -1):
                pen.line([place(x, y, side) for x, y in path], fill=255, width=max(1, round(width * k * 1.15)), joint='curve')
        lines = ImageChops.lighter(lines, picture.resize((size, size), Image.LANCZOS).point(lambda v: round(v * strength)))
    # The name, as large and as far away as on the page that asks for the server
    word = Image.new('1', (size * smooth,) * 2)
    shapes = outline((ROOT / 'proteus/wordmark.txt').read_text())
    left, right = min(x for s in shapes for x, _ in s), max(x for s in shapes for x, _ in s)
    for shape in shapes:
        part = Image.new('1', word.size)
        ImageDraw.Draw(part).polygon([((x - (left + right) / 2) * 0.508 * k + size * smooth / 2, (306 - 111 + y * 0.508) * k + size * smooth / 2) for x, y in shape], fill=1)
        word = ImageChops.logical_xor(word, part)
    word = word.convert('L').resize((size, size), Image.LANCZOS).point(lambda v: round(v * 0.945))
    far = [math.hypot(x * 2 / (size - 1) - 1, y * 2 / (size - 1) - 1) for y in range(size) for x in range(size)]
    fade = Image.new('L', (size, size))
    fade.putdata([round(255 * min(1, max(0, (1 - u) / 0.22))) for u in far])
    # The same light behind it as on the ground, but without chance, which doesn't pack
    behind = Image.new('L', (size, size))
    behind.putdata([rounded(shine((WIDTH - LOGO) / 2 + (i % size + 0.5) / SHARP, (i // size + 0.5) / SHARP), 0) for i in range(size * size)])
    for frame in range(FRAMES):
        turn = 2 * math.pi * frame / FRAMES
        across, down = (0.5 * math.cos(turn) + 1) / 2 * 4, (0.35 * math.sin(turn) + 0.05 + 1) / 2 * 6
        i, j = int(across), int(down)
        light = Image.blend(*(Image.blend(cells[r][i], cells[r][i + 1], across - i) for r in (j, j + 1)), down - j)
        light = ImageChops.multiply(light, fade)
        picture = ImageChops.add(light, ImageChops.multiply(lines, light.point(lambda v: 255 - v // 2)))
        # In the bright parts, steps of 3 can't be seen and pack much better
        picture = picture.point(lambda v: v if v < 56 else min(255, (v + 1) // 3 * 3))
        yield ImageChops.lighter(ImageChops.add(picture, behind), word)


# ---- Buttons and words

def font(size, weight):
    f = ImageFont.truetype(str(ROOT / 'proteus/fonts/Geist.ttf'), size)
    f.set_variation_by_axes([weight])
    return f


def put(picture, color, mask, strength=1.0):
    if strength < 1:
        mask = mask.point(lambda v: round(v * strength))
    picture.paste(color, (0, 0), mask)


def letters(size, text, points, weight, center, scale):
    """Letters as a mask. Drawn four times as large, so that they can grow in parts of a point."""
    f = font(round(points * scale * 4), weight)
    big = Image.new('L', (size[0] * 4, size[1] * 4))
    ImageDraw.Draw(big).text((center[0] * 4, center[1] * 4), text, font=f, fill=255, anchor='mm')
    return big.resize(size, Image.BOX)


def button(text, t, s, first=True):
    """One button, as in proteusLens.js: only light on its upper and lower edge, and a trace of grained glow"""
    size = tuple(round(v * s) for v in CELL)
    w, h = (196 if first else 130) * s, 44 * s
    x, y = (size[0] - w) / 2, (size[1] - h) / 2
    glow, more, thick = (0.28 + 0.14 * t, 1.3 + 0.3 * t, 2.8 + 0.3 * t) if first else (0.1 + 0.1 * t, 1 + 0.24 * t, 2.2 + 0.4 * t)
    out = Image.new('RGB', size, GROUND)
    line = lambda u: 1 - u
    grained = ellipse(size, (x + w * 0.5, y + h * 1.16), (w * 0.62, h * 0.84), lambda u: glow * (1 - u))
    grained = ImageChops.multiply(grained, ellipse(size, (x + w * 0.5, y + h * 1.16), (w * 0.64, h * 0.96), lambda u: 1 if u < 0.3 else (1 - u) / 0.7))
    grain = Image.new('L', size)
    grain.putdata([round(255 * (0.86 + 0.14 * (random.random() + random.random()))) for _ in range(size[0] * size[1])])
    grained = ImageChops.multiply(grained, grain)
    shape = Image.new('L', (size[0] * 4, size[1] * 4))
    ImageDraw.Draw(shape).rounded_rectangle((x * 4, y * 4, (x + w) * 4 - 1, (y + h) * 4 - 1), radius=h * 2, fill=255)
    shape = shape.resize(size, Image.LANCZOS)
    # A line of light is 2 to 3 points high, so it is drawn larger first
    def edge(at, top, width, high, strength):
        big = ellipse((size[0], size[1] * 8), (x + w * at, (y + (0 if top else h)) * 8), (w * width, high * s * 8), lambda u: min(1, strength * (1 - u)))
        return big.resize(size, Image.BOX)
    put(out, (178, 206, 236), ImageChops.multiply(grained, shape))
    put(out, (214, 228, 242), ImageChops.multiply(edge(0.61, False, 0.46, thick * 0.86, 0.5 * more), shape))
    put(out, (244, 249, 253), ImageChops.multiply(edge(0.41, True, 0.48, thick, 0.8 * more), shape))
    put(out, (255, 255, 255), letters(size, text, 15.5 if first else 14, 430, (size[0] / 2, size[1] / 2), s))
    return out


def word(text, t, s, switch=None, draw=None):
    """A word as in the bar at the top: under the pointer larger, thicker, and with a light from behind it"""
    size = tuple(round(v * s) for v in CELL)
    out = Image.new('RGB', size, GROUND)
    grow, points = 1 + 0.09 * t, 13.2
    wide = font(round(points * s * 4), 400).getlength(text) / 4 if text else 14 * s
    room = 39 * s if switch is not None else 0
    # (next to a switch it only grows away from it)
    middle = size[0] / 2 + room / 2 + (wide * (grow - 1) * 0.5 + 2.2 * s * t if room else 0)
    # (the cross only has 48 pixels, in the corner)
    reach = 23 * s if draw else min(WORD * s / 2 - 1, (wide + room) / 2 + 42 * s)
    high = min(reach, size[1] / 2 - 1)
    stops = ((0, 0.4), (0.26, 0.24), (0.54, 0.1), (0.78, 0.03), (1, 0))
    def fall(u):
        for (a, p), (b, q) in zip(stops, stops[1:]):
            if u <= b:
                return p + (q - p) * (u - a) / (b - a)
        return 0
    if t:
        put(out, (230, 239, 248), ellipse(size, (size[0] / 2, size[1] / 2), (reach * (0.82 + 0.18 * t), high * (0.82 + 0.18 * t)), fall), 0.62 * t)
    ink = tuple(round(a + (255 - a) * t) for a in (214, 226, 238))
    if draw:
        big = Image.new('L', (size[0] * 4, size[1] * 4))
        draw(ImageDraw.Draw(big), size[0] * 2, size[1] * 2, s * 4 * grow, t)
        mask = big.resize(size, Image.LANCZOS)
    else:
        mask = letters(size, text, points * grow, 400 + 130 * t, (middle, size[1] / 2), s)
    if t:
        put(out, (236, 243, 250), mask.filter(ImageFilter.GaussianBlur(7 * s)), 0.9 * t)
    put(out, ink, mask, 0.8 + 0.2 * t)
    if switch is not None:
        # The switch of the settings, a little smaller
        big, k = Image.new('L', (size[0] * 4, size[1] * 4)), s * 4
        knob = Image.new('L', big.size)
        w, h, x, y = 30 * k, 17 * k, size[0] * 2 - (wide * 4 + room * 4) / 2, size[1] * 2 - 8.5 * k
        pen = ImageDraw.Draw(big)
        pen.rounded_rectangle((x, y, x + w, y + h), radius=h / 2, fill=255)
        if not switch:
            inner = Image.new('L', big.size, 255)
            ImageDraw.Draw(inner).rounded_rectangle((x + 1.1 * k, y + 1.1 * k, x + w - 1.1 * k, y + h - 1.1 * k), radius=h / 2, fill=0)
            big = ImageChops.multiply(big, inner)
        at = x + (w - h if switch else 0)
        ImageDraw.Draw(knob).ellipse((at + 2.6 * k, y + 2.6 * k, at + h - 2.6 * k, y + h - 2.6 * k), fill=255)
        big, knob = big.resize(size, Image.LANCZOS), knob.resize(size, Image.LANCZOS)
        put(out, (223, 231, 239), big, 0.9 + 0.1 * t if switch else 0.24 + 0.2 * t)
        put(out, (15, 21, 28) if switch else (224, 232, 240), knob, 1 if switch else 0.7 + 0.3 * t)
    return out


def cross(pen, x, y, k, t):
    r, w = 4.6 * k, round((1.25 + 0.5 * t) * k)
    for side in (1, -1):
        pen.line((x - r, y - r * side, x + r, y + r * side), fill=255, width=w)


def point(t, s, line=True):
    """The end of the line of the progress, on that line: what is done to its left, the rest to its right"""
    size = tuple(round(v * s) for v in CELL)
    out = Image.new('RGB', size, GROUND)
    pen = ImageDraw.Draw(out)
    mix = lambda a: tuple(round(g + (c - g) * a) for g, c in zip(GROUND, (224, 230, 236)))
    top, high = round(size[1] / 2 - s), round(2 * s)
    if line:
        pen.rectangle((0, top, size[0] / 2, top + high - 1), fill=mix(0.9))
        pen.rectangle((size[0] / 2, top, size[0], top + high - 1), fill=mix(0.16))
    put(out, (230, 240, 250), ellipse(size, (size[0] / 2, size[1] / 2), (26 * s, 15 * s), lambda u: 0.5 * (1 - u) ** 2), 0.55 + 0.45 * t)
    dot = Image.new('L', (size[0] * 4, size[1] * 4))
    ImageDraw.Draw(dot).ellipse([v * 4 for v in (size[0] / 2 - 3.4 * s, size[1] / 2 - 3.4 * s, size[0] / 2 + 3.4 * s, size[1] / 2 + 3.4 * s)], fill=255)
    put(out, (255, 255, 255), dot.resize(size, Image.LANCZOS))
    return out


# The order is the one of the numbers in setup-look.iss
ROWS = [
    ('install', lambda t, s: button('Install', t, s)),
    ('update', lambda t, s: button('Update', t, s)),
    ('open', lambda t, s: button('Open Proteus', t, s)),
    ('goon', lambda t, s: button('Close it and go on', t, s)),
    ('remove', lambda t, s: button('Remove', t, s)),
    ('icon on', lambda t, s: word('Desktop icon', t, s, switch=True)),
    ('icon off', lambda t, s: word('Desktop icon', t, s, switch=False)),
    ('folder', lambda t, s: word('Other folder', t, s)),
    ('everyone', lambda t, s: word('For everyone', t, s)),
    ('settings on', lambda t, s: word('My settings too', t, s, switch=True)),
    ('settings off', lambda t, s: word('My settings too', t, s, switch=False)),
    ('cancel', lambda t, s: word('Cancel', t, s)),
    ('close', lambda t, s: word('Close', t, s)),
    ('cross', lambda t, s: word('', t, s, draw=cross)),
    ('point', point),
    ('glow', lambda t, s: point(t, s, line=False)),
]


def ease(step):
    u = step / (STEPS - 1)
    return u * u * (3 - 2 * u)


def sheet(s):
    w, h = (round(v * s) for v in CELL)
    out = Image.new('RGB', (w * STEPS, h * len(ROWS)), GROUND)
    for row, (_, draw) in enumerate(ROWS):
        for step in range(STEPS):
            out.paste(draw(ease(step), s), (step * w, row * h))
    return out


def preview(file, sheets, frames, s=1.5):
    """The pages next to each other. The same places as in setup-look.iss."""
    names, cells = [n for n, _ in ROWS], sheets[s]
    w, h = (round(v * s) for v in CELL)
    def page(items, texts, frame, line=None):
        out = ground(s)
        out.putpalette(colors())
        out = out.convert('RGB')
        face = frames[frame].copy()
        face.putpalette(colors())
        out.paste(face.convert('RGB').resize((round(LOGO * s),) * 2, Image.LANCZOS), (round((WIDTH - LOGO) / 2 * s), 0))
        for name, step, x, y in items:
            r = names.index(name)
            part = w if r < 5 else round((48 if name == 'cross' else WORD) * s)
            left = step * w + (w - part) // 2
            out.paste(cells.crop((left, r * h, left + part, (r + 1) * h)), (round(x * s - part / 2), round(y * s - h / 2)))
        if line is not None:
            pen, left = ImageDraw.Draw(out), (WIDTH - 340) / 2
            mix = lambda a: tuple(round(g + (c - g) * a) for g, c in zip(GROUND, (224, 230, 236)))
            at = left + 340 * line
            pen.rectangle((left * s, 334 * s - s, (left + 340) * s, 334 * s + s - 1), fill=mix(0.16))
            pen.rectangle((left * s, 334 * s - s, at * s, 334 * s + s - 1), fill=mix(0.9))
            r = names.index('point')
            part = cells.crop((round(w / 2 - 28 * s), r * h + round(h / 2 - 16 * s), round(w / 2 + 28 * s), r * h + round(h / 2 + 16 * s)))
            out.paste(part, (round((at - 28) * s), round(318 * s)))
        for text, size, weight, color, y in texts:
            mask = letters(out.size, text, size, weight, (out.width / 2, y * s), s)
            out.paste(color, (0, 0), mask)
        return out
    soft_ink, quiet = (196, 208, 220), (118, 130, 142)
    pages = [
        page([('install', 0, 320, 334), ('icon on', 0, 160, 424), ('folder', 0, 320, 424), ('everyone', 0, 480, 424), ('cross', 0, 616, 24)],
             [(r'C:\Users\You\AppData\Local\Programs\Proteus', 12, 400, quiet, 385)], 8),
        page([('install', 5, 320, 334), ('icon off', 0, 160, 424), ('folder', 5, 320, 424), ('everyone', 0, 480, 424), ('cross', 0, 616, 24)],
             [(r'C:\Users\You\AppData\Local\Programs\Proteus', 12, 400, quiet, 385)], 22),
        page([('cancel', 0, 320, 424)], [('Installing', 15, 400, soft_ink, 366)], 36, 0.62),
        page([('open', 0, 320, 334), ('close', 0, 320, 424), ('cross', 5, 616, 24)], [('Proteus is installed.', 15, 400, soft_ink, 385)], 50),
    ]
    gap = 14
    both = Image.new('RGB', (pages[0].width * 2 + gap, pages[0].height * 2 + gap), (70, 74, 80))
    for k, p in enumerate(pages):
        both.paste(p, ((k % 2) * (p.width + gap), (k // 2) * (p.height + gap)))
    both.save(file)


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    for old in OUT.glob('*.png'):
        old.unlink()
    faces = list(logo())
    for number, face in enumerate(faces):
        face = face.copy()
        face.putpalette(colors())
        face.save(OUT / f'light{number:02}.png', optimize=True)
    back = ground(SHARP)
    back.putpalette(colors())
    back.save(OUT / 'ground.png', optimize=True)
    with ProcessPoolExecutor() as pool:
        sheets = dict(zip(SCALES, pool.map(sheet, SCALES)))
    for s, picture in sheets.items():
        # Nobody can tell 255 of these dark greys from all of them, and the file gets smaller
        picture.quantize(255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(OUT / f'parts{round(s * 100)}.png', optimize=True)
    size = sum(f.stat().st_size for f in OUT.glob('*.png'))
    print(len(list(OUT.glob('*.png'))), 'pictures,', size // 1024, 'KB')
    if '--preview' in sys.argv:
        preview(sys.argv[sys.argv.index('--preview') + 1], sheets, faces)
