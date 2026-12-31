#!/usr/bin/env python3
"""Draws the moving light behind the logo for the setup of Windows, as single pictures.

    proteus/windows/setup-light.py

It blends the pictures of proteus/light.mjs in the way of the start screen (bladelight.frag). The lamp goes once
around, so that the last picture leads to the first. Needs Pillow.
"""
import math
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

COLUMNS, ROWS, FRAMES, SIZE, SMOOTH = 5, 7, 60, 260, 4
WIDE = 2.16                                     # One picture shows this much of the drawing, see proteusGlass.js
GROUND = (10, 14, 19)                           # WizardBackColor in JellyfinDesktop.iss.in
root = Path(__file__).resolve().parents[2]
out = root / 'bundle/win/light'
out.mkdir(exist_ok=True)
sheet = Image.open(root / 'resources/images/light@2x.jpg').convert('L')
wide, high = sheet.width // COLUMNS, sheet.height // ROWS
cells = [[sheet.crop((i * wide, j * high, (i + 1) * wide, (j + 1) * high)).resize((SIZE, SIZE), Image.LANCZOS)
          for i in range(COLUMNS)] for j in range(ROWS)]


def curve(points):
    """Cubic curves: a start, and then three points for each"""
    line = [points[0]]
    for k in range(1, len(points), 3):
        a, b, c, d = line[-1], *points[k:k + 3]
        line += [tuple(a[n] * (1 - t) ** 3 + 3 * b[n] * t * (1 - t) ** 2 + 3 * c[n] * t * t * (1 - t) + d[n] * t ** 3 for n in (0, 1))
                 for t in (s / 24 for s in range(1, 25))]
    return line


W = 1.22
right = curve([(0, 8), (5, 30), (36, 118), (46, 152), (34, 160), (14, 170), (0, 214)])
inner = curve([(0, 48), (3, 64), (13, 118), (18, 146), (13, 152), (5, 164), (0, 186)])
scale = SIZE * SMOOTH / (224 * WIDE)


def place(x, y, side):
    return ((side * x * W) * scale + SIZE * SMOOTH / 2, (y - 111) * scale + SIZE * SMOOTH / 2)


lines = Image.new('L', (SIZE, SIZE))
for paths, strength, width in (([inner, [(46, 152), (18, 146)]], 0.2, 1.1), ([right], 0.72, 2.4)):
    picture = Image.new('L', (SIZE * SMOOTH,) * 2)
    pen = ImageDraw.Draw(picture)
    for path in paths:
        for side in (1, -1):
            pen.line([place(x, y, side) for x, y in path], fill=255, width=max(1, round(width * scale * 1.15)), joint='curve')
    lines = ImageChops.lighter(lines, picture.resize((SIZE, SIZE), Image.LANCZOS).point(lambda v: round(v * strength)))

# Out to nothing before the edge of the picture
fade = Image.new('L', (SIZE, SIZE))
fade.putdata([round(255 * min(1, max(0, (1 - math.hypot(x * 2 / (SIZE - 1) - 1, y * 2 / (SIZE - 1) - 1)) / 0.22))) for y in range(SIZE) for x in range(SIZE)])
# Every color there is follows from how bright a point is. In the bright parts, steps of 3 can't be
# seen and pack much better.
colors = []
for value in range(256):
    a = value / 255
    colors += [min(255, max(0, round(g * (1 - a) + 255 * a * (c * (1 - a) + a)))) for g, c in zip(GROUND, (0.86, 0.94, 1.03))]
total = 0
for frame in range(FRAMES):
    turn = 2 * math.pi * frame / FRAMES
    across = (0.5 * math.cos(turn) + 1) / 2 * (COLUMNS - 1)
    down = (0.35 * math.sin(turn) + 0.05 + 1) / 2 * (ROWS - 1)
    i, j = int(across), int(down)
    light = Image.blend(*(Image.blend(cells[r][i], cells[r][i + 1], across - i) for r in (j, j + 1)), down - j)
    light = ImageChops.multiply(light, fade)
    picture = ImageChops.add(light, ImageChops.multiply(lines, light.point(lambda v: 255 - v // 2)))
    picture = picture.point(lambda v: v if v < 56 else min(255, (v + 1) // 3 * 3))
    picture.putpalette(colors)
    file = out / f'{frame:02}.png'
    picture.save(file, optimize=True)
    total += file.stat().st_size
print(FRAMES, 'pictures,', total // 1024, 'KB')
