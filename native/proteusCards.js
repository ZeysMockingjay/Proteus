// Shows a library after its first posters are built, and loads the next ones before you get there.
//
// The web app builds all posters of a library page in one go. With 100 of them, the page stands
// still for half a second or more, and nothing is seen until the last one is done. Here, the
// posters that fit into the window come first, and an empty place of the same size waits for
// each of the others. Those are built in small parts while the page has nothing else to do, the
// nearest ones first. A moment later the page is exactly what the web app would have built.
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
    let quietFrom = 0;
    const busyFor = time => () => { quietFrom = Math.max(quietFrom, performance.now() + time); };
    for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, busyFor(AFTER_INPUT), { capture: true, passive: true });
    document.addEventListener('scroll', busyFor(AFTER_SCROLL), { capture: true, passive: true });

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

    // ---- Posters, bit by bit ----

    const AT_ONCE = 12;         // when they are about to be seen
    const AT_LEAST = 12;        // built right away, however small the window is

    let size = { width: 180, height: 320 };     // of one poster, until one was measured
    const claimed = new WeakMap();              // the options of a list -> how many it has so far
    const mayBuildNow = list => {
        const count = claimed.get(list) || 0;
        claimed.set(list, count + 1);
        const fit = Math.max(1, Math.floor(innerWidth / size.width)) * Math.ceil(innerHeight / size.height);
        return count < Math.max(AT_LEAST, fit);
    };

    const waiting = new Map();  // place -> what builds its poster, in the order of the page
    const near = new Set();
    let part = 2;               // how many fit into one slice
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
        const each = (performance.now() - running.start) / running.count;
        part = Math.max(1, Math.min(8, Math.floor(SLICE / Math.max(each, 0.1))));
        running = null;
    };
    const buildRest = whenQuiet(() => build(waiting, part));
    const goOn = () => {
        if (near.size) {
            nextPicture ||= requestAnimationFrame(() => {
                nextPicture = 0;
                build(near, AT_ONCE);
            });
        } else if (waiting.size) {
            buildRest();
        }
    };

    const NativeObserver = window.IntersectionObserver;
    const watcher = new NativeObserver(entries => {
        for (const { target, isIntersecting } of entries) {
            if (isIntersecting && waiting.has(target)) {
                if (!target.dataset.proteusSoon) giveSize(target.parentNode);
                near.add(target);
            } else {
                near.delete(target);
            }
        }
        goOn();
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

    const install = (React, runtime) => {
        const patient = new WeakMap();  // what the web app builds a poster with -> the patient version
        const patientOf = Card => {
            let Patient = patient.get(Card);
            if (Patient) return Patient;
            Patient = props => {
                const [ready, setReady] = React.useState(() => mayBuildNow(props.cardOptions));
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
        // A poster is known by what it gets: a film and the options of its list
        const { jsx } = runtime;
        runtime.jsx = function (type, props, key) {
            if (key !== undefined && typeof type === 'function' && props?.item?.Id && props.cardOptions && !props.children) {
                return jsx(patientOf(type), props, key);
            }
            return jsx.apply(this, arguments);
        };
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
            const [React, runtime] = load?.m ? findReact(load) : [];
            if (React?.useState && React.useLayoutEffect && runtime?.jsx) install(React, runtime);
            else console.warn('proteusCards: posters are built as always');
        } catch (e) {
            console.warn('proteusCards:', e);
        }
    }, { once: true });

    // ---- The next posters ----

    // The web app asks for a poster when it is 100 pixels away from the window, so whoever
    // scrolls sees empty frames. What is seen still loads in just that way. But once the page is
    // quiet, the posters of the next three windows follow, two at a time. On a slow connection,
    // more of them would hold up those in sight.
    const AHEAD = '50% 0px 300% 0px';
    const TOGETHER = 2;
    const TOO_LONG = 3000;
    const isPosterLoader = o => !!o && !o.root && o.threshold === undefined && /^\d+px$/.test(o.rootMargin);

    const next = new Map();     // place of a poster -> what loads it
    let loading = 0;
    const loadNext = whenQuiet(() => {
        for (const [target, start] of next) {
            if (loading >= TOGETHER) return;
            next.delete(target);
            const parent = target.isConnected && target.parentNode;
            if (!parent) continue;
            loading++;
            let done = () => {
                clearTimeout(timer);
                done = () => {};
                loading--;
                if (next.size) loadNext();
            };
            const timer = setTimeout(() => done(), TOO_LONG);
            start();
            // The picture takes the place of its frame
            requestAnimationFrame(() => {
                const picture = parent.isConnected && parent.querySelector('img');
                if (!picture || picture.complete) return done();
                picture.addEventListener('load', () => done(), { once: true });
                picture.addEventListener('error', () => done(), { once: true });
            });
        }
    });

    window.IntersectionObserver = class IntersectionObserver extends NativeObserver {
        #ahead;
        constructor(callback, options) {
            super(callback, options);
            if (!isPosterLoader(options)) return;
            this.#ahead = new NativeObserver(entries => {
                for (const entry of entries) {
                    // The loader hangs this function on each frame. Anything else that is watched in
                    // the same way belongs to an add-on and is left alone.
                    const { target } = entry;
                    if (entry.isIntersecting && typeof target.onVisible === 'function') next.set(target, () => target.onVisible());
                    else next.delete(target);
                }
                if (next.size) loadNext();
            }, { rootMargin: AHEAD });
        }
        observe(target) {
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
