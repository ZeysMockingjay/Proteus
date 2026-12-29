#!/usr/bin/env node
// Compares Jellyfin Desktop and Proteus: how long they take to start, and what they use while
// the home page is open and nobody touches it, or while a film plays. See README.md.
//   node proteus/benchmark/run.mjs <folder with the profiles> [rounds] [home|open|start|reopen|back|library|posters|scroll|films|player|watch] > proteus/benchmark/results.jsonl
// The films are the ones that clips.sh of proteus-libmpv makes, in the folder "films" next to the profiles.
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const [profiles, rounds = 3, part] = process.argv.slice(2);
const APPS = { jellyfin: 'org.jellyfin.JellyfinDesktop', proteus: process.env.PROTEUS || 'io.github.zeysmockingjay.Proteus' };
const PORT = 9555;
const TICK = 100;   // clock ticks a second
const wait = ms => new Promise(r => setTimeout(r, ms));

// Everything that runs in the sandboxes of an app. The pages have a sandbox of their own, which
// is not started by the app itself but by a service.
const sandboxed = name => fs.readdirSync('/proc').filter(x => /^\d+$/.test(x)).map(Number).filter(pid => {
    const [id, , branch] = APPS[name].split('/');
    try {
        const info = fs.readFileSync(`/proc/${pid}/root/.flatpak-info`, 'utf8');
        return info.includes(`name=${id}\n`) && (!branch || info.includes(`branch=${branch}\n`));
    } catch { return false; }
});
// Whatever was open before does not count
const before = new Set(Object.keys(APPS).flatMap(sandboxed));
// A program and everything it started
const family = (root, name) => {
    const parents = new Map();
    for (const pid of fs.readdirSync('/proc').filter(x => /^\d+$/.test(x))) {
        try {
            const s = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
            parents.set(+pid, +s.slice(s.lastIndexOf(')') + 2).split(' ')[1]);
        } catch {}
    }
    const all = new Set([root]);
    for (let size = 0; size !== all.size;) {
        size = all.size;
        for (const [pid, parent] of parents) if (all.has(parent)) all.add(pid);
    }
    return [...new Set([...all, ...sandboxed(name)])].filter(pid => !before.has(pid));
};
const cpu = pids => pids.reduce((sum, pid) => {
    try {
        const s = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
        const f = s.slice(s.lastIndexOf(')') + 2).split(' ');
        return sum + (+f[11] + +f[12]) / TICK;
    } catch { return sum; }
}, 0);
// The parts of program files that are in memory count once, and in full, even if another app uses
// the same files at the moment. Everything else is divided between the ones that share it. Memory
// of the graphics driver looks like a deleted file, but is already part of what is shared.
const memory = pids => {
    let sum = 0;
    const files = new Map();
    for (const pid of pids) try {
        const all = fs.readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8');
        for (const [, size] of all.matchAll(/^Pss_(?:Anon|Shmem):\s+(\d+)/gm)) sum += +size;
        const own = new Map();
        for (const part of fs.readFileSync(`/proc/${pid}/smaps`, 'utf8').split(/^(?=[0-9a-f]+-[0-9a-f]+ )/m)) {
            const [, place, inode] = /^\S+ \S+ (\S+ \S+) (\d+) +\/(?!memfd|dev|SYSV|[^/\n]+ \(deleted\)$)/m.exec(part) || [];
            if (!inode || inode === '0') continue;
            const size = +/^Rss:\s+(\d+)/m.exec(part)[1] - +/^Anonymous:\s+(\d+)/m.exec(part)[1];
            own.set(`${inode} ${place}`, (own.get(`${inode} ${place}`) || 0) + size);
        }
        for (const [file, size] of own) files.set(file, Math.max(size, files.get(file) || 0));
    } catch {}
    for (const size of files.values()) sum += size;
    return sum / 1024;
};

const evaluate = async expression => {
    try {
        const page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(t => t.type === 'page');
        const socket = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((ok, no) => { socket.onopen = ok; socket.onerror = no; });
        const answer = await new Promise(ok => {
            socket.onmessage = m => ok(JSON.parse(m.data));
            setTimeout(ok, 1000);
            socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression } }));
        });
        socket.close();
        return answer?.result?.result?.value;
    } catch { return undefined; }
};

