// Asks the server for each thing only once, and for the next things before they are needed.
//
// The page of a film asks for the same film up to five times, and once more when it is played.
// Many servers answer only six questions at a time, so these copies hold up everything else.
// Here, questions for the same film share one answer. It is thrown away after a short time, and
// as soon as anything changes on the server or is changed here.
//
// Then there is what always comes next: the film under the pointer, the parts of the web app
// that show a film and its controls, and the beginning of the film itself. All of that is
// fetched while nothing else is going on.
(() => {
    if (window.jmpInfo.settings.main.fasterPages === false || !/^https?:$/.test(location.protocol) || window !== window.top) return;

    // ---- One answer for everybody ----

    const ID = '(?:[0-9a-f]{32}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})';
    const RULES = [
        [new RegExp(`/Users/${ID}/Items/${ID}$`, 'i'), 30000],
        [new RegExp(`/Users/${ID}/Items/${ID}/Intros$`, 'i'), 60000]
    ];
    // These change nothing about a film
    const HARMLESS = /\/(PlaybackInfo|Capabilities(\/Full)?|tag-data\/[^/]*|Log|ClientLog\/Document)$/i;
    const MOST = 60;
    const answers = new Map();
    const pathOf = url => String(url).split(/[?#]/)[0];
    const forget = () => answers.clear();

    const ask = window.fetch;
    const share = (url, init, time) => {
        const known = answers.get(url);
        if (known && performance.now() - known.at < known.time) return known.answer;
        const { signal, ...rest } = init || {};
        const entry = { at: performance.now(), time, answer: ask.call(window, url, rest) };
        answers.delete(url);
        answers.set(url, entry);
        if (answers.size > MOST) answers.delete(answers.keys().next().value);
        const drop = () => { if (answers.get(url) === entry) answers.delete(url); };
        entry.answer.then(r => { if (!r.ok) drop(); }, drop);
        return entry.answer;
    };
    window.fetch = function fetch(input, init) {
        const simple = typeof input === 'string' || input instanceof URL;
        const method = String(init?.method || (simple ? 'GET' : input?.method) || 'GET').toUpperCase();
        const url = simple ? String(input) : String(input?.url);
        const path = pathOf(url);
        if (method !== 'GET') {
            const result = ask.apply(this, arguments);
            if (!HARMLESS.test(path)) {
                forget();
                result.then(forget, forget);
            }
            return result;
        }
        const rule = simple && init?.cache !== 'no-store' && RULES.find(([pattern]) => pattern.test(path));
        if (!rule) return ask.apply(this, arguments);
        const signal = init?.signal;
        const answer = share(url, init, rule[1]).then(r => r.clone());
        if (!signal) return answer;
        // Whoever gives up only does so for itself
        return new Promise((resolve, reject) => {
            const stop = () => reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
            if (signal.aborted) return stop();
            signal.addEventListener('abort', stop, { once: true });
            answer.then(resolve, reject);
        });
    };

    const open = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function(method, url) {
        if (!/^(GET|HEAD|OPTIONS)$/i.test(method) && !HARMLESS.test(pathOf(url))) {
            forget();
            this.addEventListener('loadend', forget, { once: true });
        }
        return open.apply(this, arguments);
    };

    // The server says when something was changed elsewhere
    window.WebSocket = class WebSocket extends window.WebSocket {
        constructor(...args) {
            super(...args);
            this.addEventListener('message', e => {
                if (typeof e.data === 'string' && /"MessageType":\s*"(UserDataChanged|LibraryChanged|RefreshProgress|UserUpdated)"/.test(e.data)) forget();
            });
            this.addEventListener('close', forget);
        }
    };

    // ---- What comes next ----

    const client = () => window.ApiClient;
    const quietly = work => { try { return Promise.resolve(work()).catch(() => null); } catch { return Promise.resolve(null); } };
    const film = id => quietly(() => client().getItem(client().getCurrentUserId(), id));
    const whenIdle = (work, timeout) => requestIdleCallback(work, { timeout });

    // The film under the pointer, or that has the focus
    let near = 0, nearId = '';
    const look = target => {
        const card = target.closest?.('.card[data-id], a[href*="details?id="], .listItem[data-id]');
        const id = card && (card.dataset.id || (/[?&]id=([0-9a-f-]+)/i.exec(card.getAttribute('href') || '') || [])[1]);
        if (id === nearId) return;
        nearId = id;
        clearTimeout(near);
        if (id && /^[0-9a-f-]{32,36}$/i.test(id) && card.dataset.isfolder !== 'true') near = setTimeout(film, 70, id);
    };
    document.addEventListener('pointerover', e => look(e.target), { capture: true, passive: true });
    document.addEventListener('focusin', e => look(e.target), { capture: true, passive: true });

    // The parts of the web app for the page of a film and for the controls. Their styles come
    // when they are needed, as always.
    const PARTS = /(\d+):"(?:itemDetails|playback-video)[^"]*"/g;
    const loadParts = () => {
        const list = Object.keys(window).find(name => name.startsWith('webpackChunk'));
        let load = null;
        window[list]?.push([[Symbol('proteus')], {}, l => { load = l; }]);
        if (!load?.f?.j || !load.u) return;
        for (const [, part] of String(load.u).matchAll(PARTS)) quietly(() => Promise.all((wait => { load.f.j(+part, wait); return wait; })([])));
    };

    // The beginning of a film: "predict" gives the address that the web app is going to play
    let wrong = 0;
    let prepared = null;
    const addressOf = item => {
        const source = item?.MediaSources?.[0];
        if (!source || item.MediaType !== 'Video' || item.LocationType === 'Virtual' || source.IsRemote || source.Protocol !== 'File' || !source.Container) return null;
        const options = { Static: true, mediaSourceId: source.Id, deviceId: client().deviceId(), ApiKey: client().accessToken() };
        if (source.ETag) options.Tag = source.ETag;
        return client().getUrl(`Videos/${item.Id}/stream.${source.Container.toLowerCase()}`, options);
    };
    const prepare = async id => {
        const item = await film(id);
        const url = addressOf(item);
        if (!url || wrong > 2 || prepared === url || !location.hash.includes(id)) return;
        prepared = url;
        window.api?.player?.prepare?.(url);
    };
    window.proteusAhead = {
        // Told by the player what is really played
        played(url) {
            if (prepared) wrong = prepared === url ? 0 : wrong + 1;
            const right = prepared === url;
            prepared = null;
            return right;
        }
    };

    const shown = () => /\/details\?.*\bid=([0-9a-f-]{32,36})/i.exec(location.hash)?.[1];
    let later = 0;
    document.addEventListener('viewshow', () => {
        clearTimeout(later);
        const id = shown();
        if (!id) {
            if (prepared && !/\/video/.test(location.hash)) {
                prepared = null;
                window.api?.player?.prepare?.('');
            }
            return;
        }
        later = setTimeout(() => whenIdle(() => {
            if (shown() !== id) return;
            if (localStorage.getItem('enableCinemaMode') !== 'false') quietly(() => client().getIntros(id));
            prepare(id);
        }, 1500), 900);
    });
    // Whoever goes for the button is not left waiting
    const soon = e => {
        if (!e.target.closest?.('.btnPlay, .btnReplay, [data-action="resume"], [data-action="play"]')) return;
        const id = shown();
        if (id) prepare(id);
    };
    for (const name of ['pointerover', 'focusin', 'pointerdown']) document.addEventListener(name, soon, { capture: true, passive: true });

    window.addEventListener('load', () => setTimeout(() => whenIdle(() => {
        loadParts();
        quietly(() => client().getEndpointInfo());
    }, 4000), 2500));
})();
