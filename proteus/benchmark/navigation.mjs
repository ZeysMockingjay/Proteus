#!/usr/bin/env node
// How a running Proteus behaves while somebody goes from page to page:
//   node proteus/benchmark/navigation.mjs <port> <scenario> [rounds] [extra latency in ms] [ms between pointer and click]
//   click   home -> library, with a short and a long rest of the pointer before the click
//   fresh   the same after a start, for a library that was not opened for a day
//   rapid   five libraries, 0.3 s apart: what is asked for twice, given up, and shown in the end
//   return  library, scrolled -> film -> back: when is it as it was, and is the place the same
//   home    library -> home with a click
//   search  types a word quickly: questions to the server, time until the results are there
//   large   a library with that many films in one page (instead of rounds), made from the first films
//   memory  goes through all libraries that often: memory of the page, elements, listeners
// Start Proteus with --remote-debugging-port=<port> and a copy of your profile, see README.md. Nothing is
// played, and the server never hears of a film. Prints times without the address of the server or ids.
const [,, port, what, rounds = 5, latency = 0, rest = 150] = process.argv;
const wait = ms => new Promise(r => setTimeout(r, ms));
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => { socket.onopen = r; });
const waiting = new Map(), log = [];
let id = 0;
const send = (method, params = {}) => new Promise(r => { waiting.set(++id, r); socket.send(JSON.stringify({ id, method, params })); });
const byId = new Map();
socket.onmessage = m => {
    const { id: i, result, method, params } = JSON.parse(m.data);
    if (i) { waiting.get(i)?.(result); waiting.delete(i); return; }
    if (method === 'Network.requestWillBeSent') {
        const { request: { url, method: way, postData }, type, requestId, timestamp } = params;
        if (!/^http/.test(url)) return;
        const one = { url, way, type, at: timestamp, body: postData, state: 'open' };
        byId.set(requestId, one); log.push(one);
    } else if (method === 'Network.loadingFinished') { const o = byId.get(params.requestId); if (o) { o.state = 'done'; o.size = params.encodedDataLength; o.took = (params.timestamp - o.at) * 1000; } }
    else if (method === 'Network.loadingFailed') { const o = byId.get(params.requestId); if (o) o.state = params.canceled ? 'cancelled' : 'failed'; }
};
const js = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true, userGesture: true }); if (r?.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split('\n')[0] || 'js'); return r?.result?.value; };
await send('Network.enable');
if (+latency) await send('Network.emulateNetworkConditions', { offline: false, latency: +latency, downloadThroughput: -1, uploadThroughput: -1 });
const mouse = (type, x, y, more = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'none', ...more });
// The page notes the time of the click itself. That has to be ready before the click.
const ready = () => js(`window.T0 = 0; window.addEventListener('pointerdown', () => { window.T0 = performance.now(); }, { capture: true, once: true }); 1`);
const click = async (x, y) => { mouse('mousePressed', x, y, { button: 'left', clickCount: 1 }); await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 }); };
const middle = l => [...l].sort((a, b) => a - b)[l.length >> 1];
const p = (l, q) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))];
const sum = l => ({ p50: Math.round(middle(l)), p95: Math.round(p(l, .95)), all: l.map(Math.round) });
// Messages about playing are answered here
const GUARD = `(() => {
    if (window.GUARD) return 'already on';
    const G = window.GUARD = { stopped: [], source: null };
    const mute = /[/]Sessions[/]Playing|[/]PlayingItems[/]|[/](User)?PlayedItems[/]|[/]UserData|[/]UserFavoriteItems|[/]FavoriteItems|[/]ActiveEncodings|[/]Videos[/][^/]+[/]stream|[/]Playback[/]BitrateTest|[/]Rating/i;
    const note = u => { G.stopped.push(String(u).split('?')[0].replace(/^https?:[/][/][^/]+/, '').replace(/[0-9a-f]{32}/g, 'ID')); };
    const info = () => JSON.stringify({ PlaySessionId: 'test', MediaSources: G.source ? [G.source] : [] });
    const { fetch } = window, { open } = XMLHttpRequest.prototype, beacon = navigator.sendBeacon;
    window.fetch = function (u, ...more) {
        const url = String(u?.url ?? u);
        if (/[/]PlaybackInfo/i.test(url)) { note(url); return Promise.resolve(new Response(info(), { status: 200, headers: { 'Content-Type': 'application/json' } })); }
        if (mute.test(url)) { note(url); return Promise.resolve(new Response(null, { status: 204 })); }
        return fetch.call(this, u, ...more);
    };
    XMLHttpRequest.prototype.open = function (method, u, ...more) {
        const url = String(u);
        if (/[/]PlaybackInfo/i.test(url)) { note(url); return open.call(this, 'GET', 'data:application/json,' + encodeURIComponent(info()), ...more); }
        if (mute.test(url)) { note(url); return open.call(this, 'GET', 'data:,', ...more); }
        return open.call(this, method, u, ...more);
    };
    navigator.sendBeacon = function (u, ...more) { if (mute.test(String(u))) { note(u); return true; } return beacon.call(this, u, ...more); };
    const player = window.api.player;
    player.prepare = () => note('prepare');
    player.load = (url, ...more) => { note('load'); more.at(-1)?.(); };
    return 'guard on';
})()`;
await js(GUARD);
const HELPERS = `window.S = {
  has(card) { const i = card.querySelector('img'); if (i) return i.complete && i.naturalWidth > 0; const b = card.querySelector('.cardImageContainer'), url = b && /url[(]"?([^")]+)/.exec(getComputedStyle(b).backgroundImage)?.[1]; return !!url && S.loaded(url); },
  // An address alone is no picture yet
  pictures: new Map(), loaded(url) { let p = S.pictures.get(url); if (!p) { p = new Image(); p.src = url; S.pictures.set(url, p); } return p.complete && p.naturalWidth > 0; },
  cards() { return [...document.querySelectorAll('.card')].filter(e => !e.closest('.homePage, .homeSectionsContainer, .proteusHome') && e.getClientRects().length).filter(e => { const b = e.getBoundingClientRect(); return b.top < innerHeight && b.bottom > 0 && b.right > 0 && b.left < innerWidth; }); },
  async frames(test, end = 15000) { const start = performance.now(); for (;;) { const r = test(); if (r) return r; if (performance.now() - start > end) return null; await new Promise(requestAnimationFrame); } },
  link(id) { const e = [...document.querySelectorAll('a[href*="topParentId=' + id + '"]')].find(e => { const b = e.getBoundingClientRect(); return b.width && b.top >= 0 && b.bottom < innerHeight; }); const b = e?.getBoundingClientRect(); return b && [b.x + b.width / 2, b.y + b.height / 2]; } }; 1`;