// How many posters of the home page somebody can see in the window, with their pictures. In Proteus,
// they may belong to the copy of the page that it shows until the real one is there.
const SEEN = `(() => {
    const inside = e => { const r = e.getBoundingClientRect(); return r.width > 40 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
    const copy = document.querySelector('.proteusHome:not(.leaves)');
    if (!location.hash.startsWith('#/home')) return 0;
    const posters = copy ? [...copy.querySelectorAll('[data-picture]')] : [...document.querySelectorAll('.page:not(.hide) .card')].map(e => e.querySelector('img') || e.querySelector('.cardImageContainer'));
    return posters.filter(e => e && inside(e) && (e.localName === 'img' ? e.complete && e.naturalWidth > 0 : getComputedStyle(e).backgroundImage.includes('url('))).length;
})()`;

const open = (name, profile, ...more) => spawn('flatpak', ['run', '--nosocket=x11', '--nosocket=fallback-x11', `--filesystem=${profiles}`, APPS[name],
    '--config-dir', `${profiles}/${profile}`, `--remote-debugging-port=${PORT}`, '--windowed', ...more], { stdio: 'ignore' });
// A smaller window is less work, so both apps need the same size. A copied profile remembers its own.
const sizes = {};
const sameSize = async app => {
    const [, name, empty] = /(jellyfin|proteus)(-empty)?$/.exec(app.spawnargs[app.spawnargs.indexOf('--config-dir') + 1]);
    const size = JSON.parse(await evaluate('JSON.stringify([innerWidth, innerHeight])') || 'null');
    if (!size) return;
    const all = sizes[empty || 'server'] ||= {};
    all[name] ||= size;
    for (const other of Object.values(all)) {
        if (size.every((length, i) => Math.abs(length - other[i]) <= 40)) continue;
        await evaluate('window.api.system.exit()');
        throw new Error(`The windows have different sizes: ${JSON.stringify(all)}, now ${size} in ${name}. Maximize both, close them, and start again.`);
    }
    if (process.env.SIZES) console.error(name + (empty || ''), size.join(' x '));
};
const close = async app => {
    await sameSize(app);
    const gone = new Promise(r => app.on('exit', r));
    await evaluate('window.api.system.exit()');
    await Promise.race([gone, wait(5000)]);
    await wait(800);
};

// Until the login form can be used. The profile is empty, so no server has a part in it.
// The app writes this moment into its log, so asking for it doesn't change the result. Proteus does
// that only when it is asked to log everything, which costs it a little time.
const login = async (name, round) => {
    const start = Date.now();
    const app = open(name, `${name}-empty`, ...(name === 'proteus' ? ['--log-level=debug'] : []));
    let ready;
    while (!ready) {
        if (Date.now() - start > 20000) {
            app.kill();
            throw new Error(`${name} did not show its login form`);
        }
        await wait(300);
        for (const log of fs.globSync(`${profiles}/${name}-empty/profiles/*/logs/jellyfin-desktop.log`)) {
            const line = /^(\S+) (\S+) .*Auto-connect: savedServer/m.exec(fs.readFileSync(log, 'utf8'));
            const time = line && new Date(`${line[1]}T${line[2]}`).getTime();
            if (time > start) ready = time;
        }
    }
    if (round) console.log(JSON.stringify({ app: name, round, start_ms: ready - start }));
    await wait(1200);
    await close(app);
};

// Until the page of the server is drawn for the first time, signed in. The browser notes this
// moment itself, so asking for it later doesn't change the result.
const opening = async (name, round) => {
    const start = Date.now();
    const app = open(name, name);
    let drawn;
    while (!drawn) {
        if (Date.now() - start > 30000) {
            app.kill();
            throw new Error(`${name} did not show the page of the server`);
        }
        await wait(400);
        drawn = await evaluate(`location.protocol.startsWith('http') && performance.getEntriesByName('first-contentful-paint').map(x => performance.timeOrigin + x.startTime)[0] || 0`);
    }
    if (round) console.log(JSON.stringify({ app: name, round, open_ms: Math.round(drawn - start) }));
    await wait(1500);
    await close(app);
};

