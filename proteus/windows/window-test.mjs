// Tests on Windows, with the installers of two versions and without a server:
//   node window-test.mjs <the older -setup.exe> <the newer -setup.exe>
// 1. Updating from within Proteus starts it again: installed for one person, for everyone, with the icon next to
//    the clock, and if somebody closes Proteus and opens it again while the update is being installed
// 2. The buttons of the window can be seen: light and dark Windows, scrolling, maximized, in the background
// It changes settings of Windows and deletes the ones of Proteus, so it only runs on the computers of GitHub.
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import readline from 'node:readline';

if (!process.env.CI) throw new Error('This only runs in CI.');
const [, , oldSetup, newSetup, only = ''] = process.argv;    // only: part of the names of updates, or "window"
const wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
const check = (name, ok, more = '') => { console.log(`${ok ? 'ok  ' : 'BAD '} ${name} ${more}`); if (!ok) bad++; return ok; };
mkdirSync('pictures', { recursive: true });
const local = process.env.LOCALAPPDATA;
const PLACES = { person: path.join(local, 'Programs', 'Proteus', 'Proteus.exe'), everyone: path.join(process.env.ProgramFiles, 'Proteus', 'Proteus.exe') };

// One PowerShell that stays open: starting it takes a second each time
const shell = spawn('powershell', ['-NoProfile', '-NonInteractive', '-Command', '-'], { stdio: ['pipe', 'pipe', 'inherit'] });
const answers = [];
let lines = [];
readline.createInterface({ input: shell.stdout }).on('line', line => { if (line === '--end--') { answers.shift()?.(lines.join('\n')); lines = []; } else lines.push(line); });
const ask = code => new Promise(done => { answers.push(done); shell.stdin.write(`${code.replace(/\s*\n\s*/g, ' ')}\nWrite-Output '--end--'\n`); });
const helper = `using System; using System.Drawing; using System.Runtime.InteropServices; using System.Text;
public static class W {
  public struct R { public int L, T, Ri, B; }
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern void mouse_event(uint f, int x, int y, int d, UIntPtr e);
  [DllImport("user32.dll")] static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, string l, uint f, uint t, out IntPtr r);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
  delegate bool Each(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each e, IntPtr l);
  public static IntPtr Find(uint process) { IntPtr found = IntPtr.Zero; int most = 0; EnumWindows((h, l) => { uint p; GetWindowThreadProcessId(h, out p); R r;
    if (p == process && IsWindowVisible(h) && GetWindowTextLength(h) > 0 && GetWindowRect(h, out r) && (r.Ri - r.L) * (r.B - r.T) > most) { most = (r.Ri - r.L) * (r.B - r.T); found = h; } return true; }, IntPtr.Zero); return found; }
  public static string Tell(uint process) { IntPtr h = Find(process); if (h == IntPtr.Zero) return "no window"; R r; GetWindowRect(h, out r); int dark; int ok = DwmGetWindowAttribute(h, 20, out dark, 4);
    return "window " + r.L + "," + r.T + " " + (r.Ri - r.L) + "x" + (r.B - r.T) + " dark=" + (ok == 0 ? dark.ToString() : "?") + " style=" + GetWindowLong(h, -16).ToString("x") + (GetForegroundWindow() == h ? " in front" : " behind"); }
  public static void Front(uint process) { IntPtr h = Find(process); keybd_event(0x12, 0, 0, UIntPtr.Zero); SetForegroundWindow(h); keybd_event(0x12, 0, 2, UIntPtr.Zero); }
  public static void Show(uint process, int how) { ShowWindow(Find(process), how); }
  public static void Close(uint process) { PostMessage(Find(process), 0x10, IntPtr.Zero, IntPtr.Zero); }
  public static void To(uint process) { R r; GetWindowRect(Find(process), out r); SetCursorPos((r.L + r.Ri) / 2, (r.T + r.B) / 2); mouse_event(1, 1, 1, 0, UIntPtr.Zero); }
  public static void Wheel(int steps) { mouse_event(0x800, 0, 0, steps * 120, UIntPtr.Zero); }
  public static void NewColours() { IntPtr r; SendMessageTimeout((IntPtr)0xffff, 0x1a, IntPtr.Zero, "ImmersiveColorSet", 2, 2000, out r); SendMessageTimeout((IntPtr)0xffff, 0x31a, IntPtr.Zero, null, 2, 2000, out r); }
  // How much the brightest (or darkest) part of a button differs from the title bar around it, 0 to 255
  public static string Buttons(uint process, string file) { R r; GetWindowRect(Find(process), out r); int w = 220, h = 46; int right = Math.Min(r.Ri, System.Windows.Forms.Screen.PrimaryScreen.Bounds.Right), top = Math.Max(0, r.T);
    using (Bitmap b = new Bitmap(w, h)) { using (Graphics g = Graphics.FromImage(b)) g.CopyFromScreen(right - w, top, 0, 0, b.Size); b.Save(file); StringBuilder s = new StringBuilder(); Color ground = b.GetPixel(60, 16); s.Append("ground " + ground.R + "," + ground.G + "," + ground.B + " buttons");
      for (int i = 3; i >= 1; i--) { int most = 0; for (int x = w - 8 - i * 46 + 12; x < w - 8 - i * 46 + 34; x++) for (int y = 8; y < 26; y++) { Color c = b.GetPixel(x, y); most = Math.Max(most, Math.Max(Math.Abs(c.R - ground.R), Math.Max(Math.Abs(c.G - ground.G), Math.Abs(c.B - ground.B)))); } s.Append(" " + most); } return s.ToString(); } }
  public static void Picture(string file) { Rectangle s = System.Windows.Forms.Screen.PrimaryScreen.Bounds; using (Bitmap b = new Bitmap(s.Width, s.Height)) { using (Graphics g = Graphics.FromImage(b)) g.CopyFromScreen(0, 0, 0, 0, b.Size); b.Save(file); } }
}`;
await ask(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing; Add-Type -ReferencedAssemblies System.Windows.Forms,System.Drawing -TypeDefinition ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${Buffer.from(helper).toString('base64')}')))`);
await ask('[W]::SetProcessDPIAware()');
console.log(await ask(`(Get-CimInstance Win32_VideoController | ForEach-Object { "$($_.Name) $($_.CurrentHorizontalResolution)x$($_.CurrentVerticalResolution) $($_.CurrentRefreshRate) Hz" }) -join '; '; [Environment]::OSVersion.VersionString`));

const list = async () => (await ask(`Get-Process | Where-Object { $_.Name -match '^Proteus' } | ForEach-Object { "$($_.Id) $($_.Name)" }`)).split('\n').filter(Boolean).map(l => l.trim()).map(l => ({ id: +l.split(' ')[0], name: l.slice(l.indexOf(' ') + 1) }));
const running = async () => (await list()).filter(p => p.name === 'Proteus').map(p => p.id);
const quiet = ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART'];
const run = (file, args) => execFileSync(file, args, { stdio: 'ignore', timeout: 120000 });
const end = async () => { await ask(`Get-Process | Where-Object { $_.Name -match '^Proteus|^QtWebEngineProcess' } | Stop-Process -Force`); await wait(1500); };
const clean = async () => {
    await end();
    for (const exe of Object.values(PLACES)) {
        const remover = path.join(path.dirname(exe), 'unins000.exe');
        if (!existsSync(remover)) continue;
        run(remover, quiet);
        for (let i = 0; i < 60 && existsSync(exe); i++) await wait(500);
    }
    await wait(1500);
    for (const f of ['Proteus', path.join('cache', 'Proteus')]) rmSync(path.join(local, f), { recursive: true, force: true, maxRetries: 5 });
};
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
                return { close: () => socket.close(), run: async code => {
                    const result = await Promise.race([wait(20000), new Promise(done => { waiting.set(++id, done); socket.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: code, awaitPromise: true, returnByValue: true } })); })]);
                    return result?.exceptionDetails ? `ERROR ${result.exceptionDetails.exception?.description}` : result?.result?.value; } };
            }
        } catch { /* not there yet */ }
        await wait(500);
    }
    return null;
};
const start = (exe, env = {}, args = []) => spawn(exe, ['--remote-debugging-port=9444', ...args], { env: { ...process.env, QT_OPENGL: 'software', ...env }, detached: true, stdio: 'ignore' }).unref();

