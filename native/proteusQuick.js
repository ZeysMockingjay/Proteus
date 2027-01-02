// Shows the page of a film the moment somebody asks for it.
//
// The web app needs up to two seconds to build that page on a computer that saves power, and until then
// the page before stands still. But what it will say is known by then: it was asked for while the pointer
// still rested on the poster. So the title, the facts, the text and the buttons are drawn right away, each
// where it will be, and the real page takes their place once it is there. Nothing moves when it does.
//
// Only for the theme "Proteus Lens", because that is where the place of everything is known. The same goes
// for seasons, for episodes, for the way back, and for the page that comes back after a film.
(() => {
    if (window !== window.top || !/^https?:$/.test(location.protocol) || window.jmpInfo.settings.main.fasterPages === false) return;
    const KEY = 'proteusQuick';
    const FILMS = new Set(['Movie', 'Series', 'Season', 'Episode', 'Video', 'MusicVideo']);
    const MARK = 'proteusIsQuick';      // at the root of the page, as long as the drawing is there
    const LONGEST = 5000;
    const main = () => window.jmpInfo.settings?.main ?? {};
    const isOn = () => main().glassLook !== false && (main().theme ?? 'lens') === 'lens' && innerWidth >= 1000 && innerHeight >= 560
        && document.documentElement.classList.contains('layout-desktop');
    const idOf = hash => /^#?[/]?details/.test(hash) && /[?&]id=([0-9a-f-]{32,36})/i.exec(hash)?.[1];

    // ---- What is known about a film ----

    const items = new Map();        // id -> { at, item, answer }
    const learn = id => {
        const known = items.get(id);
        if (known && performance.now() - known.at < 30000) return known.answer;
        const entry = { at: performance.now(), item: known?.item };
        entry.answer = window.ApiClient.getItem(window.ApiClient.getCurrentUserId(), id).then(item => entry.item = item);
        entry.answer.catch(() => { if (items.get(id) === entry) items.delete(id); });
        items.delete(id);
        items.set(id, entry);
        if (items.size > 80) items.delete(items.keys().next().value);
        return entry.answer;
    };
    window.proteusItem = learn;
    let callOff = () => {};
    const onPointer = e => {
        callOff();
        const element = e.target.closest?.('[data-id][data-type]');
        if (!element || !FILMS.has(element.dataset.type) || !isOn()) return;
        const get = () => learn(element.dataset.id).catch(() => null);
        if (e.type === 'pointerover') callOff = window.proteusSlowly(get, 130);
        else get();
    };
    for (const name of ['pointerover', 'pointerdown', 'focusin']) document.addEventListener(name, onPointer, { capture: true, passive: true });

    // ---- The drawing ----

    const sheet = new CSSStyleSheet();
    // (the same numbers as for the page itself, see "The page of a film" in proteusLens.js)
    sheet.replaceSync(`
html.${MARK} .mainAnimatedPages { opacity: 0 !important; }
html.${MARK} :is(.docspinner, .mdlSpinner, .mdl-spinner) { visibility: hidden !important; }
/* After a film, the large picture of its page is still there and only hidden. It covers the film right away. */
html.transparentDocument.${MARK} .proteusStage { opacity: 1 !important; visibility: visible !important; background: #070a0e; transition: none !important; animation: proteusQuick 0.09s linear; }
html.transparentDocument.${MARK} .osdHeader { opacity: 0 !important; transition: none !important; }
.proteusQuick { position: fixed; inset: 0; z-index: 1; overflow: hidden; cursor: default; animation: proteusQuick 0.09s linear; }
@keyframes proteusQuick { from { opacity: 0; } }
.proteusQuick > .text { position: absolute; display: flex; flex-direction: column; align-items: flex-start; right: 0; }
.proteusQuick :is(h1, h3, h4, p) { margin: 0; padding: 0; }
.proteusQuick h1 { max-width: min(54vw, 860px); font-size: clamp(34px, min(5vw, 9.4vh) / var(--long, 1), 96px); font-weight: 300; line-height: 1.08; letter-spacing: -0.018em !important; text-wrap: balance; color: #f0f5fa; }
.proteusQuick h3 { max-width: min(54vw, 860px); margin-top: 10px; font-size: 22px; font-weight: 400; color: #d5e0ea; }
.proteusQuick h4 { max-width: min(54vw, 860px); margin-top: 10px; font-size: 16px; font-weight: 400; color: #aebccb; }
.proteusQuick .facts { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 4px; max-width: 46vw; min-height: 21px; margin-top: 18px; color: #cfdbe6; }
.proteusQuick .tagline { max-width: 34em; margin-top: 20px; font-size: 17px; font-weight: 400; color: #dfe8f0; }
.proteusQuick .overview { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 6; max-width: 34em; margin-top: 14px; overflow: hidden; font-size: 16px; line-height: 1.58; color: #aebccb; }
.proteusQuick .row { position: relative; width: 100%; margin-top: 26px; }
.proteusQuick .row > div { position: absolute; width: 100vw; height: 100vh; pointer-events: none; }
.proteusQuick .row > div > * { position: absolute; display: block; box-sizing: border-box; margin: 0; font-style: normal; }
.proteusQuick .row > div > style { display: none; }
.proteusQuick .row svg { display: block; width: 100%; height: 100%; }
.proteusQuick .row > button { position: absolute; padding: 0; border: 0; background: none; outline: 0; cursor: pointer; }
`);

    // Where the title starts, and how the buttons look. Learned from the last real page.
    let learned = null;
    const shape = () => [innerWidth, innerHeight, devicePixelRatio, window.jmpInfo.proteusVersion].join();
    const known = () => {
        if (!learned) try { learned = JSON.parse(localStorage.getItem(KEY)); } catch { /* not readable */ }
        // (until then, what the style of the page says)
        if (learned?.shape !== shape()) learned = { shape: shape(), left: innerWidth * 0.033, tops: {}, rows: {} };
        return learned;
    };
    // The buttons depend on the film: "Resume" and "Play from the start", a trailer, what was watched
    const kindOf = ({ Type, UserData: user = {}, LocalTrailerCount, RemoteTrailers }) =>
        [Type, user.PlaybackPositionTicks > 0, !!(LocalTrailerCount || RemoteTrailers?.length), !!user.Played, !!user.IsFavorite].join();

    const make = (tag, text, className = '') => {
        const element = document.createElement(tag);
        if (className) element.className = className;
        element.textContent = text;
        return element;
    };
    const namesOf = item => {
        if (item.Type === 'Episode' && item.SeriesName) {
            const number = item.IndexNumber != null ? `${item.IndexNumber}${item.IndexNumberEnd ? `-${item.IndexNumberEnd}` : ''}. ` : '';
            return { title: item.SeriesName, part: `${item.ParentIndexNumber != null && item.SeasonName ? `${item.SeasonName} - ` : ''}${number}${item.Name}` };
        }
        if (item.Type === 'Season' && item.SeriesName) return { title: item.SeriesName, part: item.Name };
        return { title: item.Name, other: item.OriginalTitle && item.OriginalTitle !== item.Name ? item.OriginalTitle : '' };
    };
    const factsOf = item => {
        const facts = [], say = (text, more = '') => facts.push(make('div', text, `mediaInfoItem ${more}`.trim()));
        const language = document.documentElement.lang || undefined;
        // (the web app counts the time zone twice, and it has to be the same day)
        if (item.Type === 'Episode' && item.PremiereDate) say(new Date(Date.parse(item.PremiereDate) + new Date().getTimezoneOffset() * 60000).toLocaleDateString(language));
        if (item.Type === 'Series' && item.ProductionYear) {
            const end = item.EndDate && new Date(item.EndDate).getFullYear();
            say(item.Status === 'Continuing' ? `${item.ProductionYear} - Present` : end && end !== item.ProductionYear ? `${item.ProductionYear} - ${end}` : item.ProductionYear);
        } else if (!/Episode|Season/.test(item.Type) && item.ProductionYear) say(item.ProductionYear);
        if (item.RunTimeTicks && item.Type !== 'Series') {
            const minutes = Math.round(item.RunTimeTicks / 600000000) || 1, hours = Math.floor(minutes / 60);
            say(`${hours ? `${hours}h ` : ''}${minutes % 60}m`);
        }
        if (item.OfficialRating && !/Episode|Season/.test(item.Type)) say(item.OfficialRating, 'mediaInfoText mediaInfoOfficialRating');
        if (item.CommunityRating) {
            say('', 'starRatingContainer');
            facts.at(-1).append(make('span', '', 'material-icons starIcon star'), item.CommunityRating.toFixed(1));
        }
        if (item.CriticRating) say(item.CriticRating, `mediaInfoCriticRating mediaInfoCriticRating${item.CriticRating >= 60 ? 'Fresh' : 'Rotten'}`);
        return facts;
    };
    const plain = html => {
        const box = new DOMParser().parseFromString(html, 'text/html').body;
        return box.textContent.trim();
    };

    let box = null, shown = null, since = 0, isSure = false, wantsPlay = false, waits = 0, wanted = '';
    const drop = () => {
        clearTimeout(waits);
        wanted = '';
        if (!box) return;
        box.remove();
        box = shown = null;
        document.documentElement.classList.remove(MARK);
    };
    const pageOf = () => [...document.querySelectorAll('.itemDetailPage:not(.hide)')].pop();
    // Whether the real page says the same
    const isThere = item => {
        const text = pageOf()?.querySelector('.nameContainer')?.textContent;
        const { title, part } = namesOf(item);
        return !!text && text.includes(title) && (!part || text.includes(item.Name));
    };
    // (asked right before each picture of the window, so that the real page is in the very first one it can be in)
    let asks = 0;
    const watch = () => { asks ||= requestAnimationFrame(() => {
        asks = 0;
        if (!box) return;
        const isLate = performance.now() - since > LONGEST;
        if (!isLate && !(isSure && isThere(shown))) return watch();
        const play = wantsPlay && pageOf()?.querySelector('.btnPlay:not(.hide)');
        drop();
        if (play) play.click();
    }); };
    const show = (item, hasButtons = true) => {
        const { left, tops, rows } = known();
        // (a series has one more line in the bar at the top)
        const top = tops[item.Type] ?? innerHeight * 0.095 + (/^S|^E/.test(item.Type) ? 20 : 4);
        if (!item.Name) return false;
        if (!document.adoptedStyleSheets.includes(sheet)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
        box?.remove();
        box = make('div', '', 'proteusQuick');
        box.setAttribute('aria-hidden', 'true');
        const text = make('div', '', 'text');
        text.style.cssText = `left:${left}px;top:${top}px`;
        const { title, part, other } = namesOf(item);
        const name = make('h1', title);
        name.style.setProperty('--long', Math.max(1, title.trim().length / 17).toFixed(2));
        text.append(name);
        if (part) text.append(make('h3', part));
        if (other) text.append(make('h4', other));
        const facts = make('div', '', 'facts');
        facts.append(...factsOf(item));
        text.append(facts);
        if (item.Taglines?.[0]) text.append(make('p', item.Taglines[0], 'tagline'));
        if (item.Overview) text.append(make('p', plain(item.Overview), 'overview'));
        const row = hasButtons && rows[kindOf(item)];
        if (row) {
            const line = make('div', '', 'row');
            line.style.height = `${row.height}px`;
            line.innerHTML = `<div style="left:${-left}px;top:${-row.top}px">${row.html}</div>`;
            if (row.play) {
                const play = make('button', '');
                play.type = 'button';
                play.tabIndex = -1;
                play.style.cssText = `left:${row.play[0] - left}px;top:${row.play[1] - row.top}px;width:${row.play[2]}px;height:${row.play[3]}px`;
                play.addEventListener('click', () => { wantsPlay = true; });
                line.append(play);
            }
            text.append(line);
        }
        box.append(text);
        shown = item;
        since = performance.now();
        wantsPlay = false;
        document.documentElement.classList.add(MARK);
        document.body.append(box);
        watch();
        return true;
    };
    // Returns whether it is drawn at once
    const open = (id, isAfterFilm) => {
        wanted = id;
        const draw = item => isAfterFilm ? show(...afterFilm(item)) : show(item);
        const item = items.get(id)?.item;
        if (item && FILMS.has(item.Type)) return draw(item);
        learn(id).then(item => {
            if (wanted !== id || box || !FILMS.has(item.Type) || isThere(item)) return;
            draw(item);
        }).catch(() => null);
        return false;
    };
    // The buttons depend on where the film stopped. The server will say the same in a moment: what is hardly begun
    // starts over, what is nearly over counts as seen, and short ones are never resumed.
    const afterFilm = item => {
        const playback = window.proteusPlayback, player = playback?._currentPlayer;
        const film = player && playback.currentItem?.(player), at = player && playback.currentTime?.(player) * 10000, whole = item.RunTimeTicks;
        if (!film || film.Id !== item.Id || !(at >= 0) || !whole) return [item, film && film.Id !== item.Id && /^Se/.test(item.Type)];
        const share = at / whole, isOver = share > 0.9 || share >= 0.05 && whole < 3e9;
        const user = { ...item.UserData, PlaybackPositionTicks: share < 0.05 || isOver ? 0 : at };
        if (isOver) user.Played = true;
        return [{ ...item, UserData: user }, true];
    };

    // ---- When ----

    // With a click it comes at once. Whether the web app really goes there shows a moment later.
    document.addEventListener('click', e => {
        if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !isOn() || box) return;
        const at = e.target.closest?.('.itemAction, [data-action], a[href], button'), element = e.target.closest?.('[data-id][data-type]');
        if (!at || at.closest('.proteusHome, .dialogContainer, .videoPlayerContainer')) return;
        let id = '';
        if (at.dataset.action === 'link' && element && FILMS.has(element.dataset.type)) id = element.dataset.id;
        else if (!at.dataset.action && at.matches('a[href]')) id = idOf(at.getAttribute('href').replace(/^[^#]*/, '')) || '';
        if (!id || id === idOf(location.hash)) return;
        isSure = false;
        if (!open(id)) return;
        clearTimeout(waits);
        waits = setTimeout(() => { if (!isSure) drop(); }, 900);
    }, true);

    let mustHold = false;
    window.addEventListener('proteusway', e => {
        const { from, to, isNew } = e.detail, id = idOf(to);
        if (!id) return drop();
        if (!isNew || !isOn()) return;
        clearTimeout(waits);
        isSure = true;
        if (box && shown.Id === id) return;
        drop();
        // (and the drawing only shows the upper end of a page)
        if (window.proteusSpot() < 4 || e.detail.isLink) mustHold = open(id, /^#?[/]?video/.test(from));
    });
    // On the way back, the web app builds the page before anything is drawn. So it hears of the way once this is
    // on the screen. (For the home page, proteusHome.js does the same.)
    let held = [], late = 0;
    const deliver = () => {
        clearTimeout(late);
        const events = held;
        held = [];
        for (const e of events) window.dispatchEvent(new e.constructor(e.type, { state: history.state, oldURL: e.oldURL, newURL: e.newURL }));
    };
    for (const name of ['popstate', 'hashchange']) window.addEventListener(name, e => {
        if (!e.isTrusted || !mustHold && !held.length) return;
        mustHold = false;
        e.stopImmediatePropagation();
        held.push(e);
        if (held.length > 1) return;
        // (to take away the button that has the focus makes the browser work out the page in the middle of the change)
        if (document.querySelector('.videoPlayerContainer')) document.activeElement?.blur?.();
        late = setTimeout(deliver, 120);
        requestAnimationFrame(() => setTimeout(deliver));
    }, true);

    // ---- Learning from the real page ----

    const study = page => {
        if (!isOn() || box || document.hidden || !page.isConnected || page !== pageOf() || window.scrollY > 0 || !page.dataset.proteusSeen) return;
        if (document.querySelector('.dialogContainer, .proteusOpening, .MuiModal-root:not(.MuiModal-hidden)')) return;
        const id = idOf(location.hash), item = items.get(id)?.item, name = page.querySelector('.nameContainer')?.getBoundingClientRect();
        if (!item || !name?.width || !isThere(item)) return;
        const all = known(), kind = kindOf(item), buttons = page.querySelector('.mainDetailButtons');
        const [left, top] = [name.left, name.top].map(v => Math.round(v * 100) / 100);
        const isSame = all.left === left && all.tops[item.Type] === top;
        if (isSame && all.rows[kind]) return;
        all.left = left;
        all.tops[item.Type] = top;
        const line = buttons?.getBoundingClientRect();
        if (line?.height && !buttons.matches(':hover') && window.proteusFlat) {
            const html = window.proteusFlat(buttons, 'q', '.proteusQuick').replace(/url\((&#34;|")blob:[^)]*\)/g, 'none');
            const play = buttons.querySelector('.btnPlay:not(.hide)')?.getBoundingClientRect();
            if (html.length < 60000) all.rows[kind] = { html, top: line.top, height: line.height, play: play?.width ? [play.left, play.top, play.width, play.height] : null };
            const kinds = Object.keys(all.rows);
            if (kinds.length > 16) delete all.rows[kinds[0]];
        }
        try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* full */ }
    };
    let studies = 0;
    document.addEventListener('viewshow', e => {
        clearTimeout(studies);
        const page = e.target;
        if (!page.matches?.('.itemDetailPage')) return;
        const id = idOf(location.hash);
        if (id && isOn()) learn(id).catch(() => null);
        studies = setTimeout(() => requestIdleCallback(() => window.proteusCalm('study', () => study(page)), { timeout: 3000 }), 2200);
    });
})();