// Films from a local file, without a server. Muted, and with an empty profile.
const FILMS = { 'film-h264.mkv': 'h264', 'film-hevc10.mkv': 'hevc10' };
const films = async (name, round) => {
    const app = open(name, `${name}-empty`);
    for (let i = 0; i < 400 && !await evaluate('document.getElementById("address")?.style.visibility === "visible"'); i++) await wait(50);
    // Like the page of the player: only a film to see
    await evaluate('document.documentElement.style.background = document.body.style.background = "transparent"; document.body.style.visibility = "hidden"; window.api.player.setMuted(true)');
    // The light on the start page of Proteus comes to rest a few seconds after the start. When a
    // film is chosen on a server, there is no such page.
    await wait(6000);
    const pids = family(app.pid, name);
    for (const [file, film] of Object.entries(FILMS)) {
        await evaluate(`window.playing = false; window.api.player.playing.connect(() => { window.playing = true; }); window.api.player.load("file://${profiles}/films/${file}",
            { startMilliseconds: 0, autoplay: true }, { type: "video", headers: { "User-Agent": "x" }, metadata: { Name: "Test", MediaType: "Video" }, media: {} }, 1, -1, () => {})`);
        for (let i = 0; i < 100 && !await evaluate('window.playing'); i++) await wait(50);
        await wait(2000);
        const before = cpu(pids), at = performance.now();
        await wait(7000);
        const used = (cpu(pids) - before) / ((performance.now() - at) / 1000) * 100;
        if (round) console.log(JSON.stringify({ app: name, round, film, film_cpu_percent: +used.toFixed(1), film_memory_mb: Math.round(memory(family(app.pid, name))) }));
        await evaluate('window.api.player.stop()');
        await wait(700);
    }
    await close(app);
};

// "Keep Proteus Ready": the window is closed, and Proteus is started again. Somebody has to close
// the window, because programs can't do that to each other here.
const reopen = async () => {
    const files = fs.globSync(`${profiles}/proteus/profiles/*/jellyfin-desktop.conf`);
    const set = on => files.forEach(file => {
        const settings = JSON.parse(fs.readFileSync(file, 'utf8'));
        settings.sections.main.keepReady = on;
        fs.writeFileSync(file, JSON.stringify(settings));
    });
    set(true);
    const app = open('proteus', 'proteus');
    for (let i = 0; i < 600 && !await evaluate('!!document.querySelector(".homePage .cardBox, #indexPage .cardBox")'); i++) await wait(50);
    await wait(4000);
    // The second time, the first picture has been handed over to the screen
    await evaluate(`addEventListener('visibilitychange', () => requestAnimationFrame(() => requestAnimationFrame(() => { window.drawnAt = Date.now(); })))`);
    for (let round = 0; round <= 2 * rounds; round++) {
        await evaluate('window.drawnAt = 0');
        console.error('Please close the window of Proteus');
        while (await evaluate('document.visibilityState') !== 'hidden') await wait(100);
        await wait(8000);
        const start = Date.now();
        // What a desktop does after a click on the icon
        const [id] = APPS.proteus.split('/');
        spawn('gdbus', ['call', '--session', '--dest', id, '--object-path', `/${id.replaceAll('.', '/')}`, '--method', 'org.freedesktop.Application.Activate', '{}'], { stdio: 'ignore' });
        let drawn;
        for (let i = 0; i < 50 && !drawn; i++) drawn = await evaluate('window.drawnAt') || await wait(100);     // the page notes the time
        if (round) console.log(JSON.stringify({ app: 'proteus', round, reopen_ms: drawn - start }));
        await wait(1500);
    }
    await close(app);
    set(false);
};

