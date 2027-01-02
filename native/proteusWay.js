// Tells the other scripts when the web app goes to another page.
//
// A click on a link changes the address with history.pushState(), and the browser reports that to nobody:
// "hashchange" and "popstate" only come for the way back, or when a script sets the address. Whatever
// has to happen as soon as somebody goes on listens to "proteusway" instead. It comes for each of these
// ways, once, before the web app starts to build the page.
(() => {
    // The address of what called this function, to recognise add-ons. Only this one step: for each step in a
    // list of calls, the browser reads the whole script it is in once more. For Proteus, that is 20 ms of the start.
    let isLoading = true;       // until then, it can only be one of these scripts
    queueMicrotask(() => { isLoading = false; });
    window.proteusCaller = called => {
        if (isLoading) return '';
        const { stackTraceLimit } = Error, note = {};
        Error.stackTraceLimit = 1;
        Error.captureStackTrace(note, called);
        Error.stackTraceLimit = stackTraceLimit;
        return String(note.stack).split('\n')[1] || '';
    };

    // On a screen with more than 60 pictures a second, the browser has no clock any more (see main.cpp). A script that
    // asks for picture after picture would get up to a thousand a second then. So all that ask for the next picture
    // get it together, and not before the screen can show another one. The first one after a break comes at once.
    const length = 1000 / window.proteusRate;
    if (length) {
        const draws = window.requestAnimationFrame.bind(window), none = new Map();
        let asked = new Map(), now = none, number = 0, due = 0, isComing = false;
        const draw = time => {
            const at = performance.now();
            due = due + length > at ? due + length : at + length;
            now = asked;
            asked = new Map();
            isComing = false;
            for (const work of now.values()) try { work(time); } catch (e) { reportError(e); }
            now = none;
        };
        const come = () => draws(draw);
        window.requestAnimationFrame = function requestAnimationFrame(work) {
            if (typeof work !== 'function') return draws(work);      // for its message
            asked.set(++number, work);
            if (isComing) return number;
            isComing = true;
            const wait = Math.floor(due - performance.now());
            if (wait > 0) setTimeout(come, wait);
            else come();
            return number;
        };
        window.cancelAnimationFrame = function cancelAnimationFrame(id) {
            asked.delete(id);
            now.delete(id);
        };

        // An animation that never ends, such as a loading circle, would keep three processor cores busy for as long as
        // it is there. So those stand still for the browser, and are moved on from here. All others are over in a
        // moment, and run as they are. Each move makes the browser work out the page, which takes long while that is
        // being built, so what nobody sees is not moved: the circle of the web app has 17 of them, and is mostly hidden.
        const endless = new Map();
        let lookedAt = 0;
        const moveOn = () => {
            const time = performance.now(), isTime = time - lookedAt > 240;
            if (isTime) lookedAt = time;
            let seen = 0;
            for (const [animation, its] of endless) {
                const target = animation.effect?.target;
                if (animation.playState !== 'paused' || !target?.isConnected) {
                    endless.delete(animation);
                    continue;
                }
                if (isTime) its.isSeen = target.checkVisibility({ opacityProperty: true, visibilityProperty: true });
                if (!its.isSeen) continue;
                seen++;
                animation.currentTime = (time - its.start) * animation.playbackRate;
            }
            if (endless.size) setTimeout(moveOn, !seen ? 250 : seen > 4 ? 32 : 15);
        };
        document.addEventListener('animationstart', e => {
            for (const animation of e.target.getAnimations({ subtree: !!e.pseudoElement })) {
                if (animation.playState !== 'running' || endless.has(animation) || animation.effect?.getTiming().iterations !== Infinity) continue;
                const { currentTime, playbackRate } = animation;
                animation.pause();
                if (!endless.size) setTimeout(moveOn);
                endless.set(animation, { start: performance.now() - currentTime / (playbackRate || 1), isSeen: false });
                lookedAt = 0;
            }
        }, { capture: true, passive: true });
    }

    if (window !== window.top) return;
    if (/^https?:$/.test(location.protocol)) console.warn('proteus:page');       // read by webview.qml: the server has answered
    let before = location.hash;
    const pageOf = hash => hash.replace(/^#[/]?/, '').split('?')[0];
    const idOf = hash => /[?&](?:id|topParentId|parentId)=([0-9a-f-]+)/i.exec(hash)?.[1];
    const tell = isLink => {
        const from = before, to = location.hash;
        if (from === to) return;
        before = to;
        // Sorting a list or typing into the search changes the address too, but the page stays
        const isNew = pageOf(from) !== pageOf(to) || idOf(from) !== idOf(to);
        window.dispatchEvent(new CustomEvent('proteusway', { detail: { from, to, isNew, isLink: isLink === true } }));
    };
    for (const name of ['pushState', 'replaceState']) {
        const change = history[name];
        history[name] = function () {
            const result = change.apply(this, arguments);
            tell(true);
            return result;
        };
    }
    for (const name of ['popstate', 'hashchange']) window.addEventListener(name, tell, true);

    // How far each page in the history was scrolled. The browser goes there by itself on the way back, but not if
    // the page comes a moment later, as with the quick copies.
    const spots = new Map();
    const here = () => window.navigation?.currentEntry?.key;
    window.addEventListener('scroll', () => {
        const key = here();
        // (to ask for it in the middle of scrolling makes the browser work out the whole page, 16 ms each time)
        window.proteusCalm('spot', () => {
            if (here() !== key) return;
            spots.delete(key);
            spots.set(key, window.scrollY);
            if (spots.size > 60) spots.delete(spots.keys().next().value);
        });
    }, { passive: true });
    window.proteusSpot = () => spots.get(here()) ?? 0;

    // To measure something in the middle of a change makes the browser work out the whole page on the spot, and
    // again after the next change. Right after a picture was drawn, all of it is known. So whatever can wait for
    // that is done there, once, however often it was asked for. Nothing is drawn while the window is hidden.
    const waiting = new Map();
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
        const all = [...waiting.values()];
        waiting.clear();
        for (const work of all) try { work(); } catch (e) { console.error(e); }
    };
    window.proteusCalm = (key, work) => {
        const isFirst = !waiting.size;
        waiting.set(key, work);
        if (!isFirst) return;
        let isSent = false;
        const send = () => {
            if (isSent) return;
            isSent = true;
            channel.port2.postMessage(0);
        };
        requestAnimationFrame(send);
        setTimeout(send, 250);
    };

    // Where something is on the screen, for the light that follows the pointer. It is measured in such a moment
    // and holds for a while, or until something scrolls. Nothing is known yet at the first time.
    const boxes = new WeakMap(), wanted = new Set();
    let movedAt = 0;
    const onMoved = () => { movedAt = performance.now(); };
    window.addEventListener('scroll', onMoved, { capture: true, passive: true });
    window.addEventListener('resize', onMoved, { passive: true });
    window.proteusBox = element => {
        const known = boxes.get(element), isKnown = known?.time > movedAt;
        if (!isKnown || performance.now() - known.time > 300) {
            wanted.add(element);
            window.proteusCalm('boxes', () => {
                const time = performance.now();
                for (const one of wanted) boxes.set(one, { box: one.getBoundingClientRect(), time });
                wanted.clear();
            });
        }
        return isKnown ? known.box : undefined;
    };

    // Whether the pointer stays where it is, or is on its way to something else. A wide poster is below it for a fifth
    // of a second even then, and everything that gets ready for it would be for nothing.
    const QUICK = 0.6;          // pixels in a millisecond
    let spot = [0, 0, 0], speed = 0;
    document.addEventListener('pointermove', e => {
        const time = e.timeStamp - spot[2];
        if (time < 24) return;
        speed = Math.hypot(e.clientX - spot[0], e.clientY - spot[1]) / time;
        spot = [e.clientX, e.clientY, e.timeStamp];
    }, { capture: true, passive: true });
    const isPassing = () => speed > QUICK && performance.now() - spot[2] < 60;
    // Does something after this time, but not before the pointer has slowed down. Returns what calls it off.
    window.proteusSlowly = (work, time) => {
        let timer = 0;
        const look = () => { if (isPassing()) timer = setTimeout(look, 30); else work(); };
        timer = setTimeout(look, time);
        return () => clearTimeout(timer);
    };

    // A poster that the pointer stays on. Its buttons, and that it gets a little larger, are a lot of work for the
    // browser: each time, it builds them, finds a place for them and makes layers on the graphics chip, and takes all of it
    // away again. On the way across a page, or while the page moves below the pointer, nobody can see that.
    const REST = 60;
    let under = null, callOff = () => {};
    let pressed = null;
    const onRest = () => {
        if (under && under === pressed) return;
        const pause = movedAt + 2 * REST - performance.now();
        if (pause > 0) return callOff = window.proteusSlowly(onRest, pause);
        if (!under?.isConnected) return;
        document.dispatchEvent(new CustomEvent('proteusrest', { detail: under }));
        under.toggleAttribute('data-proteus-rest', true);
    };
    const onCard = card => {
        if (card === under) return;
        callOff();
        under?.removeAttribute('data-proteus-rest');
        under = card;
        if (card) callOff = window.proteusSlowly(onRest, REST);
    };
    document.addEventListener('pointerover', e => onCard(e.target.closest?.('.card') ?? null), { capture: true, passive: true });
    window.addEventListener('pointerout', e => { if (!e.relatedTarget) onCard(null); }, { passive: true });    // out of the window

    // A click needs the same thing below the pointer when the button goes down and when it comes up again. So whatever
    // a poster shows at that moment stays until then. Otherwise its buttons come in between, as the
    // poster gets the focus, and a quick click is lost.
    const letGo = () => {
        if (!pressed) return;
        const card = pressed;
        pressed = null;
        // (the click itself comes right after this)
        setTimeout(() => {
            if (card !== pressed) card.removeAttribute('data-proteus-press');
            if (card !== under || card === pressed || card.hasAttribute('data-proteus-rest')) return;
            callOff();
            callOff = window.proteusSlowly(onRest, REST);
        });
    };
    document.addEventListener('pointerdown', e => {
        letGo();
        const card = e.target.closest?.('.card');
        if (!card || card.hasAttribute('data-proteus-rest')) return;
        if (e.target.closest('.cardOverlayContainer')) return card.toggleAttribute('data-proteus-rest', under === card);
        pressed = card;
        card.toggleAttribute('data-proteus-press', true);
    }, { capture: true, passive: true });
    for (const name of ['pointerup', 'pointercancel']) window.addEventListener(name, letGo, { capture: true, passive: true });

    // A menu opens when the button goes down, as on the desktop. The web app waits until it comes up again, a tenth of a
    // second later. The click that belongs to it must not do the same once more.
    let opened = null;
    document.addEventListener('pointerdown', e => {
        opened = null;
        if (e.button || e.pointerType !== 'mouse' || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return;
        const button = e.target.closest?.('button.MuiButtonBase-root[aria-haspopup="true"]');
        if (!button || button.disabled || button.getAttribute('aria-expanded') === 'true') return;
        button.click();
        opened = button;
    }, { capture: true, passive: true });
    window.addEventListener('click', e => {
        if (!opened || !e.isTrusted) return;
        const button = opened;
        opened = null;
        if (!button.contains(e.target) && !e.target.contains(button)) return;
        e.stopImmediatePropagation();
        e.preventDefault();
    }, { capture: true });

    // In a library, the picture of a poster does nothing by itself. What opens the film is the layer with the buttons above
    // it, which isn't there yet for a quick click, or while the page is still being built. So that layer gets the click.
    let clicks = 0;
    const openCard = (card, e) => {
        const mine = clicks, until = performance.now() + 500;
        const give = () => {
            const layer = card.querySelector('.cardScalable .cardOverlayContainer.itemAction');
            layer?.dispatchEvent(new MouseEvent('click', e));
            return !!layer;
        };
        const later = () => { if (mine === clicks && card.isConnected && performance.now() < until && !give()) requestAnimationFrame(later); };
        if (give()) return true;
        requestAnimationFrame(later);
        return false;
    };
    window.addEventListener('click', e => {
        if (e.isTrusted) clicks++;
        const card = e.isTrusted && e.target.closest?.('.cardScalable')?.closest('.card');
        if (!card || e.target.closest('.itemAction, .itemSelectionPanel, a, button, input, label')) return;
        if (!openCard(card, e)) return;
        e.stopImmediatePropagation();
        e.preventDefault();
    }, { capture: true });

    // When a fresh list comes from the server while the button is down, the web app puts in a new poster for the same film.
    // What was pressed is gone then, and the browser sends no click at all. So the new one gets it.
    let down = null;
    document.addEventListener('pointerdown', e => {
        const card = e.target.closest?.('.card[data-id]');
        const isPlain = card && !e.button && e.pointerType === 'mouse' && !(e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) && !e.target.closest('button, input, label, .itemSelectionPanel');
        down = isPlain ? { what: e.target, id: card.dataset.id } : null;
    }, { capture: true, passive: true });
    window.addEventListener('pointerup', e => {
        const was = down, before = clicks, card = e.target.closest?.('.card[data-id]');
        down = null;
        if (!was || was.what.isConnected || card?.dataset.id !== was.id || e.target.closest('button, input, label')) return;
        setTimeout(() => {      // the click would come right after this
            if (clicks !== before || !e.target.isConnected) return;
            if (e.target.closest('.itemAction, a[href]')) e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: e.clientX, clientY: e.clientY }));
            else openCard(card, e);
        });
    }, { capture: true, passive: true });
})();