// What GitHub would answer
const digest = createHash('sha256').update(readFileSync(newSetup)).digest('hex');
const server = createServer((question, answer) => {
    if (question.url !== '/latest') return createReadStream(newSetup).pipe(answer);
    answer.end(JSON.stringify({ tag_name: 'v99.0.0', assets: [{ name: 'Proteus-99.0.0-windows-x64-setup.exe', size: statSync(newSetup).size, digest: `sha256:${digest}`, browser_download_url: `http://127.0.0.1:${server.address().port}/file` }] }));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const FEED = { PROTEUS_UPDATE_FEED: `http://127.0.0.1:${server.address().port}/latest` };

// ---- 1 ----
const update = async (name, { place = 'person', tray = false, how = 'restart' } = {}) => {
    if (only && !name.includes(only)) return;
    await clean();
    run(oldSetup, [...quiet, place === 'person' ? '/CURRENTUSER' : '/ALLUSERS']);
    const exe = PLACES[place], before = statSync(exe).ctimeMs;
    start(exe, FEED);
    const page = await connect();
    if (!page) return check(name, false, 'did not start');
    if (tray) { await page.run(`apiPromise.then(a => a.settings.setValue('main', 'enableWindowsTrayIcon', true)); 1`); await wait(1000); }
    let now = '';
    for (let i = 0; i < 60 && !now.startsWith('ready'); i++) { await wait(1000); now = String(await page.run('apiPromise.then(a => new Promise(r => a.update.status(s => r(s.state))))')); }
    const [old] = await running();
    const began = Date.now(), story = [];
    let last = '';
    const look = async () => { const all = (await list()).map(p => `${p.name}:${p.id}`).sort().join(' ') || 'nothing'; if (all !== last) story.push(`${((Date.now() - began) / 1000).toFixed(1)} s ${last = all}`); };
    if (how === 'restart') page.run('apiPromise.then(a => a.update.restart()); 1'); else await ask(`[W]::Close(${old})`);
    page.close();
    let again = how === 'restart' ? 0 : Date.now() + 2500, next = null, opened = false;
    // It has to be there, and to stay
    for (let since = 0; Date.now() - began < 75000;) {
        await wait(150);
        await look();
        if (again && Date.now() > again) { start(exe, FEED); again = 0; opened = true; story.push(`${((Date.now() - began) / 1000).toFixed(1)} s opened by hand`); }
        const id = (await running()).find(i => i !== old);
        if (id !== next) { next = id; since = Date.now(); }
        if (next && statSync(exe, { throwIfNoEntry: false })?.ctimeMs > before && !(await list()).some(p => /setup/.test(p.name)) && Date.now() - since > 9000) break;
    }
    const isNew = existsSync(exe) && statSync(exe).ctimeMs > before;
    const window = next ? await ask(`[W]::Tell(${next})`) : 'not running';
    check(`update: ${name}`, !!next && isNew && /^window/.test(window), `${isNew ? 'new files' : 'OLD FILES'}, ${window}\n       ${story.join('\n       ')}`);
    await ask(`[W]::Picture('${process.cwd()}\\pictures\\update-${name.replace(/\W+/g, '-')}.png')`);
    // What the installer says about it, started by hand with the same options
    if (isNew && next) return;
    await end();
    const note = path.join(process.cwd(), 'pictures', 'setup.log');
    try { run(newSetup, [...quiet, '/CLOSEAPPLICATIONS', '/SP-', '/STARTAGAIN=1', `/LOG=${note}`]); } catch (e) { console.log(`       ended with ${e.status}`); }
    await wait(20000);
    for (const f of [note, ...(await ask(`Get-ChildItem $env:TEMP -Filter 'Setup Log*' | ForEach-Object FullName`)).split('\n').map(l => l.trim()).filter(Boolean)])
        if (existsSync(f)) console.log(`       ---- ${f}\n       ${readFileSync(f, 'utf8').split('\n').filter(l => !/DLL|ground\.png|time stamp|dest file|-- File entry/i.test(l)).slice(0, 60).join('\n       ')}`);
    console.log(`       afterwards: ${JSON.stringify(await list())}`);
};
await update('for one person');
await update('for everyone', { place: 'everyone' });
await update('with the icon next to the clock', { tray: true });
await update('closed, and opened again at once', { how: 'close' });
await update('for everyone, closed, and opened again at once', { how: 'close', place: 'everyone' });

// ---- 2 ----
await clean();
run(newSetup, [...quiet, '/CURRENTUSER']);
for (const light of only && only !== 'window' ? [] : [1, 0]) {
    const set = value => ask(`New-Item -Force HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize -ErrorAction Ignore | Out-Null; foreach ($n in 'AppsUseLightTheme', 'SystemUsesLightTheme') { Set-ItemProperty HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize $n ${value} -Type DWord }; [W]::NewColours()`);
    await set(light);
    start(PLACES.person);
    const page = await connect();
    await wait(4000);
    const [id] = await running(), name = light ? 'light' : 'dark';
    await page.run(`document.documentElement.insertAdjacentHTML('beforeend', '<style>html,body{height:auto!important;overflow:auto!important}</style><div style="position:relative;z-index:9999;height:30000px;background:repeating-linear-gradient(#123 0 200px,#eee 200px 400px,#a22 400px 600px)"></div>'); 1`);
    const buttons = async (what, n = 1) => {
        let least = 255, text = '';
        for (let i = 0; i < n; i++) { const t = await ask(`[W]::Buttons(${id}, '${process.cwd()}\\pictures\\bar-${name}-${what.replace(/\W+/g, '-')}-${i}.png')`); const m = Math.min(...t.replace(/.*buttons /, '').split(' ').map(Number)); if (m < least) { least = m; text = t; } }
        check(`buttons, ${name} Windows, ${what}`, least >= 60, `${text} | ${await ask(`[W]::Tell(${id})`)}`);
    };
    const scroll = async () => { await ask(`[W]::To(${id}); 1..25 | ForEach-Object { [W]::Wheel(-1); Start-Sleep -Milliseconds 20 }`); };
    await ask(`[W]::Front(${id})`); await wait(700);
    await buttons('in front');
    await scroll(); await buttons('scrolling', 6);
    await ask(`[W]::Show(${id}, 3)`); await wait(1000); await ask(`[W]::To(${id})`);
    await buttons('maximized');
    await scroll(); await buttons('maximized scrolling', 6);
    await ask(`[W]::Picture('${process.cwd()}\\pictures\\bar-${name}-screen.png')`);
    await set(1 - light); await wait(1200);
    await buttons('after changing to the other colours');
    await set(light); await wait(1200);
    await buttons('after changing back');
    await page.run('apiPromise.then(a => a.window.toggleFullscreen ? a.window.toggleFullscreen() : a.window.setFullScreen(true)); 1'); await wait(1500);
    await page.run('apiPromise.then(a => a.window.toggleFullscreen ? a.window.toggleFullscreen() : a.window.setFullScreen(false)); 1'); await wait(1500);
    await buttons('after full screen');
    await ask(`[W]::Show(${id}, 9)`); await wait(800);
    await page.run(`apiPromise.then(a => a.settings.setValue('main', 'alwaysOnTop', true)); 1`); await wait(1500);
    await buttons('always on top');
    await page.run(`apiPromise.then(a => a.settings.setValue('main', 'alwaysOnTop', false)); 1`); await wait(1500);
    await buttons('not on top any more');
    const other = spawn('notepad', [], { stdio: 'ignore' }); await wait(2500); await ask(`[W]::Front(${other.pid})`); await wait(800);
    await buttons('in the background');
    await scroll(); await buttons('in the background, scrolling', 6);
    other.kill(); await wait(500);
    // How many pictures a second the page gets
    console.log(`     ${await page.run(`new Promise(done => { const T = []; const e = document.body.appendChild(document.createElement('i')); e.style.cssText = 'position:fixed;left:9px;top:9px;width:9px;height:9px;background:red;z-index:99999'; const f = t => { T.push(t); e.style.transform = 'translateX(' + T.length % 60 + 'px)'; T.length < 200 ? requestAnimationFrame(f) : done('pictures a second: ' + Math.round(199000 / (T.at(-1) - T[0]))); }; requestAnimationFrame(f); })`)}`);
    page.close();
    await end();
}
// Up to 1.14, a film in full screen could end up in the settings, and the next start had no title bar
if (!only || only === 'window') {
    const files = readdirSync(path.join(local, 'Proteus'), { recursive: true }).map(f => path.join(local, 'Proteus', f)).filter(f => f.endsWith('.json') && /"sections"/.test(readFileSync(f, 'utf8')) && JSON.parse(readFileSync(f, 'utf8')).sections?.main);
    for (const f of files) {
        const all = JSON.parse(readFileSync(f, 'utf8'));
        delete all.sections.main.fullRefreshRate;
        all.sections.main.fullscreen = true;
        writeFileSync(f, JSON.stringify(all));
    }
    start(PLACES.person);
    const page = await connect();
    await wait(4000);
    const [id] = await running();
    await ask(`[W]::Front(${id})`); await wait(700);
    const text = await ask(`[W]::Buttons(${id}, '${process.cwd()}\\pictures\\bar-old-settings.png')`), least = Math.min(...text.replace(/.*buttons /, '').split(' ').map(Number));
    check('buttons, settings of 1.14 that remember full screen', files.length > 0 && least >= 60, `${files.length} files, ${text} | ${await ask(`[W]::Tell(${id})`)}`);
    page?.close();
    await end();
}
server.close();
shell.stdin.end();
console.log(bad ? `${bad} BAD` : 'everything ok');
process.exit(bad ? 1 : 0);