// A finger scrolls quickly, and the page notes for every poster that comes into the window: how long
// is its place empty? Placeholders of rows that are not there yet count as well.
const WATCH = `(() => {
    const POSTER = '.card, [data-proteus-soon], [class*="skeleton-card"], [class*="skeletonCard"]';
    const notes = new Map();
    // An address is not a picture yet. The browser has each one only once, so this loads nothing twice.
    const looksAt = new Map();
    const look = card => {
        const picture = card.querySelector('img');
        if (picture?.complete && picture.naturalWidth) return fills(card);
        const style = card.querySelector('.cardImageContainer')?.style;
        const [, address] = /url\\("([^"]+)"\\)/.exec(style ? style.backgroundImage + style.maskImage : '') || [];
        if (!address || looksAt.get(card)?.src === address) return;
        const same = new Image();
        looksAt.set(card, same);
        same.src = address;
        if (same.complete) fills(card);
        else same.onload = () => fills(card);
    };
    const leaves = (note, time) => {
        note.shown += time - note.since;
        note.empty += Math.max(0, Math.min(time, note.filled || time) - note.since);
        note.since = 0;
    };
    const sight = new IntersectionObserver(entries => {
        for (const { target, isIntersecting, time } of entries) {
            const note = notes.get(target);
            if (!isIntersecting) { if (note.since) leaves(note, time); continue; }
            note.since ||= time;
            if (!note.filled) look(target);
        }
    });
    const add = root => {
        if (root.nodeType !== 1) return;
        for (const card of [...root.matches(POSTER) ? [root] : [], ...root.querySelectorAll(POSTER)]) {
            if (notes.has(card)) continue;
            notes.set(card, { since: 0, shown: 0, empty: 0, filled: 0 });
            sight.observe(card);
        }
    };
    const fills = element => {
        const note = notes.get(element.closest('.card'));
        if (note) note.filled ||= performance.now();
    };
    document.addEventListener('load', e => { if (e.target.localName === 'img' && e.target.closest('.card')) fills(e.target); }, true);
    new MutationObserver(records => {
        for (const { type, target, addedNodes } of records) {
            if (type === 'childList') addedNodes.forEach(add);
            else if (target.classList.contains('cardImageContainer') && target.closest('.card')) look(target.closest('.card'));
        }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
    add(document.body);
    window.begin = () => { window.result = null; for (const n of notes.values()) { n.shown = n.empty = 0; if (n.since) n.since = performance.now(); } };
    window.end = () => {
        if (window.result) return window.result;
        const seen = [...notes.values()], sum = part => seen.reduce((all, note) => all + note[part], 0);
        for (const note of seen) if (note.since) leaves(note, performance.now());
        const count = seen.filter(note => note.shown).length;
        return window.result = JSON.stringify([100 * sum('empty') / sum('shown'), sum('empty') / count, count]);
    };
})()`;
const posters = async (name, round) => {
    const app = open(name, name);
    for (let i = 0; i < 600 && !await evaluate('!!document.querySelector(".homePage .cardBox, #indexPage .cardBox")'); i++) await wait(50);
    await wait(4000);
    await evaluate(WATCH);
    const run = async () => {
        const finger = spawn('python3', [new URL('finger.py', import.meta.url).pathname, '250', '2.5'], { stdio: ['ignore', 'pipe', 'inherit'] });
        await new Promise(r => finger.stdout.once('data', r));
        await evaluate('begin()');
        await wait(2500);
        // A busy page may take longer to answer than evaluate() waits
        let answer;
        for (let i = 0; i < 100 && !(answer = await evaluate('end()')); i++) await wait(100);
        const result = JSON.parse(answer);
        await wait(1000);
        return result;
    };
    const home = await run();
    await evaluate(`(async () => {
        const films = (await ApiClient.getUserViews()).Items.find(x => x.CollectionType === 'movies');
        location.hash = '#/movies?topParentId=' + films.Id + '&collectionType=movies';
    })()`);
    await wait(4000);
    const library = await run();
    console.log(JSON.stringify({ app: name, round, home_empty_percent: +home[0].toFixed(1), home_poster_wait_ms: Math.round(home[1]),
        library_empty_percent: +library[0].toFixed(1), library_poster_wait_ms: Math.round(library[1]) }));
    await close(app);
};

// Goes back to the home page: until the first posters are there, and until all of them are
const back = async (name, round) => {
    const app = open(name, name);
    for (let i = 0; i < 600 && !await evaluate('!!document.querySelector(".homePage .cardBox, #indexPage .cardBox")'); i++) await wait(50);
    await wait(5000);
    const first = [], complete = [], posters = [], seen = [];
    for (let i = 0; i < 5; i++) {
        await evaluate(`window.result = null; (async () => {
            location.hash = '/search';
            await new Promise(r => setTimeout(r, 1300));
            const start = performance.now();
            location.hash = '/home';
            let first = 0, last = 0, cards = 0, seen = 0;
            for (let now = start; now - start < 4000;) {
                await new Promise(requestAnimationFrame);
                now = performance.now();
                if (!seen && ${SEEN} >= 5) seen = now - start;
                const count = document.querySelectorAll('.page:not(.hide) .card').length;
                if (!location.hash.startsWith('#/home') || count === cards) continue;
                first ||= now - start;
                last = now - start;
                cards = count;
            }
            window.result = JSON.stringify([first, last, cards, seen]);
        })()`);
        await wait(5400);
        let result;
        for (let k = 0; k < 40 && !result; k++) result = await evaluate('window.result') || await wait(100);
        if (i) for (const [k, list] of [first, complete, posters, seen].entries()) list.push(JSON.parse(result)[k]);
    }
    const middle = list => list.sort((a, b) => a - b)[list.length >> 1];
    console.log(JSON.stringify({ app: name, round, back_seen_ms: Math.round(middle(seen)), back_first_ms: Math.round(middle(first)), back_complete_ms: Math.round(middle(complete)), back_posters: middle(posters) }));
    await close(app);
};

