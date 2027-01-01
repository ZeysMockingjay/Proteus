// Asks the server for each thing only once, and for the next things before they are needed.
//
// The page of a film asks for the same film up to five times, and once more when it is played.
// Many servers answer only six questions at a time, so these copies hold up everything else.
// Here, questions for the same film share one answer. It is thrown away after half a minute, and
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
    // These change nothing about a film, or not before it is over
    const HARMLESS = /\/(PlaybackInfo|Sessions\/Playing(\/Progress|\/Ping)?|Capabilities(\/Full)?|tag-data\/[^/]*|Log|ClientLog\/Document)$/i;
    const MOST = 60;
    const answers = new Map();
    const pathOf = url => String(url).split(/[?#]/)[0];
    const forget = () => {
        answers.clear();
        lists.clear();
        askedAt.clear();
        question = null;
        window.proteusMenus?.();
    };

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
    // Settings of add-ons. Whenever the home page opens, they are asked for up to six times, and its first
    // row waits for the answers. The last one is used at once, and a new one is fetched for the next time.
    const SETTINGS = /\/(CustomTabs\/Config|HomeScreen\/Meta)$/i;
    const CHANGES_SETTINGS = /\/(Plugins|Packages|System|CustomTabs|HomeScreen)\b/i;
    const SETTINGS_AGE = 600000, RENEW_AFTER = 4000;
    const settings = new Map();         // address -> { user, at, answer, renews }
    const settingsFor = (url, init) => {
        const user = window.ApiClient?.accessToken?.();
        const { signal, ...rest } = init || {};
        const fetchNow = () => {
            const entry = { user, at: Date.now(), answer: ask.call(window, url, rest) };
            const drop = () => { if (settings.get(url) === entry) settings.delete(url); };
            entry.answer.then(r => { if (!r.ok) drop(); }, drop);
            return entry;
        };
        let known = settings.get(url);
        if (!known || known.user !== user || Date.now() - known.at > SETTINGS_AGE) settings.set(url, known = fetchNow());
        else if (!known.renews && Date.now() - known.at > RENEW_AFTER) {
            known.renews = true;
            // Later, so that it takes no connection from the posters
            setTimeout(async () => {
                if (settings.get(url) !== known) return;
                const entry = fetchNow();
                const good = await entry.answer.then(r => r.ok, () => false);
                if (settings.get(url) !== known) return;
                if (good) settings.set(url, entry);
                else settings.delete(url);
            }, RENEW_AFTER);
        }
        return known.answer.then(r => r.clone());
    };
    const changes = path => {
        if (CHANGES_SETTINGS.test(path)) settings.clear();
        forget();
    };

    window.fetch = function fetch(input, init) {
        const simple = typeof input === 'string' || input instanceof URL;
        const method = String(init?.method || (simple ? 'GET' : input?.method) || 'GET').toUpperCase();
        const url = simple ? String(input) : String(input?.url);
        const path = pathOf(url);
        if (method !== 'GET') {
            const result = ask.apply(this, arguments);
            if (!HARMLESS.test(path)) {
                const changed = () => changes(path);
                changed();
                result.then(changed, changed);
            }
            return result;
        }
        const isSetting = simple && SETTINGS.test(path);
        const rule = !isSetting && simple && init?.cache !== 'no-store' && RULES.find(([pattern]) => pattern.test(path));
        if (!rule && !isSetting) return ask.apply(this, arguments);
        const signal = init?.signal;
        const answer = isSetting ? settingsFor(url, init) : share(url, init, rule[1]).then(r => r.clone());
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
    XMLHttpRequest.prototype.open = function(method, url, ...rest) {
        // Before the first film, the web app loads up to 4.5 MB to measure the connection, and the
        // film waits for it. In the network of the server, it then takes 140 Mbit/s whatever the
        // result is, so a short answer does the same.
        if (/[/]Playback[/]BitrateTest$/i.test(pathOf(url))) {
            if (window.ApiClient?.getSavedEndpointInfo?.()?.IsInNetwork) return open.call(this, 'GET', 'data:text/plain,0', ...rest);
            dropPrepared();     // would make the connection look slower than it is
        }
        coming.delete(this);
        if (/^GET$/i.test(method)) {
            const list = listFor(String(url));
            if (list?.text) {
                const address = addressFor(list.text);
                this.addEventListener('loadend', () => URL.revokeObjectURL(address), { once: true });
                return open.call(this, method, address, ...rest);
            }
            if (list) coming.set(this, list);       // waits for it, see send()
        } else if (!/^(HEAD|OPTIONS)$/i.test(method) && !HARMLESS.test(pathOf(url))) {
            const changed = () => changes(pathOf(url));
            changed();
            this.addEventListener('loadend', changed, { once: true });
        }
        questions.delete(this);
        if (/^POST$/i.test(method) && QUESTION.test(pathOf(url))) questions.set(this, String(url));
        return open.apply(this, arguments);
    };

    // Before a film, the web app asks the server how to play it, and waits for the answer. Proteus asks
    // the same while the page of the film is open. The answer is used once, and only for exactly the same
    // question: the same film, place, sound, subtitles and settings.
    const QUESTION = new RegExp(`/Items/${ID}/PlaybackInfo$`, 'i');
    const QUESTION_NOTE = 'proteusQuestion', QUESTION_AGE = 120000;
    const questions = new WeakMap();    // request -> address
    let question = null;                // { url, body, at, answer, text }
    let missed = 0;                     // Answers for a question that was not asked
    // A film without subtitles, for example, has fewer entries, or empty ones
    const isSame = (one, other) => {
        const a = JSON.parse(one), b = JSON.parse(other);
        return Object.keys({ ...a, ...b }).every(k => JSON.stringify(a[k] || null) === JSON.stringify(b[k] || null) || a[k] === b[k]);
    };
    const addressFor = text => URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    // For an answer that is still on its way. Whoever gives up in the meantime doesn't get it, and
    // without an answer, the request goes to the server as always.
    const answerWith = (request, answer, body) => {
        const { abort } = request;
        let isOver = false;
        request.abort = function () {
            isOver = true;
            delete request.abort;
            return abort.call(this);
        };
        answer.then(text => {
            delete request.abort;
            if (isOver || request.readyState !== 1) return;
            if (!text) return send.call(request, body);
            const address = addressFor(text);
            request.addEventListener('loadend', () => URL.revokeObjectURL(address), { once: true });
            open.call(request, 'GET', address);
            send.call(request);
        });
    };
    const send = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function(body) {
        const list = coming.get(this);
        if (list) {
            coming.delete(this);
            return answerWith(this, list.answer, body);
        }
        const url = questions.get(this);
        if (!url || typeof body !== 'string') return send.apply(this, arguments);
        questions.delete(this);
        const ready = question;
        question = null;
        // What stays the same from film to film
        const note = JSON.stringify([url, body]);
        if (localStorage.getItem(QUESTION_NOTE) !== note) quietly(() => localStorage.setItem(QUESTION_NOTE, note));
        if (!ready) return send.apply(this, arguments);
        if (ready.url !== url || !isSame(ready.body, body) || performance.now() - ready.at > QUESTION_AGE) {
            missed++;
            return send.apply(this, arguments);
        }
        missed = 0;
        answerWith(this, ready.answer, body);
    };
    const askQuestion = (id, ticks) => {
        const page = document.querySelector('.itemDetailPage:not(.hide)');
        const chosen = name => page?.querySelector(`select.${name}`)?.value || undefined;
        const [url, last] = JSON.parse(localStorage.getItem(QUESTION_NOTE)) || [];
        if (!last || missed > 2 || !url.startsWith(client().serverAddress()) || !chosen('selectSource')) return;
        const body = JSON.stringify({
            ...JSON.parse(last), UserId: client().getCurrentUserId(), StartTimeTicks: ticks,
            AudioStreamIndex: chosen('selectAudio'), SubtitleStreamIndex: chosen('selectSubtitles'), MediaSourceId: chosen('selectSource')
        });
        const next = { url: url.replace(new RegExp(`${ID}(?=/PlaybackInfo$)`, 'i'), id), body, at: performance.now(), text: '' };
        if (question?.url === next.url && question.body === body && next.at - question.at < QUESTION_AGE / 2) return;
        question = next;
        next.answer = client().fetch({ type: 'POST', url: next.url, data: body, contentType: 'application/json' })
            .then(r => r.ok ? r.text() : '').catch(() => '').then(text => next.text = text);
    };

    // The server says when something was changed elsewhere
    window.WebSocket = class WebSocket extends window.WebSocket {
        constructor(...args) {
            super(...args);
            this.addEventListener('message', e => {
                if (typeof e.data === 'string' && /"MessageType":\s*"(UserDataChanged|LibraryChanged|RefreshProgress|UserUpdated)"/.test(e.data)) forget();
            });
        }
    };

    // ---- Libraries ----

    // What the web app asks for when a library is opened, and cannot show anything without. The next
    // time, it is asked for as soon as the pointer rests on the link. If the click comes before the
    // answer, the web app waits for that one and doesn't ask a second time.
    const LISTS = 'proteusLists', LIST_AGE = 20000;
    const RESTS = 50;           // so that a pointer on its way across the bar asks for nothing
    // The web app takes a list out of its own memory for that long. It would not even ask for a new one.
    const STAYS_NEW = 60000;
    const lists = new Map();    // address -> { id, answer, at, text, stop }
    const coming = new WeakMap();   // request -> the list it waits for
    const askedAt = new Map();  // address -> when the web app asked for it last
    let opened = '', openedAt = 0, noted = [];
    const readLists = () => { try { return JSON.parse(localStorage.getItem(LISTS)) || {}; } catch { return {}; } };
    function listFor(url) {
        if (opened && performance.now() - openedAt < 3000 && url.includes(opened) && !noted.includes(url)
            && /[/]Items([/][0-9a-f]{32})?[?]/i.test(url)) noted.push(url);
        const list = lists.get(url);
        if (list || noted.includes(url)) {
            askedAt.delete(url);
            askedAt.set(url, performance.now());
            if (askedAt.size > MOST) askedAt.delete(askedAt.keys().next().value);
        }
        if (!list) return null;
        lists.delete(url);
        return performance.now() - list.at < LIST_AGE ? list : null;
    }
    // What is still on its way for another library, and nobody waits for
    const giveUp = id => {
        for (const [url, list] of lists) {
            if (list.id === id || list.text) continue;
            lists.delete(url);
            list.stop.abort();
        }
    };
    const fetchLists = id => {
        giveUp(id);
        const user = client().getCurrentUserId(), now = performance.now();
        for (const url of readLists()[id] || []) {
            if (now - lists.get(url)?.at < LIST_AGE || now - askedAt.get(url) < STAYS_NEW
                || !url.includes(user) || !url.startsWith(client().serverAddress())) continue;
            const list = { id, at: now, text: '', stop: new AbortController() }, headers = { accept: 'application/json' };
            client().setRequestHeaders(headers);
            lists.set(url, list);
            list.answer = ask.call(window, url, { headers, signal: list.stop.signal })
                .then(r => r.ok ? r.text() : '').catch(() => '').then(text => list.text = text);
        }
    };
    let library = '', rests = 0;
    const lookForLibrary = e => {
        const link = e.target.closest?.('a[href*="topParentId="], .card[data-type="CollectionFolder"], .card[data-type="UserView"]');
        const id = link && (/topParentId=([0-9a-f]{32})/i.exec(link.getAttribute('href') || '')?.[1] || link.dataset.id);
        if (id === library) return;
        library = id;
        clearTimeout(rests);
        if (id && !location.hash.includes(id)) rests = setTimeout(() => quietly(() => fetchLists(id)), e.type === 'pointerover' ? RESTS : 0);
    };
    for (const name of ['pointerover', 'focusin']) document.addEventListener(name, lookForLibrary, { capture: true, passive: true });
    window.addEventListener('proteusway', () => {
        opened = /[?&]topParentId=([0-9a-f]{32})/i.exec(location.hash)?.[1] || '';
        openedAt = performance.now();
        clearTimeout(rests);
        library = '';
        giveUp(opened);
        const id = opened, urls = noted = [];
        if (id) setTimeout(() => {
            if (urls.length) localStorage.setItem(LISTS, JSON.stringify({ ...readLists(), [id]: urls.slice(0, 3) }));
        }, 3000);
    });

    // ---- What comes next ----

    const client = () => window.ApiClient;
    const quietly = work => { try { return Promise.resolve(work()).catch(() => null); } catch { return Promise.resolve(null); } };
    const film = id => quietly(() => client().getItem(client().getCurrentUserId(), id));
    const whenIdle = (work, timeout) => requestIdleCallback(work, { timeout });

    // The film under the pointer, or that has the focus
    let callOff = () => {}, nearId = '';
    const look = target => {
        const card = target.closest?.('.card[data-id], a[href*="details?id="], .listItem[data-id]');
        const id = card && (card.dataset.id || (/[?&]id=([0-9a-f-]+)/i.exec(card.getAttribute('href') || '') || [])[1]);
        if (id === nearId) return;
        nearId = id;
        callOff();
        if (id && /^[0-9a-f-]{32,36}$/i.test(id) && card.dataset.isfolder !== 'true') callOff = window.proteusSlowly(() => film(id), 70);
    };
    document.addEventListener('pointerover', e => look(e.target), { capture: true, passive: true });
    document.addEventListener('focusin', e => look(e.target), { capture: true, passive: true });

    // The parts of the web app for the page of a film, for the controls and for the libraries. Their
    // styles come when they are needed, as always.
    const PARTS = /(\d+):"(?:(?:itemDetails|playback-video)[^"]*|movies|shows|boxsets)"/g;
    const loadParts = () => {
        const list = Object.keys(window).find(name => name.startsWith('webpackChunk'));
        let load = null;
        window[list]?.push([[Symbol('proteus')], {}, l => { load = l; }]);
        if (!load?.f?.j || !load.u) return;
        const names = String(load.u), get = part => quietly(() => Promise.all((wait => { load.f.j(+part, wait); return wait; })([])));
        const first = [...names.matchAll(PARTS)].map(([, part]) => get(part));
        loadMoreParts(Promise.all(first), name => /^\d+$/.test(name) ? name : names.match(new RegExp(`(\\d+):"${name.replace(/[^\w-]/g, '[^"]')}"`))?.[1], get);
    };
    // Most of them need others, which have no name that says so, and ask for them one after the other when the page
    // is opened. So what was loaded for a page is written down. From the next start on it is there as well.
    const MORE_PARTS = 'proteusParts', PART = /[/]web[/]([^/?]+)[.][0-9a-f]{16,}[.]chunk[.]js$/;
    const loadMoreParts = async (first, numberOf, get) => {
        let more = [];
        try { more = JSON.parse(localStorage.getItem(MORE_PARTS)) || []; } catch {}
        await first;
        const old = new Set(more);
        new PerformanceObserver(list => {
            const added = list.getEntries().map(e => PART.exec(e.name)?.[1]).filter(name => name && !old.has(name) && !/^(itemDetails|playback-video|movies|shows|boxsets)/.test(name));
            if (!added.length) return;
            added.forEach(name => old.add(name));
            localStorage.setItem(MORE_PARTS, JSON.stringify([...old].slice(-40)));
        }).observe({ type: 'resource' });
        for (const name of more) {
            await new Promise(resolve => requestIdleCallback(resolve));
            const number = numberOf(name);
            if (number) await get(number);
        }
    };

    // The part of a film that is seen first: "addressOf" gives the address that the web app is
    // going to play. A film that was left halfway waits at that place.
    let wrong = 0;
    let prepared = null;
    let preparedAt = 0;
    let named = {};     // The last answer to the question below
    const addressOf = async item => {
        let source = item?.MediaSources?.[0];
        if (!source || item.MediaType !== 'Video' || item.LocationType === 'Virtual' || source.IsRemote || source.Protocol !== 'File' || !source.Container) return null;
        if (!/^mkv$/i.test(source.Container)) {
            // Such as MP4: the server names them differently when they are played
            const profile = await quietly(() => window.NativeShell.AppHost.getDeviceProfile(item));
            if (named.id !== source.Id || named.tag !== source.ETag) named = { id: source.Id, tag: source.ETag, info: profile && quietly(() => client().getPlaybackInfo(item.Id, { UserId: client().getCurrentUserId(), StartTimeTicks: 0, IsPlayback: false, MaxStreamingBitrate: 1e9, AutoOpenLiveStream: false }, profile)) };
            const info = await named.info;
            if (!info) named = {};
            source = info?.MediaSources?.find(s => s.Id === source.Id);
            if (!source?.Container) return null;
        }
        const options = { Static: true, mediaSourceId: source.Id, deviceId: client().deviceId(), ApiKey: client().accessToken() };
        if (source.ETag) options.Tag = source.ETag;
        return client().getUrl(`Videos/${item.Id}/stream.${source.Container.toLowerCase()}`, options);
    };
    const prepare = async (id, fromStart) => {
        const item = await film(id);
        const url = await addressOf(item);
        const ticks = fromStart ? 0 : item?.UserData?.PlaybackPositionTicks || 0;
        const at = ticks / 10000;
        if (!url || !location.hash.includes(id)) return;
        quietly(() => askQuestion(id, ticks));
        if (wrong > 2 || prepared === url && preparedAt === at) return;
        prepared = url;
        preparedAt = at;
        window.api?.player?.prepare?.(url, at);
    };
    function dropPrepared() {
        if (!prepared) return;
        prepared = null;
        window.api?.player?.prepare?.('', 0);
    }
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
            if (!/\/video/.test(location.hash)) dropPrepared();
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
        const button = e.target.closest?.('.btnPlay, .btnReplay, [data-action="resume"], [data-action="play"]');
        const id = button && shown();
        if (id) prepare(id, button.matches('.btnReplay'));
    };
    for (const name of ['pointerover', 'focusin', 'pointerdown']) document.addEventListener(name, soon, { capture: true, passive: true });

    // The posters of all libraries, two at a time while nobody does anything. The browser keeps them
    // for a year, so this only happens once, and later for what is new. After that, no library shows
    // empty frames any more, however fast somebody scrolls.
    const POSTERS = 'proteusPosters', MOST_POSTERS = 1500, FRESH = 14 * 24 * 60 * 60 * 1000;
    let busyUntil = 0;
    for (const name of ['pointerdown', 'keydown', 'wheel', 'scroll', 'viewshow']) document.addEventListener(name, () => { busyUntil = performance.now() + 2500; }, { capture: true, passive: true });
    const isBusy = () => performance.now() < busyUntil || document.hidden || /\/video/.test(location.hash);
    const quiet = async () => { while (isBusy()) await new Promise(r => setTimeout(r, 1500)); };
    const fetchPosters = async () => {
        await quiet();
        const user = client().getCurrentUserId();
        const views = (await client().getUserViews()).Items.filter(v => /^(movies|tvshows|boxsets)$/.test(v.CollectionType));
        const KIND = { movies: 'Movie', tvshows: 'Series', boxsets: 'BoxSet' };
        let known = {};
        try { known = JSON.parse(localStorage.getItem(POSTERS)) || {}; } catch {}
        if (!(Date.now() - known.at < FRESH)) known = { at: Date.now(), tags: '' };
        // The first hundred of a library have the size that fits the window (see proteusCards.js), all
        // others and those of the home page this one
        const usual = '/Images/Primary?fillHeight=446&fillWidth=297&quality=90&tag=', own = localStorage.getItem('proteusShapes');
        if (known.own !== own) known = { at: Date.now(), tags: '', own };
        for (const { Id, CollectionType } of views) {
            const { Items } = await client().getItems(user, {
                ParentId: Id, IncludeItemTypes: KIND[CollectionType], Recursive: true, SortBy: 'SortName', Limit: MOST_POSTERS,
                EnableUserData: false, EnableTotalRecordCount: false, EnableImageTypes: 'Primary', ImageTypeLimit: 1
            });
            const missing = Items.filter(i => i.ImageTags?.Primary && !known.tags.includes(i.ImageTags.Primary.slice(0, 8)));
            const load = async () => {
                for (let item; (item = missing.shift()); ) {
                    await quiet();
                    const tag = item.ImageTags.Primary;
                    let all = true;
                    for (const shape of new Set([usual, Items.indexOf(item) < 100 && own || usual])) {
                        const picture = new Image();
                        picture.fetchPriority = 'low';
                        picture.src = `${client().serverAddress()}/Items/${item.Id}${shape}${tag}`;
                        all &= await new Promise(r => { picture.onload = () => r(1); picture.onerror = () => r(0); });
                    }
                    if (all) known.tags += tag.slice(0, 8) + ' ';
                }
            };
            await Promise.all([load(), load()]);
            localStorage.setItem(POSTERS, JSON.stringify(known));
        }
    };

    window.addEventListener('load', () => setTimeout(() => quietly(fetchPosters), 9000));
    window.addEventListener('load', () => setTimeout(() => whenIdle(() => {
        loadParts();
        quietly(() => client().getEndpointInfo());
    }, 4000), 2500));
})();
