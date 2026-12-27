// Tests the installed Proteus on Windows, without a server and without a person:
//   node smoke.mjs "<folder with Proteus.exe>" <a small video> <the installer>
// 1. It starts, the page works, and the font is there
// 2. It plays a video
// 3. It finds an "update" on a pretended GitHub, loads and installs it, and starts again
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';

const [, , folder, video, installer] = process.argv;
const exe = path.join(folder, 'Proteus.exe');
const wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
const check = (name, ok, more = '') => { console.log(`${ok ? 'ok  ' : 'BAD '} ${name} ${more}`); if (!ok) bad++; return ok; };
mkdirSync('pictures', { recursive: true });

const picture = name => {
    try {
        execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Windows.Forms,System.Drawing;
$b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height;
[System.Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size); $i.Save('pictures\\${name}.png')`]);
    } catch (e) {
        console.log('no picture:', String(e).slice(0, 200));
    }
};
const running = () => execFileSync('tasklist', ['/FI', 'IMAGENAME eq Proteus.exe', '/FO', 'CSV', '/NH'], { encoding: 'utf8' })
    .split('\n').filter(l => l.startsWith('"Proteus')).map(l => +l.split('","')[1]);

const connect = async (seconds = 60) => {
    for (let i = 0; i < seconds * 2; i++) {
        try {
            const page = (await (await fetch('http://127.0.0.1:9444/json')).json()).find(t => t.type === 'page');
            if (page) {
                const socket = new WebSocket(page.webSocketDebuggerUrl);
                await new Promise((done, failed) => { socket.onopen = done; socket.onerror = failed; });
                let id = 0;
                const waiting = new Map();
                socket.onmessage = e => { const m = JSON.parse(e.data); waiting.get(m.id)?.(m.result); waiting.delete(m.id); };
                return {
                    run: async code => {
                        const result = await new Promise(done => {
                            waiting.set(++id, done);
                            socket.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: code, awaitPromise: true, returnByValue: true } }));
                        });
                        return result?.exceptionDetails ? `ERROR ${result.exceptionDetails.exception?.description}` : result?.result?.value;
                    },
                    close: () => socket.close()
                };
            }
        } catch { /* not there yet */ }
        await wait(500);
    }
    return null;
};
const start = (env = {}) => spawn(exe, ['--remote-debugging-port=9444'], { env: { ...process.env, QT_OPENGL: 'software', ...env }, detached: true, stdio: 'ignore' }).unref();

// ---- 1 ----
start();
let page = await connect();
if (!check('starts', !!page)) { picture('start'); process.exit(1); }
await wait(4000);
console.log('version', await page.run('jmpInfo.proteusVersion'), '|', await page.run('navigator.userAgent'));
check('the page can talk to Proteus', await page.run('apiPromise.then(a => !!a.player && !!a.update)') === true);
check('font', await page.run("[...document.fonts].some(f => f.family === 'Geist' && f.status === 'loaded')") === true);
picture('1-start');

// ---- 2 ----
await page.run(`window.said = []; for (const k of ['playing', 'error', 'finished', 'stopped']) api.player[k].connect(e => said.push(k + (k === 'error' ? ' ' + e : '')));
api.player.positionUpdate.connect(p => window.at = p);
api.player.load(${JSON.stringify('file:///' + path.resolve(video).replaceAll('\\', '/'))}, { startMilliseconds: 0, autoplay: true }, { type: 'video', headers: { 'User-Agent': 'Proteus' }, metadata: {} }, 1, -1, () => {}); 1`);
await wait(6000);
check('plays', String(await page.run('said.join()')).startsWith('playing'), await page.run('said.join()'));
check('the time goes on', await page.run('window.at > 1500') === true, await page.run('window.at'));
// The page is in front of the film
await page.run("document.head.append(Object.assign(document.createElement('style'), { textContent: 'html, body { background: transparent !important } body * { visibility: hidden !important }' })); 1");
await wait(700);
picture('2-film');
await page.run('api.player.stop(); 1');
await wait(800);
check('no update without a release', ['current', 'checking'].includes(await page.run('new Promise(r => api.update.status(s => r(s.state)))')));
page.run('api.system.exit(); 1');    // no answer: it is gone
await wait(1000);
page.close();
for (let i = 0; i < 30 && running().length; i++) await wait(500);
check('ends', running().length === 0);

// ---- 3 ----
if (installer) {
    const digest = createHash('sha256').update(readFileSync(installer)).digest('hex');
    const server = createServer((question, answer) => {
        if (question.url === '/latest') {
            answer.end(JSON.stringify({ tag_name: 'v99.0.0', assets: [{ name: 'Proteus-99.0.0-windows-x64-setup.exe', size: statSync(installer).size,
                digest: `sha256:${digest}`, browser_download_url: `http://127.0.0.1:${server.address().port}/file` }] }));
        } else {
            createReadStream(installer).pipe(answer);
        }
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const before = statSync(exe).ctimeMs;
    start({ PROTEUS_UPDATE_FEED: `http://127.0.0.1:${server.address().port}/latest` });
    page = await connect();
    const state = () => page.run('new Promise(r => api.update.status(s => r(s.state + " " + s.version)))');
    let now = '';
    for (let i = 0; i < 60 && !now.startsWith('ready'); i++) { await wait(1000); now = String(await state()); }
    check('update loaded and checked', now === 'ready v99.0.0', now);
    const [old] = running();
    page.run('api.update.restart(); 1');
    await wait(3000);
    page.close();
    let next = null;
    for (let i = 0; i < 120 && !next; i++) { await wait(1000); next = running().find(id => id !== old); }
    check('installed and started again by itself', !!next, `${old} -> ${next}`);
    check('the files are new', existsSync(exe) && statSync(exe).ctimeMs > before);
    await wait(5000);
    picture('3-updated');
    for (const id of running()) try { execFileSync('taskkill', ['/PID', id, '/F']); } catch { /* ended */ }
    server.close();
}
console.log(bad ? `${bad} BAD` : 'everything ok');
process.exit(bad ? 1 : 0);