// Opens the library of films from the home page: how long until its first posters have their
// place, and until every poster in the window has its picture
const library = async (name, round) => {
    const app = open(name, name);
    for (let i = 0; i < 600 && !await evaluate('!!document.querySelector(".homePage .cardBox, #indexPage .cardBox")'); i++) await wait(50);
    await wait(4000);
    const places = [], pictures = [];
    let first;
    for (let i = 0; i < 4; i++) {
        await evaluate(`window.result = null; (async () => {
            const films = (await ApiClient.getUserViews()).Items.find(x => x.CollectionType === 'movies');
            const link = [...document.querySelectorAll('a[href*="topParentId=' + films.Id + '"]')].find(e => e.getClientRects().length);
            link.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
            await new Promise(r => setTimeout(r, 300));     // from pointing at it to the click
            const start = performance.now();
            link.click();
            const has = card => {
                const picture = card.querySelector('img');
                if (picture) return picture.complete && picture.naturalWidth > 0;
                const box = card.querySelector('.cardImageContainer');
                return !!box && getComputedStyle(box).backgroundImage.includes('url(');
            };
            let first;
            for (let now = start; now - start < 9000;) {
                await new Promise(requestAnimationFrame);
                now = performance.now();
                const seen = [...document.querySelectorAll('.card')].filter(e => !e.closest('.homePage, .homeSectionsContainer') && e.getClientRects().length)
                    .filter(e => { const b = e.getBoundingClientRect(); return b.top < innerHeight && b.bottom > 0; });
                if (seen.length < 5) continue;
                first ??= now - start;
                if (seen.every(has)) { window.result = JSON.stringify([first, now - start]); return; }
            }
            window.result = JSON.stringify([first ?? 9000, 9000]);
        })()`);
        let result;
        for (let k = 0; k < 110 && !result; k++) result = await evaluate('window.result') || await wait(100);
        // The first time, the page is not in the memory of the browser yet
        if (i) for (const [k, list] of [places, pictures].entries()) list.push(JSON.parse(result)[k]);
        else first = JSON.parse(result).map(Math.round);
        await wait(1500);
        await evaluate(`location.hash = '#/home'`);
        await wait(2500);
    }
    const middle = list => Math.round(list.sort((a, b) => a - b)[list.length >> 1]);
    console.log(JSON.stringify({ app: name, round, library_first_ms: first[1], library_ms: middle(places), library_pictures_ms: middle(pictures) }));
    await close(app);
};

// Goes back to the home page and scrolls while it is built again: the longest time without a new picture
const scroll = async (name, round) => {
    const app = open(name, name);
    for (let i = 0; i < 600 && !await evaluate('!!document.querySelector(".homePage .cardBox, #indexPage .cardBox")'); i++) await wait(50);
    await wait(4000);
    const longest = [], drawn = [];
    for (let i = 0; i < 4; i++) {
        await evaluate(`window.result = null; (async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms));
            location.hash = '/search';
            await wait(900);
            location.hash = '/home';
            const start = performance.now(), gaps = [];
            for (let last = start; last - start < 6000;) {
                await new Promise(requestAnimationFrame);
                const now = performance.now();
                if (now - start > 1500) {
                    gaps.push(now - last);
                    document.scrollingElement.scrollTop = 300 + 500 * Math.sin((now - start) / 600);
                }
                last = now;
            }
            window.result = JSON.stringify([Math.max(...gaps), gaps.length / 4.5]);
        })()`);
        await wait(7100);
        let result;
        for (let k = 0; k < 40 && !result; k++) result = await evaluate('window.result') || await wait(100);
        // The first time, the page is not in the memory of the browser yet
        if (i) for (const [k, list] of [longest, drawn].entries()) list.push(JSON.parse(result)[k]);
    }
    const middle = list => list.sort((a, b) => a - b)[list.length >> 1];
    console.log(JSON.stringify({ app: name, round, scroll_longest_pause_ms: Math.round(middle(longest)), scroll_pictures_per_second: +middle(drawn).toFixed(1) }));
    await close(app);
};

