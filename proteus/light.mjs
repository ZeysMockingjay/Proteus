#!/usr/bin/env node
// Draws the light behind the logo for 5 x 7 places of the lamp, and saves these pictures in two
// sheets. The start screen and the small logo blend between them. So they show the light of the
// login page (native/proteusFog.js), but without its work.
//
//     proteus/light.mjs [port]
//
// Run it after a change of proteusFog.js or of the shape of the logo. Needs Node 22, Python with
// Pillow, and a Proteus that was started with --remote-debugging-port=9444.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const COLUMNS = 5, ROWS = 7, SIZE = 784;
const root = join(import.meta.dirname, '..');

// The original, except that the lamp stays where it is told to
let source = readFileSync(join(root, 'native/proteusFog.js'), 'utf8');
const change = (from, to) => {
    if (source.split(from).length !== 2) throw new Error(`proteusFog.js has changed: ${from}`);
    source = source.replace(from, to);
};
change('            turn++;\n', '            turn++;\n            window.lightDrawn?.(canvas);\n');
change('let time = Math.random() * 400;', 'let time = 131.4;');
change('        sizes.observe(canvas);\n', `
        stopped = true;
        window.lightAt = (x, y, count, done) => {
            [lean.x, lean.y, power, turn] = [x, y, 1, 0];
            const middle = time;
            for (let i = 0; i < count; i++) {
                time = i === count - 1 ? middle : middle - 1.2 + i * 2.4 / count;
                window.lightDrawn = i === count - 1 ? done : null;
                draw(1 / (i + 1));
            }
        };
        canvas.width = canvas.height = ${SIZE};
`);

const targets = await (await fetch(`http://127.0.0.1:${process.argv[2] ?? 9444}/json`)).json();
const socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(done => socket.onopen = done);
let count = 0;
const run = expression => new Promise((done, failed) => {
    const id = ++count;
    const listen = event => {
        const data = JSON.parse(event.data);
        if (data.id !== id) return;
        socket.removeEventListener('message', listen);
        if (data.result?.exceptionDetails) failed(new Error(data.result.exceptionDetails.exception?.description));
        else done(data.result?.result?.value);
    };
    socket.addEventListener('message', listen);
    socket.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } }));
});

await run(`${source};
    window.lightLogo = document.createElement('div');
    lightLogo.style.cssText = 'position:fixed;left:0;top:0;width:476px;aspect-ratio:400/346;z-index:9';
    lightLogo.innerHTML = '<img>';
    document.body.append(lightLogo);
    window.proteusFog(lightLogo);
    window.lightPaper = Object.assign(document.createElement('canvas'), { width: ${SIZE}, height: ${SIZE} }).getContext('2d', { willReadFrequently: true });
    1`);
const cells = [];
for (let row = 0; row < ROWS; row++) for (let column = 0; column < COLUMNS; column++) {
    const text = await run(`(() => {
        lightAt(${column / (COLUMNS - 1) * 2 - 1}, ${row / (ROWS - 1) * 2 - 1}, 36, canvas => {
            lightPaper.fillStyle = '#0b0c0f';
            lightPaper.fillRect(0, 0, ${SIZE}, ${SIZE});
            lightPaper.drawImage(canvas, 0, 0);
        });
        const { data } = lightPaper.getImageData(0, 0, ${SIZE}, ${SIZE});
        let text = '';
        for (let i = 0; i < data.length; i += 4) text += String.fromCharCode(data[i], data[i + 1], data[i + 2]);
        return btoa(text);
    })()`);
    cells.push(Buffer.from(text, 'base64'));
}
await run('lightLogo.remove(); 1');
socket.close();

// What the light adds to the dark background, as grey. The colour is added when it is shown.
const folder = mkdtempSync(join(tmpdir(), 'light-'));
writeFileSync(join(folder, 'cells'), Buffer.concat(cells));
const result = spawnSync('python3', ['-', folder, root, SIZE, COLUMNS, ROWS], { stdio: ['pipe', 'inherit', 'inherit'], input: `
import base64, io, pathlib, sys
from PIL import Image, ImageChops
folder, root = map(pathlib.Path, sys.argv[1:3])
size, columns, rows = map(int, sys.argv[3:])
data, step = (folder / 'cells').read_bytes(), size * size * 3
background = Image.new('RGB', (size, size), (0x0b, 0x0c, 0x0f))
cells = [ImageChops.subtract(Image.frombytes('RGB', (size, size), data[i * step:(i + 1) * step]), background).convert('L')
         .crop((104, 104, 680, 680)) for i in range(columns * rows)]

def sheet(width):
    all = Image.new('L', (width * columns, width * rows))
    for i, cell in enumerate(cells):
        all.paste(cell.resize((width, width), Image.LANCZOS), (i % columns * width, i // columns * width))
    return all

sheet(288).save(root / 'resources/images/light.jpg', quality=88, optimize=True)
sheet(576).save(root / 'resources/images/light@2x.jpg', quality=84, optimize=True)
# Fine lines get lost in the small one, so it is a little brighter
small = io.BytesIO()
sheet(144).point([min(255, round(255 * (min(1, v / 255 * 1.25)) ** 0.88)) for v in range(256)]).save(small, 'JPEG', quality=80, optimize=True)
(root / 'native/proteusLight.js').write_text('// The light behind the small logo, see proteusGlass.js. Written by proteus/light.mjs.\\n'
    "window.proteusLight = 'data:image/jpeg;base64," + base64.b64encode(small.getvalue()).decode() + "';\\n")
` });
rmSync(folder, { recursive: true });
process.exit(result.status);