await js(HELPERS);
const views = JSON.parse(await js(`(async () => JSON.stringify((await ApiClient.getUserViews()).Items.filter(v => /movies|tvshows|boxsets/.test(v.CollectionType)).map(v => [v.CollectionType, v.Id])))()`));
const of = Object.fromEntries(views);
const home = async () => { await js(`S.pictures.clear(); location.hash = '#/home'; S.frames(() => document.querySelector('.homePage:not(.hide) .card'))`); await mouse('mouseMoved', 960, 700); await wait(1800); };
// Loads the page again, as if a library had not been opened for a day
const startAgain = async () => {
    await js(`location.hash = '#/home'`); await mouse('mouseMoved', 960, 700); await wait(4500);
    // The web app keeps its lists for a day. This is a visit after that.
    await js(`(async () => { for (const { name } of await indexedDB.databases()) { const db = await new Promise(r => { const q = indexedDB.open(name); q.onsuccess = () => r(q.result); q.onerror = () => r(null); });
        for (const store of db?.objectStoreNames || []) if (name === 'keyval-store') await new Promise(r => { const t = db.transaction(store, 'readwrite'); t.objectStore(store).clear(); t.oncomplete = t.onerror = r; }); db?.close(); }
        // It would write them again on its way out
        IDBObjectStore.prototype.put = function () { return this.count(); };
        setTimeout(() => location.reload(), 20); })()`); await wait(1500);
    for (let k = 0; k < 100 && !await js(`!!(window.ApiClient && document.querySelector('.homePage .card'))`).catch(() => 0); k++) await wait(100);
    await js(GUARD); await js(HELPERS); await wait(4000);
};
const short = u => u.replace(/^https?:\/\/[^/]+/, '').replace(/[0-9a-f]{32}/g, 'ID').replace(/([?&](api_key|ApiKey|userId|UserId)=)[^&]*/g, '$1..').slice(0, 150);
const report = from => {
    const list = log.slice(from).filter(o => o.type !== 'Image' && o.way !== 'OPTIONS'), count = new Map();
    for (const o of list) count.set(o.way + o.url + (o.body || ''), (count.get(o.way + o.url + (o.body || '')) || 0) + 1);
    const twice = [...count].filter(([, n]) => n > 1);
    return { requests: list.length, repeated: twice.reduce((s, [, n]) => s + n - 1, 0), cancelled: list.filter(o => o.state === 'cancelled').length, images: log.slice(from).length - list.length, kb: Math.round(list.reduce((s, o) => s + (o.size || 0), 0) / 1024), which: twice.map(([u, n]) => n + 'x ' + short(u)) };
};
const out = { scenario: what, latency: +latency };
if (what === 'click') {
    for (const rest of [60, 300]) {
        const places = [], pictures = [], listed = []; let last = [];
        for (let i = 0; i <= +rounds; i++) {
            await home();
            const at = JSON.parse(await js(`JSON.stringify(S.link('${of.movies}'))`));
            const from = log.length;
            await mouse('mouseMoved', at[0], at[1]);
            await wait(rest);
            await ready();
            const done = js(`(async () => { 
                if (!await S.frames(() => window.T0, 3000)) return '[null,null]'; let first; await S.frames(() => { const c = S.cards(); if (c.length < 5 || !location.hash.includes('${of.movies}')) return; first ??= performance.now() - T0; return c.every(S.has); });
                return JSON.stringify([first, performance.now() - T0]); })()`);
            await wait(30);
            await click(at[0], at[1]);
            const [a, b] = JSON.parse(await done);
            await wait(600);
            if (i) { places.push(a); pictures.push(b); listed.push(log.slice(from).filter(o => o.type !== 'Image' && o.url.includes(of.movies)).length); last = log.slice(from).filter(o => o.type !== 'Image'); }
        }
        out['rest' + rest] = { first_ms: sum(places), pictures_ms: sum(pictures), list_requests: listed, last: last.map(o => `${o.type} ${o.state} ${Math.round((o.at - last[0].at) * 1000)}ms +${Math.round(o.took)} ${Math.round((o.size||0)/1024)}kB ${short(o.url)}`) };
    }
} else if (what === 'rapid') {
    out.rounds = [];
    for (let i = 0; i < +rounds; i++) {
        await home();
        const from = log.length;
        const order = ['movies', 'tvshows', 'boxsets', 'movies', 'tvshows'];
        for (const kind of order) {
            const at = JSON.parse(await js(`JSON.stringify(S.link('${of[kind]}')||null)`));
            if (at) { await mouse('mouseMoved', at[0], at[1]); await wait(40); await click(at[0], at[1]); } else await js(`location.hash = '#/${kind === 'tvshows' ? 'tv' : kind}?topParentId=${of[kind]}&collectionType=${kind}'`);
            await wait(250);
        }
        const t = JSON.parse(await js(`(async () => { window.T0 = performance.now(); await S.frames(() => { const c = S.cards(); return c.length >= 5 && c.every(S.has) && c.every(e => e.dataset.type !== 'Movie'); }); await new Promise(r => setTimeout(r, 1500)); return JSON.stringify([performance.now() - T0 - 1500, S.cards().filter(e => e.dataset.type === 'Movie').length, location.hash.includes('${of.tvshows}')]); })()`));
        const r = report(from); 
        out.rounds.push({ settled_ms: Math.round(t[0]), stale: t[1], right_page: t[2], ...r });
    }
} else if (what === 'return') {
    const ready = [], off = [], posters = []; const from = log.length;
    for (let i = 0; i <= +rounds; i++) {
        await home();
        await js(`location.hash = '#/movies?topParentId=${of.movies}&collectionType=movies'; S.frames(() => S.cards().length >= 5 && S.cards().every(S.has))`);
        await wait(1500);
        await js(`scrollTo(0, 1400)`); await wait(1500);
        const before = JSON.parse(await js(`JSON.stringify([scrollY, S.cards().map(e => e.dataset.id), document.documentElement.scrollHeight])`));
        await js(`location.hash = '#/details?id=${before[1][8]}&serverId=' + ApiClient.serverId(); S.frames(() => document.querySelector('.itemDetailPage:not(.hide) .itemName'))`);
        await wait(1500);
        const r = JSON.parse(await js(`(async () => { window.T0 = performance.now(); history.back(); let first; const want = ${JSON.stringify(before[1])};
            const ok = await S.frames(() => { if (!location.hash.includes('movies')) return; const c = S.cards(); if (c.length >= 5) first ??= performance.now() - T0; const there = new Set(c.filter(S.has).map(e => e.dataset.id)); return want.every(x => there.has(x)); }, 4000);
            const t = performance.now() - T0; await new Promise(r => setTimeout(r, 800)); return JSON.stringify([first ?? 4000, ok ? t : null, scrollY]); })()`));
        if (i) { posters.push(r[0]); if (r[1] !== null) ready.push(r[1]); off.push(Math.round(r[2] - before[0])); }
    }
    Object.assign(out, { first_posters_ms: sum(posters), same_place_ms: ready.length ? sum(ready) : null, same_place: ready.length + '/' + rounds, moved_by_px: off });
} else if (what === 'search') {
    const times = [], n = []; let which = [];
    for (let i = 0; i <= +rounds; i++) {
        await home();
        await js(`location.hash = '#/search'; S.frames(() => [...document.querySelectorAll('.page:not(.hide) input, #searchPage input')].find(e => e.getClientRects().length))`);
        await wait(900);
        await js(`[...document.querySelectorAll('.page:not(.hide) input, #searchPage input')].find(e => e.getClientRects().length).focus()`);
        const from = log.length;
        const word = ['the', 'star', 'love', 'man', 'dark', 'day'][i % 6];
        for (const c of word) { await send('Input.dispatchKeyEvent', { type: 'char', text: c }); await wait(90); }
        const t = await js(`(async () => { window.T0 = performance.now(); await S.frames(() => { const c = S.cards(); return location.hash.includes('search') && c.length >= 1 && c.filter(S.has).length >= Math.min(c.length, 4); }, 9000); return performance.now() - T0; })()`);
        await wait(700);
        const r = report(from);
        if (i) { times.push(t + 90); n.push(r.requests); which = log.slice(from).filter(o => o.type !== 'Image').map(o => o.state + ' ' + Math.round((o.at - log[from].at) * 1000) + 'ms ' + short(o.url)); }
    }
    Object.assign(out, { results_ms: sum(times), requests: n, last: which.slice(0, 14) });
}
else if (what === 'home') {
    // From a library, a real click on the way home: until five posters of the home page can be seen
    const SEEN = `(() => { const inside = e => { const r = e.getBoundingClientRect(); return r.width > 40 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; }; const copy = document.querySelector('.proteusHome:not(.leaves)'); const l = copy ? [...copy.querySelectorAll('[data-picture]')] : [...document.querySelectorAll('.page:not(.hide) .card')].map(e => e.querySelector('img') || e.querySelector('.cardImageContainer')); return l.filter(e => e && inside(e) && (e.localName === 'img' ? e.complete && e.naturalWidth > 0 : getComputedStyle(e).backgroundImage.includes('url('))).length; })()`;
    const seen = [], copy = [];
    for (let i = 0; i <= +rounds; i++) {
        await js(`location.hash = '#/home'`); await mouse('mouseMoved', 960, 700); await wait(4500);
        const a = JSON.parse(await js(`JSON.stringify(S.link('${of.movies}'))`)); await click(a[0], a[1]); await wait(2200);
        const h = JSON.parse(await js(`(() => { const e = [...document.querySelectorAll('.MuiAppBar-root a[href="#/"]')].find(e => e.getClientRects().length); const b = e?.getBoundingClientRect(); return JSON.stringify(b ? [b.x + b.width / 2, b.y + b.height / 2] : null); })()`));
        if (!h) throw new Error('no link to the home page');
        await mouse('mouseMoved', h[0], h[1]); await wait(200);
        await ready();
        const done = js(`(async () => { if (!await S.frames(() => window.T0, 3000)) return JSON.stringify([-1, 0]); await S.frames(() => /^#[/](home)?$/.test(location.hash) && ${SEEN} >= 5, 6000); return JSON.stringify([performance.now() - T0, !!document.querySelector('.proteusHome')]); })()`);
        await wait(30); await click(h[0], h[1]); const [t, c] = JSON.parse(await done);
        if (i) { seen.push(t); copy.push(c); }
    }
    Object.assign(out, { home_seen_ms: sum(seen), with_copy: copy });
} else if (what === 'fresh') {
    // The first visit after a start: the page is loaded again, then the library is opened
    const pics = [], first = [], asked = [], gave = [];
    for (let i = 0; i < +rounds; i++) {
        await startAgain();
        const at = JSON.parse(await js(`JSON.stringify(S.link('${of.movies}'))`)); const from = log.length;
        await mouse('mouseMoved', at[0], at[1]); await wait(+rest);
        await ready();
        const done = js(`(async () => { if (!await S.frames(() => window.T0, 3000)) return '[null,null]'; let first; await S.frames(() => { const c = S.cards(); if (c.length < 5 || !location.hash.includes('${of.movies}')) return; first ??= performance.now() - T0; return c.every(S.has); }); return JSON.stringify([first, performance.now() - T0]); })()`);
        await wait(20); await click(at[0], at[1]); const [a, b] = JSON.parse(await done); await wait(3300);
        first.push(a); pics.push(b); const l = log.slice(from).filter(o => o.type !== 'Image' && o.url.includes(of.movies));
        asked.push(l.length); gave.push(l.length - new Set(l.map(o => o.url)).size);
        out.last = l.map(o => `${o.type} ${o.state} ${Math.round((o.at - l[0].at) * 1000)}ms +${Math.round(o.took)} ${Math.round((o.size || 0) / 1024)}kB ${short(o.url)}`);
    }
    Object.assign(out, { rest: +rest, first_ms: sum(first), pictures_ms: sum(pics), list_requests: asked, repeated: gave });
} else if (what === 'large') {
    // The list of the server is repeated with made-up ids, and every poster is the same small picture
    const film = n => n.toString(16).padStart(32, 'e');
    const answer = async ({ requestId, request: { url }, responseStatusCode, responseHeaders = [] }) => {
        if (/[/]Images[/]/.test(url)) return send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'image/svg+xml' }],
            body: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="213" height="320"><rect width="213" height="320" fill="#357"/></svg>').toString('base64') });
        const { body, base64Encoded } = await send('Fetch.getResponseBody', { requestId });
        const list = JSON.parse(base64Encoded ? Buffer.from(body, 'base64') : body), some = list.Items;
        list.Items = Array.from({ length: +rounds }, (_, i) => ({ ...some[i % some.length], Id: film(i + 1), Name: 'Film ' + i }));
        list.TotalRecordCount = +rounds;
        return send('Fetch.fulfillRequest', { requestId, responseCode: responseStatusCode, responseHeaders: responseHeaders.filter(h => !/content-(length|encoding)/i.test(h.name)), body: Buffer.from(JSON.stringify(list)).toString('base64') });
    };
    socket.addEventListener('message', m => { const d = JSON.parse(m.data); if (d.method === 'Fetch.requestPaused') answer(d.params); });
    await startAgain();
    await send('Fetch.enable', { patterns: [{ urlPattern: '*/Items?*limit=100*parentId=*', requestStage: 'Response' }, { urlPattern: '*/Items/eeee*/Images/*', requestStage: 'Request' }] });
    const at = `(() => { const c = [...document.querySelectorAll('.card')].filter(e => (e.dataset.id || '').startsWith('eee')); return c; })()`;
    Object.assign(out, JSON.parse(await js(`(async () => { const long = []; new PerformanceObserver(l => long.push(...l.getEntries().map(e => e.duration))).observe({ type: 'longtask' });
        const start = performance.now(); location.hash = '#/movies?topParentId=${of.movies}&collectionType=movies';
        await new Promise(r => { const o = new MutationObserver(() => { if (document.querySelector('.card[data-id^=eee]')) { o.disconnect(); requestAnimationFrame(() => setTimeout(r)); } }); o.observe(document.body, { childList: true, subtree: true }); setTimeout(r, 20000); });
        const first = performance.now() - start; await new Promise(r => setTimeout(r, 6000)); const cards = ${at};
        return JSON.stringify({ films: cards.length, first_ms: Math.round(first), busy_ms: Math.round(long.reduce((a, b) => a + b, 0)), longest_ms: Math.round(Math.max(0, ...long)), elements: document.querySelectorAll('*').length, not_built_yet: cards.filter(e => 'proteusSoon' in e.dataset).length }); })()`)));
    await send('Fetch.disable');
    await home();
} else if (what === 'memory') {
    const state = async () => { for (let i = 0; i < 2; i++) await send('HeapProfiler.collectGarbage'); const { metrics } = await send('Performance.getMetrics'); const m = Object.fromEntries(metrics.map(x => [x.name, x.value])); return { heap_mb: +(m.JSHeapUsedSize / 1048576).toFixed(1), elements: m.Nodes, listeners: m.JSEventListeners, documents: m.Documents }; };
    await send('Performance.enable'); out.states = [];
    for (let i = 0; i <= +rounds; i++) {
        for (const [kind, id] of views) { await js(`location.hash = '#/${kind === 'tvshows' ? 'tv' : kind}?topParentId=${id}&collectionType=${kind}'`); await wait(900); }
        await home(); out.states.push(await state());
    }
}
console.log(JSON.stringify(out, null, 1));
socket.close();