// A connection to the page, in which the server never hears of a film: every message about playing
// is answered here.
const quietly = async () => {
    const page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(t => t.type === 'page');
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise(r => { socket.onopen = r; });
    const waiting = new Map();
    let id = 0;
    const send = (method, params = {}) => new Promise(r => { waiting.set(++id, r); socket.send(JSON.stringify({ id, method, params })); });
    socket.onmessage = m => {
        const { id: answered, result, method, params } = JSON.parse(m.data);
        waiting.get(answered)?.(result);
        waiting.delete(answered);
        const allow = ['Origin', 'Headers', 'Methods'].map(x => ({ name: `Access-Control-Allow-${x}`, value: '*' }));
        if (method === 'Fetch.requestPaused') send('Fetch.fulfillRequest', { requestId: params.requestId, responseCode: 204, responseHeaders: allow });
    };
    const js = async expression => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }))?.result?.value;
    await send('Fetch.enable', { patterns: ['*/Sessions/Playing*', '*/PlayingItems/*', '*/PlayedItems/*', '*/UserPlayedItems/*', '*/UserData*'].map(urlPattern => ({ urlPattern })) });
    // The same inside the page, so that it holds even if this program is stopped
    await js(`(() => {
        const about = u => /\\/Sessions\\/Playing|\\/PlayingItems\\/|\\/(User)?PlayedItems\\/|\\/UserData/i.test(String(u?.url ?? u));
        const { fetch, navigator } = window, { open } = XMLHttpRequest.prototype, beacon = navigator.sendBeacon;
        window.fetch = function (u, ...more) { return about(u) ? Promise.resolve(new Response(null, { status: 204 })) : fetch.call(this, u, ...more); };
        XMLHttpRequest.prototype.open = function (method, u, ...more) { return open.call(this, method, about(u) ? 'data:,' : u, ...more); };
        navigator.sendBeacon = function (u, ...more) { return about(u) || beacon.call(this, u, ...more); };
    })()`);
    return { send, js, socket };
};

// Opens films of the server like a person: the pointer goes to a poster on the home page, rests
// for a moment, clicks, and presses Play two seconds later. The server never hears of it.
const watch = async (name, round) => {
    const app = open(name, name);
    for (let i = 0; i < 600 && !await evaluate('!!document.querySelector(".homePage .cardBox, #indexPage .cardBox")'); i++) await wait(50);
    await wait(5000);
    const { send, js, socket } = await quietly();
    await js(`window.shown = selector => [...document.querySelectorAll(selector)].find(e => e.getClientRects().length && +getComputedStyle(e).opacity > 0.5);
        window.moment = null;
        window.until = test => new Promise(r => { const end = performance.now() + 20000; const look = () => test() || performance.now() > end ? r(performance.timeOrigin + performance.now()) : requestAnimationFrame(look); look(); });
        api.player.setMuted(true); api.player.playing.connect(() => { moment ??= performance.timeOrigin + performance.now(); }); 1`);
    const PLAY = "shown('.itemDetailPage:not(.hide) .btnPlay, .itemDetailPage:not(.hide) .btnReplay')";
    const details = [], controls = [], film = [];
    const point = async (selector, type, x = 0) => {
        const place = await js(`(() => { const e = ${selector}; if (!e) return null; ${type === 'click' ? '' : "e.scrollIntoView({ block: 'center', behavior: 'instant' });"} const b = e.getBoundingClientRect(); return JSON.stringify([b.x + b.width / 2, b.y + b.height / 3]); })()`);
        if (!place) throw new Error(`film ${details.length + 1}: ${selector === PLAY ? 'no button to play it' : 'no poster'}, on ${await js("location.hash.split('?')[0] + ', ' + document.querySelectorAll('.page:not(.hide) .card').length + ' posters'")}`);
        const at = JSON.parse(place);
        const event = more => send('Input.dispatchMouseEvent', { x: at[0] + x, y: at[1], button: 'none', ...more });
        await event({ type: 'mouseMoved' });
        if (type !== 'click') return 0;
        const start = Date.now();
        event({ type: 'mousePressed', button: 'left', clickCount: 1 });
        event({ type: 'mouseReleased', button: 'left', clickCount: 1 });
        return start;
    };
    for (let i = 0; i < 5; i++) {
        const poster = `[...document.querySelectorAll('.page:not(.hide) .overflowPortraitCard[data-type="Movie"] .cardScalable')].filter(e => e.getClientRects().length)[${(round - 1) * 5 + i}]`;
        await js(`until(() => location.hash.includes('/home') && ${poster})`);
        await wait(1500);
        await point(poster, 'move');
        await wait(500);
        await point(poster, 'move', 1);
        await wait(300);
        const opened = await point(poster, 'click', 2);
        details.push(await js(`until(() => location.hash.includes('/details') && ${PLAY} && shown('.itemDetailPage:not(.hide) .itemName'))`) - opened);
        await wait(2000);
        await js('moment = null');
        const pressed = await point(PLAY, 'click');
        controls.push(await js("until(() => location.hash.includes('/video') && shown('.videoOsdBottom'))") - pressed);
        await js('until(() => moment)');
        film.push(await js('moment') - pressed);
        await wait(1500);
        for (const page of ['/video', '/details']) {
            if (await js(`location.hash.includes('${page}')`)) await js('history.back()');
            await wait(1500);
        }
    }
    const middle = list => Math.round(list.sort((a, b) => a - b)[list.length >> 1]);
    console.log(JSON.stringify({ app: name, round, film_page_ms: middle(details), film_controls_ms: middle(controls), film_first_picture_ms: middle(film) }));
    socket.close();
    await close(app);
};

