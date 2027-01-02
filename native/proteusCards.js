// Shows a library after its first posters are built, and loads the next ones before you get there.
//
// The web app builds all posters of a library page in one go. With 100 of them, the page stands
// still for half a second or more, and nothing is seen until the last one is done. Here, the
// posters that fit into the window come first, and an empty place of the same size waits for
// each of the others. Those are built in small parts while the page has nothing else to do, the
// nearest ones first. A moment later the page is exactly what the web app would have built.
//
// While somebody scrolls, pictures and rows come before they are in sight: those in the direction
// of the page first, a few with each picture of the window. Add-ons that load more at the end of a
// page only do so once the page rests. Here they get their chance on the way.
//
// The idea and most of the first part come from "deferredCards.js" and "lazyImages.js" by
// drodriguez97 (github.com/drodriguez97/jellyfin-desktop, GPL-2.0), changed for Proteus.
(() => {
    if (window.jmpInfo.settings.main.fasterPages === false || !/^https?:$/.test(location.protocol) || window !== window.top) return;

    // ---- When it is quiet ----

    // Nothing out of sight is worth a delay that can be felt
    const SLICE = 8;            // milliseconds of work in one go
    const AFTER_INPUT = 1000;
    const AFTER_SCROLL = 400;
    let quietFrom = 0, movedAt = -1e9;
    const busyFor = time => () => { quietFrom = Math.max(quietFrom, performance.now() + time); };
    for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, busyFor(AFTER_INPUT), { capture: true, passive: true });
    document.addEventListener('scroll', busyFor(AFTER_SCROLL), { capture: true, passive: true });
    const isMoving = () => performance.now() - movedAt < 250;

    // Calls "work" once it is quiet, and only one time however often it was asked for
    const whenQuiet = work => {
        let waits = false;
        const look = () => {
            const pause = quietFrom - performance.now();
            if (pause > 0) setTimeout(look, pause + 20);
            else requestIdleCallback(() => {
                if (quietFrom > performance.now()) return look();
                waits = false;
                work();
            }, { timeout: 2000 });
        };
        return () => {
            if (waits) return;
            waits = true;
            look();
        };
    };

    // Posters are asked for with a quality of 96, everything else in Jellyfin with 90. Nobody can see
    // the difference, even at double the size, but it takes 40 % less time to load them.
    const light = address => address.replace(/([?&]quality=)96\b/, '$190');

    // Brings pictures into the memory of the browser, so they are there when their poster is built.
    // Most servers need longer to answer than to send, so several are asked for at once. But what is
    // in sight goes first, and as soon as another page opens, the rest is forgotten.
    const LINES = 6;
    const MOST_KEPT = 260;
    // Whoever turns off the pages of a library has all of its films in one list, and only a few of them will
    // be seen. Of such a list, only these come ahead. The others follow, see "The next pictures and rows".
    const LONG_LIST = 200, MOST_AHEAD = 120;
    const kept = new Map();     // address -> its picture
    let wanted = [], coming = 0, inSight = 0, inSightSince = 0;
    const bringNext = () => {
        if (inSight && performance.now() - inSightSince > 1500) inSight = 0;
        while (!inSight && coming < LINES && wanted.length) {
            const address = wanted.shift(), picture = new Image();
            kept.set(address, picture);
            if (kept.size > MOST_KEPT) kept.delete(kept.keys().next().value);
            coming++;
            picture.fetchPriority = 'low';
            picture.onload = picture.onerror = () => { coming--; bringNext(); };
            picture.src = address;
        }
        if (inSight && wanted.length) setTimeout(bringNext, 300);
    };
    const bring = addresses => {
        wanted.push(...addresses.filter(a => a && !kept.has(a) && !wanted.includes(a)));
        bringNext();
    };
    const fetchNow = address => {
        if (!address || kept.has(address)) return;
        const picture = new Image();
        kept.set(address, picture);
        picture.src = address;
    };
    const isThere = e => {
        if (!inSight || !e.target.closest?.('.card') || e.target.closest('[data-proteus-soon]')) return;
        inSight--;
        bringNext();
    };
    for (const name of ['load', 'error']) document.addEventListener(name, isThere, true);
    addEventListener('proteusway', () => { wanted = []; inSight = 0; });

    // The posters of a list have the same address but for the film. A few have a height of their own,
    // so the one that most of them have counts. It is kept for the next start, see proteusAhead.js.
    const SHAPES = 'proteusShapes';
    let shape = null, widthOfAll = '';
    const seenShapes = new Map();
    const others = new Map();   // film -> its shape, if it is not the usual one
    const learn = address => {
        const parts = /^(.*\/Items\/)[0-9a-f-]+(\/Images\/(\w+)\?.*\btag=)[0-9a-f]+(.*)$/i.exec(address);
        if (!parts) return;
        const film = address.slice(parts[1].length, address.indexOf('/', parts[1].length));
        // (a film without a poster shows its wide picture, which says nothing about the others)
        const width = parts[2].replace(/fillHeight=\d+/, '').replace(/^\/Images\/\w+/, '');
        if (width !== widthOfAll) {
            widthOfAll = width;
            seenShapes.clear();
            others.clear();
        }
        if (parts[2] === shape?.[2]) others.delete(film);
        else others.set(film, parts[2]);
        const count = (seenShapes.get(parts[2]) || 0) + 1;
        seenShapes.set(parts[2], count);
        if (shape?.[2] === parts[2] || count < (seenShapes.get(shape?.[2]) || 0)) return;
        shape = parts;
        if (parts[3] === 'Primary') localStorage.setItem(SHAPES, parts[2]);
    };
    const POSTERS = new Set(['Movie', 'Series', 'BoxSet']);
    const addressOf = item => {
        // After a start, those of the last time
        if (!shape && POSTERS.has(item.Type)) {
            const last = localStorage.getItem(SHAPES), server = window.ApiClient?.serverAddress?.();
            if (last && server) shape = ['', `${server}/Items/`, last, 'Primary', ''];
        }
        if (!shape) return null;
        let own = others.get(item.Id) || shape[2];
        const kind = /^\/Images\/(\w+)/.exec(own)[1], wide = item.BackdropImageTags?.[0];
        let tag = kind === 'Backdrop' ? wide : item.ImageTags?.[kind];
        if (!tag && wide && kind === 'Primary') {
            own = own.replace('/Primary?', '/Backdrop?');
            tag = wide;
        }
        return tag && shape[1] + item.Id + own + tag + shape[4];
    };

    // ---- Posters, bit by bit ----

    const AT_ONCE = 12;         // milliseconds of work with one picture, when they are about to be seen
    const PICTURES_AT_ONCE = 27;
    const AT_LEAST = 5;         // built right away, however small the window is

    let size = { width: 180, height: 320 };     // of one poster, until one was measured
    const claimed = new WeakMap();              // the options of a list -> how many it has so far
    const mayBuildNow = list => {
        const count = claimed.get(list) || 0;
        claimed.set(list, count + 1);
        // One row. The rest of the window follows with the next picture.
        return count < Math.max(AT_LEAST, Math.floor(innerWidth / size.width));
    };

    const waiting = new Map();  // place -> what builds its poster, in the order of the page
    const near = new Set();
    let each = 4;               // how long one takes, in milliseconds
    let running = null;         // the slice that is being built
    let nextPicture = 0;

    const forget = place => {
        waiting.delete(place);
        near.delete(place);
        watcher.unobserve(place);
    };
    const build = (places, count) => {
        count = Math.min(count, places.size);
        running = count ? { start: performance.now(), count, left: count } : null;
        for (const place of [...places.keys()].slice(0, count)) {
            const make = waiting.get(place);
            forget(place);
            make?.();
        }
        goOn();
    };
    // The web app builds them a little after it was asked to. So how long a slice takes is only
    // known once its last poster is there.
    const built = () => {
        if (!running || --running.left > 0) return;
        each = Math.max(0.5, (performance.now() - running.start) / running.count);
        running = null;
    };
    const buildRest = whenQuiet(() => build(waiting, Math.max(1, Math.min(8, Math.floor(SLICE / each)))));
    // The pictures in the window come before the next posters, unless somebody is on the way there
    let restsUntil = 0, rest = 0;
    const goOn = () => {
        const pause = restsUntil - performance.now();
        if (near.size && pause > 0 && !isMoving()) {
            rest ||= setTimeout(() => { rest = 0; goOn(); }, pause);
        } else if (near.size) {
            nextPicture ||= requestAnimationFrame(() => {
                nextPicture = 0;
                build(near, Math.max(3, Math.min(12, Math.floor(AT_ONCE / each))));
            });
        } else if (waiting.size) {
            buildRest();
        }
    };

    const NativeObserver = window.IntersectionObserver;
    const watcher = new NativeObserver(entries => {
        const seen = new Map();
        for (const { target, isIntersecting, boundingClientRect: box } of entries) {
            if (isIntersecting && waiting.has(target)) {
                if (!target.dataset.proteusSoon) giveSize(target.parentNode);
                near.add(target);
                const isSeen = box.top < innerHeight && box.bottom > 0;
                if (isSeen) seen.set(target);
                if (isSeen || kept.get(addresses.get(target))?.complete) sketch(target);
            } else {
                near.delete(target);
            }
        }
        // Those in the window all at once
        if (seen.size && !running) {
            restsUntil = performance.now() + 250;
            build(seen, seen.size);
        } else goOn();
    }, { rootMargin: '100% 50% 150% 50%' });

    // Gives all places in a list the size of its real posters. Their height differs a little, so
    // the average keeps the length of the page right. While a list is hidden, there is nothing
    // to measure. Then it is tried again later.
    let justSized = null;
    const giveSize = parent => {
        if (!parent || justSized === parent) return;
        justSized = parent;
        queueMicrotask(() => { justSized = null; });
        const cards = [...parent.children].filter(e => !('proteusSoon' in e.dataset));
        if (!cards.length) return;
        const { width } = cards[0].getBoundingClientRect();
        const height = cards.reduce((sum, e) => sum + e.getBoundingClientRect().height, 0) / cards.length;
        if (!width || !height) return;
        size = { width, height };
        for (const place of parent.children) {
            if (place.dataset.proteusSoon !== '') continue;
            place.dataset.proteusSoon = 'sized';
            place.className = cards[0].className;
            place.style.height = `${height}px`;
            place.style.contain = 'strict';
        }
    };
    // The picture of a poster stands there before the poster itself is built
    const addresses = new WeakMap();    // place -> address of its picture
    let outline = null;                   // of a finished poster, without what is in it
    let framed = null;                  // the list it is from
    const sketch = place => {
        const address = addresses.get(place), box = place.firstElementChild, parent = place.parentNode;
        if (!address || place.dataset.proteusSoon !== 'sized' || !box || box.firstElementChild) return;
        if (framed !== parent) {
            const model = [...parent.children].find(e => !('proteusSoon' in e.dataset))?.querySelector('.cardScalable');
            const [padder, content, holder] = ['.cardPadder', '.cardContent', '.cardImageContainer'].map(part => model?.querySelector(part));
            if (!padder || !holder) return;
            outline = model.cloneNode();
            const inner = holder.cloneNode();
            const outer = content?.contains(holder) ? content.cloneNode() : inner;
            if (outer !== inner) outer.append(inner);
            outline.append(padder.cloneNode(true), outer);
            outline.boxClass = model.closest('.cardBox').className;
            framed = parent;
        }
        const own = outline.cloneNode(true), picture = new Image();
        picture.style.cssText = 'position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;';
        picture.src = address;
        own.querySelector('.cardImageContainer').append(picture);
        box.className = outline.boxClass;
        box.append(own);
    };
    // Choosing several films puts a box to tick into each poster, also into the places
    const handOver = ({ place, parent }, id) => {
        const tick = place.querySelector('.itemSelectionPanel');
        const box = tick && [...parent.children].find(e => e !== place && e.dataset.id === id)?.querySelector('.cardBox');
        if (box) {
            box.classList.add('withMultiSelect');
            box.append(tick);
        }
        if (!place.dataset.proteusSoon) giveSize(parent);
    };

    // ---- The space below the top bar ----

    // A library has a second bar with its name and buttons. The web app measures both and keeps the same
    // height free below them, but only gets to that when all posters in the window are built. Until
    // then the bar lay on the first row, and then everything jumped down, also for somebody who came
    // back to a place further down. Here the space changes together with the bar, in the same picture.
    let newSince = -Infinity;
    addEventListener('proteusway', e => { if (e.detail.isNew) newSince = performance.now(); });
    for (const name of ['wheel', 'pointerdown', 'keydown']) addEventListener(name, () => { newSince = -Infinity; }, { capture: true, passive: true });
    const barWatcher = new ResizeObserver(entries => {
        for (const { target } of entries) {
            const space = target.nextElementSibling, height = `${target.offsetHeight}px`;
            if (space?.getAttribute('aria-hidden') !== 'true' || space.firstChild || !space.style.height || space.style.height === height) continue;
            const { scrollY } = window;
            space.style.height = height;
            // The place on the page was left with both bars, and the browser has just gone back to it. Now
            // it moves on by the new height, to keep the posters where they are. So once more, in the same picture.
            if (performance.now() - newSince < 2000 && window.scrollY !== scrollY) window.scrollTo(0, scrollY);
        }
    });
    const bars = new WeakSet();
    for (const name of ['viewbeforeshow', 'viewshow']) document.addEventListener(name, () => {
        for (const bar of document.querySelectorAll('header.MuiAppBar-root')) {
            if (bars.has(bar)) continue;
            bars.add(bar);
            barWatcher.observe(bar);
        }
    });

    // ---- The buttons on a poster ----

    // They are only seen under the pointer, but were more than half of the work for a poster. Now they
    // are built when the pointer gets there, for the posters in the window once it is quiet, and for
    // all of them as soon as somebody uses the keyboard or a screen reader.
    const menus = new WeakMap();    // poster -> what builds its buttons
    const inWindow = new Set();
    const needsAll = () => /\b(layout-tv|proteusKeys|proteusReader)\b/.test(document.documentElement.className);
    const buildMenu = card => {
        const build = menus.get(card);
        dropMenu(card);
        build?.();
    };
    const dropMenu = card => {
        menus.delete(card);
        inWindow.delete(card);
        menuWatcher.unobserve(card);
    };
    const missing = () => [...document.getElementsByClassName('card')].filter(card => menus.has(card));
    const buildMenus = whenQuiet(() => {
        for (const card of [...inWindow].slice(0, 2)) buildMenu(card);
        if (inWindow.size) buildMenus();
    });
    const buildAllMenus = whenQuiet(() => {
        const cards = missing();
        for (const card of cards.slice(0, 4)) buildMenu(card);
        if (cards.length > 4) buildAllMenus();
    });
    const menuWatcher = new NativeObserver(entries => {
        for (const { target, isIntersecting } of entries) {
            if (isIntersecting && menus.has(target)) inWindow.add(target);
            else inWindow.delete(target);
        }
        if (inWindow.size) buildMenus();
    });
    for (const name of ['proteusrest', 'pointerdown', 'focusin']) document.addEventListener(name, e => {
        const card = e.detail?.nodeType ? e.detail : e.target.closest?.('.card');
        if (card && menus.has(card)) buildMenu(card);
    }, { capture: true, passive: true });
    const lookForAll = () => setTimeout(() => { if (needsAll()) buildAllMenus(); });
    document.addEventListener('keydown', e => { if (/^(Tab|Arrow)/.test(e.key)) lookForAll(); }, true);

    // The posters of add-ons come with their buttons. These are taken out and put back in under the
    // pointer, so the page has a third less in it and nobody has to get them ready.
    const holdMenu = card => {
        const menu = card.querySelector('.cardOverlayContainer');
        if (!menu?.firstChild || menus.has(card) || menu.classList.contains('MuiBox-root') || card.matches(':hover')) return;
        const buttons = document.createDocumentFragment();
        buttons.append(...menu.childNodes);
        held.add(card);
        menus.set(card, () => {
            menu.append(buttons);
            window.proteusAdded?.(card);
        });
    };
    const held = new WeakSet();
    new MutationObserver(records => {
        if (needsAll()) return;
        for (const { addedNodes } of records) for (const element of addedNodes) {
            if (element.nodeType !== 1) continue;
            if (element.classList.contains('card')) holdMenu(element);
            // (a list that stays as it is: the other kind is counted again from its start after each change, and with the 600 posters
            // of a search, the page stood still for 0.7 seconds)
            else if (element.firstElementChild) for (const card of element.querySelectorAll('.card')) holdMenu(card);
        }
    }).observe(document, { childList: true, subtree: true });
    // What was watched or liked is told to the buttons that are there
    window.proteusMenus = () => {
        for (const card of missing()) if (held.has(card)) buildMenu(card);
    };

    const install = (React, runtime) => {
        let later = [];
        const patient = new WeakMap();  // what the web app builds a poster with -> the patient version
        const patientOf = Card => {
            let Patient = patient.get(Card);
            if (Patient) return Patient;
            Patient = props => {
                const [ready, setReady] = React.useState(() => {
                    const count = claimed.get(props.cardOptions) || 0;
                    // The pictures for the window are fetched while its posters are still being built
                    if (count < PICTURES_AT_ONCE) fetchNow(addressOf(props.item));
                    return mayBuildNow(props.cardOptions);
                });
                const ref = React.useRef(null);
                const held = React.useRef(null);
                React.useLayoutEffect(() => {
                    if (ready) {
                        if (held.current) {
                            handOver(held.current, props.item.Id);
                            held.current = null;
                            built();
                        }
                        return;
                    }
                    const place = ref.current;
                    held.current = { place, parent: place.parentNode };
                    if (!place.dataset.proteusSoon) giveSize(place.parentNode);
                    waiting.set(place, () => setReady(true));
                    const address = addressOf(props.item);
                    if (address) addresses.set(place, address);
                    later.push(place);
                    if (later.length === 1) queueMicrotask(() => {
                        for (const place of later.slice(0, PICTURES_AT_ONCE)) sketch(place);
                        bring((later.length > LONG_LIST ? later.slice(0, MOST_AHEAD) : later).map(place => addresses.get(place)));
                        later = [];
                    });
                    watcher.observe(place);
                    goOn();
                    return () => forget(place);
                }, [ready]);
                // The web app looks for "card", "cardBox" and the id when several films are chosen
                // or everything from here on is played
                return ready ? React.createElement(Card, props) : React.createElement('div',
                    { ref, className: 'card', 'data-id': props.item.Id, 'data-proteus-soon': '' },
                    React.createElement('div', { className: 'cardBox' }));
            };
            patient.set(Card, Patient);
            return Patient;
        };
        const isMenu = new WeakMap();   // component -> whether it makes the buttons
        const Menu = ({ type, props }) => {
            const [ready, setReady] = React.useState(needsAll);
            const ref = React.useRef(null);
            const held = React.useRef(null);
            React.useLayoutEffect(() => {
                if (ready) {
                    // Add-ons put their own buttons into it
                    if (held.current?.isConnected) window.proteusAdded?.(held.current);
                    held.current = null;
                    return;
                }
                const card = held.current = ref.current.closest('.card');
                if (!card) return setReady(true);
                menus.set(card, () => setReady(true));
                menuWatcher.observe(card);
                return () => dropMenu(card);
            }, [ready]);
            return ready ? React.createElement(type, props) : React.createElement('div', { ref, className: 'cardOverlayContainer' });
        };
        // Until a picture is there, a blurred one is calculated in its place. That takes longer than to
        // show a picture out of the cache, so it only happens if there is something to wait for.
        const Blur = ({ type, props }) => {
            const [late, setLate] = React.useState(false);
            React.useEffect(() => {
                const timer = setTimeout(() => setLate(true), 150);
                return () => clearTimeout(timer);
            }, []);
            return late ? React.createElement(type, props) : null;
        };
        // A poster is known by what it gets: a film and the options of its list
        const { jsx } = runtime;
        runtime.jsx = function (type, props, key) {
            if (key !== undefined && typeof type === 'function' && props?.item?.Id && props.cardOptions && !props.children) {
                return jsx(patientOf(type), props, key);
            }
            if (typeof type === 'function' && props?.item?.Id && props.cardOptions && 'action' in props) {
                if (!isMenu.has(type)) isMenu.set(type, Function.prototype.toString.call(type).includes('cardOverlayContainer'));
                if (isMenu.get(type)) return jsx(Menu, { type, props }, key);
            }
            if (typeof props?.hash === 'string' && type?.defaultProps?.resolutionX) return jsx(Blur, { type, props }, key);
            if (typeof props?.src === 'string' && props.src.includes('quality=96')) {
                const src = light(props.src);
                learn(src);
                // A picture that is there already doesn't have to wait until its frame is seen
                const picture = kept.get(src);
                return jsx(type, picture?.complete && picture.naturalWidth ? { ...props, src, visibleByDefault: true } : { ...props, src }, key);
            }
            return jsx.apply(this, arguments);
        };
    };

    // ---- Long rows ----

    // The search builds up to 800 posters for each of its rows, in one go, and a row shows ten of them. So the others
    // come when somebody gets to the row, with the pointer, the wheel, a finger or the keyboard: always two widths ahead.
    const IN_ROW = Math.max(16, Math.ceil(screen.width / 100)), MORE = 16;
    const rests = new WeakMap();    // row -> what builds the rest of it
    const patientRows = api => {
        const { buildCards } = api;
        api.buildCards = function (items, options) {
            const box = options?.itemsContainer, frame = box?.parentElement?.closest('[is="emby-scroller"]');
            if (!frame || !box.matches('.scrollSlider') || !(items?.length > IN_ROW + MORE) || options.rows || options.indexBy || needsAll()) {
                if (box) rests.delete(box);
                return buildCards.call(this, items, options);
            }
            const row = box.closest('.verticalSection') ?? box;
            buildCards.call(this, items.slice(0, IN_ROW), options);
            let next = IN_ROW, isOn = false;
            const build = () => {
                const place = document.createElement('div');
                // It only builds in something that is in the page
                place.hidden = true;
                box.after(place);
                buildCards.call(this, items.slice(next, next += MORE), { ...options, itemsContainer: place, parentContainer: null, autoFocus: false });
                box.append(...place.childNodes);
                place.remove();
                // The row knows its width from before
                frame.scroller?.reload();
            };
            const atEnd = new IntersectionObserver(entries => {
                if (!entries.some(entry => entry.isIntersecting)) return;
                atEnd.disconnect();
                if (rests.get(box) !== start || !box.isConnected) return;
                build();
                if (next < items.length) atEnd.observe(box.lastElementChild);
                else rests.delete(box);
            }, { root: frame, rootMargin: '0px 200%' });
            const start = () => {
                if (isOn || rests.get(box) !== start || !box.lastElementChild) return;
                isOn = true;
                atEnd.observe(box.lastElementChild);
            };
            rests.set(box, start);
            row.addEventListener('pointerenter', start, { once: true, passive: true });
            for (const name of ['pointerdown', 'focusin', 'scroll']) row.addEventListener(name, start, { once: true, passive: true, capture: true });
        };
    };
    const seen = new WeakSet();
    const lookForRows = modules => {
        for (const [id, module] of Object.entries(modules ?? {})) {
            if (seen.has(module) || !Function.prototype.toString.call(module).includes('cardBuilderHtml')) continue;
            modules[id] = function (own, exports, ...rest) {
                module.call(this, own, exports, ...rest);
                const api = Object.values(own.exports ?? exports).find(value => value?.buildCards && value.getCardsHtml);
                if (api) patientRows(api);
            };
            seen.add(modules[id]);
        }
    };

    // React is somewhere in the web app under a number. If a new version hides it or builds posters
    // in another way, they are built as always.
    const findReact = load => {
        let react, runtime;
        for (const [id, module] of Object.entries(load.m)) {
            const source = Function.prototype.toString.call(module);
            if (source.length > 12000) continue;
            if (!runtime && /\.jsx\s*=/.test(source) && /\.jsxs\s*=/.test(source)) runtime = id;
            else if (!react && /\.useState\s*=/.test(source) && /\.useLayoutEffect\s*=/.test(source)) react = id;
            if (react && runtime) return [load(react), load(runtime)];
        }
        return [];
    };
    document.addEventListener('DOMContentLoaded', () => {
        if (!window.webpackChunk) return;
        try {
            let load;
            window.webpackChunk.push([['proteus-cards'], {}, r => { load = r; }]);
            // Most parts of the web app come later
            lookForRows(load?.m);
            const { push } = window.webpackChunk;
            window.webpackChunk.push = function (part) {
                try { lookForRows(part[1]); } catch (e) { console.warn('proteusCards:', e); }
                return push.apply(this, arguments);
            };
            const [React, runtime] = load?.m ? findReact(load) : [];
            if (React?.useState && React.useLayoutEffect && runtime?.jsx) install(React, runtime);
            else console.warn('proteusCards: posters are built as always');
        } catch (e) {
            console.warn('proteusCards:', e);
        }
    }, { once: true });

    // ---- More at the end of a library ----

    // The add-on that does this builds all of its hundred posters in one go as well. It gets places
    // instead, which are filled like the others.
    let batch = null;
    const patientBuilder = builder => {
        const { buildCard } = builder;
        builder.buildCard = function (item, ...rest) {
            if (!batch) {
                const own = batch = { many: isFrom(/\/infiniteScroll\.js/), places: [] };
                queueMicrotask(() => {
                    batch = null;
                    const parent = own.places[0]?.[0].parentNode;
                    if (!parent) return;
                    giveSize(parent);
                    for (const [place, make] of own.places) {
                        waiting.set(place, make);
                        watcher.observe(place);
                    }
                    goOn();
                    bring(own.places.map(([, , item]) => item.ImageTags?.Primary && `${window.ApiClient.serverAddress()}/Items/${item.Id}/Images/Primary?fillHeight=446&fillWidth=297&quality=90&tag=${item.ImageTags.Primary}`));
                });
            }
            if (!batch.many || !item?.Id) return buildCard.call(this, item, ...rest);
            const place = document.createElement('div');
            place.className = 'card';
            place.dataset.id = item.Id;
            place.dataset.proteusSoon = '';
            place.innerHTML = '<div class="cardBox"></div>';
            batch.places.push([place, () => {
                const parent = place.parentNode;
                if (!parent) return;
                const card = buildCard.call(this, item, ...rest);
                if (place.dataset.index) card.dataset.index = place.dataset.index;
                place.replaceWith(card);
                handOver({ place, parent }, item.Id);
                builder.registerLazyImagesIn?.(card);
                built();
            }, item]);
            return place;
        };
        // The home page adds its rows by the two dozen, and asks what is in them when the last one is
        // there. A few at a time, the first rows get their posters while the others are still to come.
        const { renderProgressiveSections } = builder;
        if (renderProgressiveSections) builder.renderProgressiveSections = async function (container, sections, options) {
            for (let i = 0; i < sections.length; i += ROWS_AT_ONCE) {
                await renderProgressiveSections.call(this, container, sections.slice(i, i + ROWS_AT_ONCE), options);
            }
        };
        return builder;
    };
    const ROWS_AT_ONCE = 4;
    const isFrom = pattern => pattern.test(new Error().stack || '');
    let builder;
    Object.defineProperty(window, 'cardBuilder', {
        configurable: true, enumerable: true,
        get: () => builder,
        set: value => { builder = value?.buildCard ? patientBuilder(value) : value; }
    });

    // Whoever wants to know how far the page is asks the browser to lay it out, with each step. Every
    // now and then is enough. It also has to be more than what these scripts wait for after the last
    // step (100 and 200 ms), or they would never get to it while the page moves.
    const STEP = 220;
    const { addEventListener: listen, removeEventListener: stopListening } = window;
    const patients = new WeakMap();
    // These load more shortly before the end of the page. That is too late, so for them the page ends
    // some windows earlier: the next hundred of a library, and the next rows of the home page. The home
    // page already keeps one and a half windows itself, and builds 15 rows at once, which takes a
    // third of a second. So not much earlier, or they come while somebody is still near the top.
    const EARLY = [[/\/infiniteScroll\.js/, 2], [/\/homeScreen\d*\.js/, 1]];
    const patientHandler = (handler, windows) => {
        let last = -STEP, timer = 0;
        const call = e => {
            last = performance.now();
            if (!windows) return handler.call(window, e);
            const { setTimeout } = window;
            window.setTimeout = (work, ...rest) => setTimeout(() => sooner(work, windows), ...rest);
            try { sooner(() => handler.call(window, e), windows); } finally { window.setTimeout = setTimeout; }
        };
        // (and right after a picture was drawn, the answer costs nothing)
        const soon = e => window.proteusCalm(handler, () => { timer = 0; call(e); });
        return e => {
            if (timer) return;
            const rest = last + STEP - performance.now();
            timer = rest > 0 ? setTimeout(soon, rest, e) : -1;
            if (timer < 0) soon(e);
        };
    };
    const sooner = (work, windows) => {
        const root = document.documentElement, height = root.scrollHeight;
        Object.defineProperty(root, 'scrollHeight', { configurable: true, value: height - windows * innerHeight });
        try { work(); } finally { delete root.scrollHeight; }
    };
    window.addEventListener = function addEventListener(type, handler, options) {
        if (type === 'scroll' && typeof handler === 'function' && !(options === true || options?.capture)) {
            const from = window.proteusCaller(addEventListener);
            const isAddOn = /https?:|JavaScriptInjector\//.test(from) && !/\/web\/[^\s:?]+\.js/.test(from);
            if (isAddOn || /mui\.material/.test(from)) {
                if (!patients.has(handler)) patients.set(handler, patientHandler(handler, EARLY.find(([script]) => script.test(from))?.[1]));
                handler = patients.get(handler);
            }
        }
        return listen.call(this ?? window, type, handler, options);
    };
    window.removeEventListener = function (type, handler, options) {
        return stopListening.call(this ?? window, type, type === 'scroll' && patients.get(handler) || handler, options);
    };

    // ---- Long rows ----

    // A row shows eight posters, but some have hundreds, like the one with all film studios. Laying out
    // 324 of them took a quarter of a second in one go. The box of a poster far to the right stays
    // out until the pointer or the focus is in its row. From then on, those within reach of the next
    // step are always there. A screen reader gets all of them at once.
    const rowSheet = new CSSStyleSheet();
    rowSheet.replaceSync('.layout-desktop:not(.proteusReader) .scrollSlider > .card:nth-child(n + 13):not(.proteusNear) > .cardBox { display: none !important; }');
    document.adoptedStyleSheets.push(rowSheet);
    const reach = new NativeObserver(entries => {
        for (const { target, isIntersecting } of entries) {
            if (!isIntersecting) continue;
            target.classList.add('proteusNear');
            reach.unobserve(target);
        }
    }, { rootMargin: '0px 200%' });
    const opened = new WeakMap();   // row -> its last poster at that time
    const openRow = e => {
        const row = e.target.closest?.('.verticalSection')?.querySelector('.scrollSlider') || e.target.closest?.('.scrollSlider');
        if (!row || opened.get(row) === row.lastElementChild) return;
        opened.set(row, row.lastElementChild);
        for (const card of row.querySelectorAll(':scope > .card:nth-child(n + 13):not(.proteusNear)')) reach.observe(card);
    };
    for (const type of ['pointerover', 'focusin']) document.addEventListener(type, openRow, { capture: true, passive: true });
    window.apiPromise?.then?.(api => {
        const reader = isThere => {
            document.documentElement.classList.toggle('proteusReader', isThere);
            lookForAll();
        };
        api.system.screenReaderActive?.(reader);
        api.system.screenReaderChanged?.connect(reader);
    });

    // ---- The next pictures and rows ----

    // The web app asks for a poster when it is 100 pixels away from the window, add-ons when it is
    // half a window away, so whoever scrolls sees empty frames. What is seen still loads in just
    // that way. Once the page is quiet, the next windows follow, a few at a time: more of them would
    // hold up those in sight on a slow connection. And while the page moves, what is next in that
    // direction starts at once.
    const KINDS = [
        // Posters of a library. The loader hangs a function on each frame.
        { is: (o, callback) => !o.root && o.threshold === undefined && /^\d+px$/.test(o.rootMargin), can: e => typeof e.onVisible === 'function', load: e => e.onVisible(), ahead: 500, moving: 200 },
        // Posters and pictures of the add-on that builds the home page, and its rows
        { is: (o, callback) => o.rootMargin === '50%' && callback.includes('startLazyImageLoad') || callback.includes('handleLazyImageIntersection'), ahead: 300, moving: 200 },
        { is: (o, callback) => callback.includes('sectionEnhancePending'), ahead: 250, moving: 350, isRow: true }
    ];
    const TOGETHER = 6;         // pictures on their way while the page is quiet
    const PER_PICTURE = 6;      // that start with one picture of the window while it moves
    const ROWS_PER_PICTURE = 2;
    const TOO_LONG = 3000;

    // Rows that turned out to be very long: building the one with 324 film studios takes 0.2 seconds.
    // They are only prepared while the page rests. Kept for the next start.
    const LONG_ROW = 60;
    const longRows = new Set();
    try { JSON.parse(localStorage.getItem('proteusLongRows') || '[]').forEach(id => longRows.add(id)); } catch { /* only costs a pause */ }
    const nameOfRow = row => row.getAttribute('data-section-id');
    const findLongRows = () => {
        const before = longRows.size;
        for (const card of document.querySelectorAll(`.page:not(.hide) .itemsContainer > .card:nth-child(${LONG_ROW})`)) {
            const row = card.closest('[data-section-id]');
            if (row) longRows.add(nameOfRow(row));
        }
        if (longRows.size === before) return;
        try { localStorage.setItem('proteusLongRows', JSON.stringify([...longRows].slice(-40))); } catch { /* full */ }
    };

    const next = new Map();     // place of a poster or a row -> what loads it
    let loading = 0, isAsked = false;
    const follow = target => {
        const parent = target.isConnected && target.parentNode;
        const { start, isRow } = next.get(target);
        next.delete(target);
        if (!parent) return;
        loading++;
        let done = () => {
            clearTimeout(timer);
            done = () => {};
            loading--;
            if (next.size) goAhead();
        };
        const timer = setTimeout(() => done(), isRow ? 150 : TOO_LONG);
        start();
        if (isRow) return;
        // The picture takes the place of its frame
        requestAnimationFrame(() => {
            const picture = parent.isConnected && parent.querySelector('img');
            if (!picture || picture.complete) return done();
            picture.addEventListener('load', () => done(), { once: true });
            picture.addEventListener('error', () => done(), { once: true });
        });
    };
    // Rows wait until the page has come to rest for good: they are the most work of all.
    const REST = 5000;
    let pageSince = 0, rowTimer = 0;
    document.addEventListener('viewshow', () => { pageSince = performance.now(); });
    const loadNext = whenQuiet(() => {
        const pause = pageSince + REST - performance.now();
        for (const [target, { quiet, isRow }] of next) {
            if (loading >= TOGETHER) return;
            if (isRow && pause > 0) {
                rowTimer ||= setTimeout(() => { rowTimer = 0; if (next.size) goAhead(); }, pause);
                continue;
            }
            // (the rows above it may have come in since it was noticed)
            if (target.getBoundingClientRect().top - innerHeight < quiet * innerHeight / 100) follow(target);
        }
    });
    // The nearest ones in the direction of the page. Asking for a place, even for how far the page is
    // scrolled, can make the browser lay out the page once more, up to 29 ms. It tells both by itself
    // right after it did that anyway: here for the page, and below for what comes into reach.
    let scrolled = 0, down = true;
    const loadMoving = scrollTop => {
        if (scrollTop !== scrolled) down = scrollTop > scrolled;
        scrolled = scrollTop;
        // A row first has to ask the server what is in it, so it doesn't wait behind the posters
        const posters = [], rows = [];
        for (const [target, one] of next) {
            const { reach, isRow, top, bottom } = one;
            one.from ??= scrollTop;     // (the page had been scrolled this far when the place was told)
            const far = down ? top + one.from - scrollTop - innerHeight : scrollTop - one.from - bottom;
            if (isRow && longRows.has(nameOfRow(target))) continue;
            if (far < reach * innerHeight / 100 && far > -innerHeight) (isRow ? rows : posters).push([far, target]);
        }
        const nearest = (list, count) => list.sort((a, b) => a[0] - b[0]).slice(0, count);
        for (const [, target] of [...nearest(rows, ROWS_PER_PICTURE), ...nearest(posters, PER_PICTURE)]) follow(target);
        if ((rows.length > ROWS_PER_PICTURE || posters.length > PER_PICTURE) && isMoving()) goAhead();
    };
    const pagePlace = new NativeObserver(entries => {
        pagePlace.disconnect();
        isAsked = false;
        loadMoving(-entries.at(-1).boundingClientRect.top);
    });
    const goAhead = () => {
        if (!isMoving()) return loadNext();
        if (isAsked) return;
        isAsked = true;
        pagePlace.observe(document.documentElement);
    };
    document.addEventListener('scroll', e => {
        if (e.target !== document) return;
        movedAt = performance.now();
        if (next.size) goAhead();
    }, { capture: true, passive: true });

    // A row that was asked for comes whenever the server has answered, also in the middle of a movement.
    // The add-on builds it in the next picture of the window. If no empty row is near, that can wait
    // until the finger has rested for a second.
    const isEmptyNear = () => {
        // (by its class, the browser finds them at once. Any other way, it goes through the whole page.)
        const rows = new Set();
        for (const name of ['skeleton-card', 'skeleton-spotlight-item']) for (const e of document.getElementsByClassName(name)) rows.add(e.closest('.verticalSection'));
        return [...rows].some(row => {
            if (!row?.closest('.page') || row.closest('.page.hide')) return false;
            const { top, bottom } = row.getBoundingClientRect();
            return bottom > -innerHeight && top < 2.2 * innerHeight;
        });
    };
    // Even then, all posters of a row at once take up to 90 ms, several pictures of the window. So the
    // ones that can be seen come first. The others follow a few at a time as soon as the page rests, or
    // a window of them when somebody turns to the row. The add-on makes them in a loop over what the server has
    // sent, into a fragment that it puts in place afterwards. The loop is the only thing that changes.
    const FEW = 3;
    const unfinished = new Map();     // row -> makes its next posters, and tells whether there are more
    const inParts = work => {
        const { forEach } = Array.prototype, { createDocumentFragment } = document;
        let fragment = null;
        document.createDocumentFragment = function () { return fragment = createDocumentFragment.call(this); };
        // eslint-disable-next-line no-extend-native
        Array.prototype.forEach = function (make, self) {
            const into = fragment, all = this;
            if (all.length < 12 || !into || into.childNodes.length || make.length !== 2 || !Function.prototype.toString.call(make).includes('fragment.appendChild(card)')) return forEach.call(all, make, self);
            make(all[0], 0, all);
            const first = into.firstElementChild;
            if (!first) return forEach.call(all.slice(1), (item, i) => make(item, i + 1, all));
            // 120 pixels is less than any poster is wide, but wide ones are known by their class
            const seen = Math.ceil(innerWidth / (/backdrop|thumb|banner/i.test(first.className) ? 240 : 150)) + 1;
            let at = 1;
            const go = count => { for (const end = Math.min(all.length, at + count); at < end; at++) make(all[at], at, all); return at < all.length; };
            if (!go(seen - 1)) return;
            queueMicrotask(() => {
                const row = first.parentElement, section = row?.closest('.verticalSection');
                if (!section) return;       // the add-on has thrown it away already
                unfinished.set(row, count => {
                    if (!row.isConnected || first.parentElement !== row) return false;
                    const more = go(count);
                    row.append(into);
                    window.cardBuilder.registerLazyImagesIn(row);
                    if (!more) {
                        window.cardBuilder.ensureCardBorders(section);
                        window.cardBuilder.invalidateScrollerMetrics(row.closest('.emby-scroller'));
                    }
                    return more;
                });
                makeRest();
            });
        };
        try {
            work();
        } finally {
            // eslint-disable-next-line no-extend-native
            Array.prototype.forEach = forEach;
            delete document.createDocumentFragment;
        }
    };
    const makeRest = whenQuiet(() => {
        const [row, make] = unfinished.entries().next().value ?? [];
        if (!row) return;
        const start = performance.now();
        while (performance.now() - start < SLICE / 2) if (!make(FEW)) { unfinished.delete(row); break; }
        if (unfinished.size) makeRest();
    });
    const makeMore = e => {
        if (!unfinished.size) return;
        const section = e.target.closest?.('.verticalSection');
        for (const [row, make] of unfinished) {
            if (!section?.contains(row)) continue;
            if (!make(14)) unfinished.delete(row);
        }
    };
    // Its arrows, a finger that moves it sideways, and the keys
    document.addEventListener('pointerdown', makeMore, { capture: true, passive: true });
    document.addEventListener('focusin', makeMore, { capture: true, passive: true });
    document.addEventListener('scroll', e => e.target !== document && makeMore(e), { capture: true, passive: true });

    const nativeFrame = window.requestAnimationFrame;
    const buildRow = callback => {
        const build = () => nativeFrame.call(window, time => { inParts(() => callback(time)); setTimeout(findLongRows); });
        if (performance.now() - movedAt >= 1000) build();
        else window.proteusCalm(callback, () => isEmptyNear() ? build() : setTimeout(buildRow, 100, callback));
    };
    window.requestAnimationFrame = function requestAnimationFrame(callback) {
        if (callback?.name !== 'drain' || !Function.prototype.toString.call(callback).includes('enhanceFifoQueue')) return nativeFrame.call(window, callback);
        buildRow(callback);
        return 0;
    };

    window.IntersectionObserver = class IntersectionObserver extends NativeObserver {
        #ahead;
        #isAddOn = false;
        constructor(callback, options) {
            const source = options && !options.root && typeof callback === 'function' ? Function.prototype.toString.call(callback) + callback.name : '';
            const kind = source && KINDS.find(k => k.is(options, source));
            super(!kind || kind.isRow ? callback : (entries, observer) => {
                const now = entries.filter(e => e.isIntersecting).length;
                if (now && !inSight) inSightSince = performance.now();
                inSight += now;
                callback.call(observer, entries, observer);
            }, options);
            if (!kind) return;
            this.#isAddOn = !kind.load && !kind.isRow;
            const { can = () => true, load = target => callback.call(this, [{ target, isIntersecting: true, intersectionRatio: 1 }], this) } = kind;
            this.#ahead = new NativeObserver(entries => {
                for (const { target, isIntersecting, boundingClientRect: { top, bottom } } of entries) {
                    if (!isIntersecting || !can(target)) next.delete(target);
                    else next.set(target, { start: () => load(target), quiet: kind.ahead, reach: kind.moving, isRow: kind.isRow, top, bottom });
                }
                if (next.size) goAhead();
            }, { rootMargin: `${kind.moving}% 50% ${Math.max(kind.ahead, kind.moving)}% 50%` });
        }
        observe(target) {
            if (this.#isAddOn && target.dataset.src) target.dataset.src = light(target.dataset.src);
            super.observe(target);
            this.#ahead?.observe(target);
        }
        unobserve(target) {
            super.unobserve(target);
            this.#ahead?.unobserve(target);
            next.delete(target);
        }
        disconnect() {
            super.disconnect();
            this.#ahead?.disconnect();
        }
    };
})();