// The page of the player while a film runs and nobody touches anything, so its controls are hidden.
// Both apps show the page of the same film of the server, but play film-long.mkv.
const player = async (name, round) => {
    const app = open(name, name);
    for (let i = 0; i < 600 && !await evaluate('!!document.querySelector(".homePage .cardBox, #indexPage .cardBox")'); i++) await wait(50);
    await wait(5000);
    const { js, socket } = await quietly();
    const opened = await js(`(async () => {
        const wait = ms => new Promise(r => setTimeout(r, ms));
        const there = async look => { for (let i = 0; i < 400 && !look(); i++) await wait(50); return look(); };
        const card = await there(() => [...document.querySelectorAll('.page:not(.hide) .overflowPortraitCard[data-type="Movie"]')].find(e => e.getClientRects().length));
        const item = await ApiClient.getItem(ApiClient.getCurrentUserId(), card.dataset.id);
        const info = JSON.stringify({ PlaySessionId: 'test', MediaSources: [{ ...item.MediaSources[0], SupportsDirectPlay: true, SupportsDirectStream: true, SupportsTranscoding: false, RequiredHttpHeaders: {} }] });
        const { fetch } = window, { open } = XMLHttpRequest.prototype, { player } = window.api, { load } = player;
        const about = u => /[/]PlaybackInfo/i.test(String(u?.url ?? u)), unneeded = u => /[/]BitrateTest|[/]ActiveEncodings/i.test(String(u?.url ?? u));
        window.fetch = function (u, ...more) { return about(u) ? Promise.resolve(new Response(info, { headers: { 'Content-Type': 'application/json' } })) : unneeded(u) ? Promise.resolve(new Response(null, { status: 204 })) : fetch.call(this, u, ...more); };
        XMLHttpRequest.prototype.open = function (method, u, ...more) { return about(u) ? open.call(this, 'GET', 'data:application/json,' + encodeURIComponent(info), ...more) : open.call(this, method, unneeded(u) ? 'data:,' : u, ...more); };
        if (player.prepare) player.prepare = () => {};
        player.load = function (u, ...more) { return load.call(this, 'file://${profiles}/films/film-long.mkv', ...more); };
        player.setMuted(true);
        window.playing = false;
        player.playing.connect(() => { window.playing = true; });
        location.hash = '#/details?id=' + item.Id + '&serverId=' + ApiClient.serverId();
        const play = await there(() => [...document.querySelectorAll('.itemDetailPage:not(.hide) .btnPlay, .itemDetailPage:not(.hide) .btnReplay')].find(e => e.getClientRects().length));
        await wait(2000);
        play.click();
        return !!await there(() => window.playing && location.hash.includes('/video'));
    })()`);
    // Mouse and keyboard rest, so the controls go away
    await wait(9000);
    const hidden = await js("!!document.querySelector('.videoOsdBottom-maincontrols')?.matches('.hide, .videoOsdBottom-hidden')");
    if (!opened || !hidden) throw new Error(`${name}: ${opened ? 'the controls are still there' : 'no film'}`);
    const pids = family(app.pid, name), before = cpu(pids), at = performance.now();
    await wait(12000);
    const used = (cpu(pids) - before) / ((performance.now() - at) / 1000) * 100;
    if (round) console.log(JSON.stringify({ app: name, round, player_cpu_percent: +used.toFixed(1), player_memory_mb: Math.round(memory(family(app.pid, name))) }));
    await js("history.back(); 1");
    await wait(1500);
    socket.close();
    await close(app);
};

const run = async (name, round, record = true) => {
    const start = performance.now();
    const app = open(name, name);
    let home, seen;
    // Proteus has a greeting in front of the page, and tells the page when that is gone
    const started = name === 'proteus' ? "performance.getEntriesByName('proteusStart').length > 0" : 'true';
    while ((!home || !seen) && performance.now() - start < 40000) {
        await wait(30);
        const [there, count] = JSON.parse(await evaluate(`JSON.stringify([!!document.querySelector('.homePage .cardBox, #indexPage .cardBox'), ${started} ? ${SEEN} : 0])`) || '[]');
        if (there) home ||= performance.now() - start;
        if (count >= 5) seen ||= performance.now() - start;
    }
    if (home) {
        await wait(record ? 14000 : 3000);
        const pids = family(app.pid, name);
        const used = record && Math.round(memory(pids));
        const load = async ms => {
            const before = cpu(pids), at = performance.now();
            await wait(ms);
            return +((cpu(pids) - before) / ((performance.now() - at) / 1000) * 100).toFixed(1);
        };
        if (record) {
            // Long enough for the background picture to change a few times
            const idle = await load(10500);
            // The snow of KefinTweaks only falls on the page that calls itself "home"
            await evaluate('document.documentElement.setAttribute("data-active-page", "")');
            await wait(700);
            const noSnow = await load(10500);
            console.log(JSON.stringify({ app: name, round, home_seen_ms: Math.round(seen), home_ms: Math.round(home), idle_cpu_percent: idle, idle_without_snow_cpu_percent: noSnow, memory_mb: used }));
        }
    } else console.error(name, 'did not show its home page');
    await close(app);
};

if (await fetch(`http://127.0.0.1:${PORT}/json`).catch(() => null)) throw new Error(`Port ${PORT} is in use. Is another measurement running?`);

const order = round => round % 2 ? ['jellyfin', 'proteus'] : ['proteus', 'jellyfin'];
if (!part || part === 'home') {
    for (const name in APPS) await run(name, 0, false);     // fills the caches
    for (let round = 1; round <= +rounds; round++) for (const name of order(round)) await run(name, round);
}
if (!part || part === 'start') {
    for (let round = 0; round <= 2 * rounds; round++) for (const name of order(round)) await login(name, round);
}
if (!part || part === 'open') {
    for (let round = 0; round <= 2 * rounds; round++) for (const name of order(round)) await opening(name, round);
}
if (part === 'reopen') await reopen();      // Only when asked for, because it needs somebody
if (!part || part === 'back') {
    for (let round = 1; round <= +rounds; round++) for (const name of order(round)) await back(name, round);
}
if (!part || part === 'library') {
    for (let round = 1; round <= +rounds; round++) for (const name of order(round)) await library(name, round);
}
if (!part || part === 'posters') {
    for (let round = 1; round <= +rounds; round++) for (const name of order(round)) await posters(name, round);
}
if (!part || part === 'scroll') {
    for (let round = 1; round <= +rounds; round++) for (const name of order(round)) await scroll(name, round);
}
if (!part || part === 'films') {
    for (let round = 1; round <= +rounds; round++) for (const name of order(round)) await films(name, round);
}
if (!part || part === 'player') {
    for (let round = 1; round <= +rounds; round++) for (const name of order(round)) await player(name, round);
}
if (!part || part === 'watch') {
    for (let round = 1; round <= +rounds; round++) for (const name of order(round)) {
        try { await watch(name, round); } catch (error) {
            console.error(name, round, error.message);
            await evaluate('window.api.system.exit()');
            await wait(4000);
        }
    }
}
