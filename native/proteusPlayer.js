// Small things for the player, in every look:
//
// - The menus open above the bar with the controls, and do not cover the button they belong to.
// - The button for the audio track is always there, and the settings of the player lead to it.
//   Jellyfin only shows it for films with several tracks, so nobody finds it.
// - A click on the film stops it at once.
// - From there, the language that all films should start with can be chosen. Jellyfin has this in
//   the settings of the user, where a second switch turns it off again.
(() => {
    const GAP = 10;
    const LANGUAGES = 'proteusLanguage';
    const TRACKS = 'proteusAudio';

    const seen = (selector, root = document) => [...root.querySelectorAll(selector)].find(e => e.getClientRects().length);
    const bar = () => seen('.videoOsdBottom .osdControls');

    // The user and all languages. While a film is loaded, the server has little time for anything
    // else, so they are fetched on the page of the film already.
    let known = null;
    const know = () => {
        const id = ApiClient.getCurrentUserId();
        if (known?.id !== id) {
            const all = Promise.all([ApiClient.getUser(id), ApiClient.getCultures()]);
            const entry = known = { id, all };
            all.catch(() => { if (known === entry) known = null; });
        }
        return known.all;
    };
    document.addEventListener('viewshow', () => {
        if (/mypreferences/.test(location.hash)) known = null;
        else if (/\/details/.test(location.hash) && !known) setTimeout(() => requestIdleCallback(() => know().catch(() => null), { timeout: 3000 }), 1200);
    });
    const text = (node, name) => Object.assign(document.createElement('div'), { className: name, textContent: node });

    // Three letters, as in the file, to the name in the language of the app
    let names = null;
    const nameOf = code => {
        if (!code || code === 'und') return '';
        try {
            names ??= new Intl.DisplayNames([document.documentElement.lang || 'en'], { type: 'language' });
            const short = new Intl.Locale(code).language;
            const name = names.of(short);
            return name === short ? '' : name;
        } catch {
            return '';
        }
    };
    const film = () => window.proteusFilm?.();
    const tracks = () => (film()?.streams || []).filter(s => s.Type === 'Audio');

    // ---- Menus ----

    const TALLEST = 0.56;    // of the window, for our own long list
    const place = sheet => {
        const controls = bar();
        if (!controls) return;
        const box = controls.getBoundingClientRect();
        const room = box.top - GAP - 16;
        if (room < 120) return;
        // Without the size it has while it grows
        const scroller = sheet.querySelector('.actionSheetScroller');
        const around = scroller ? sheet.offsetHeight - scroller.offsetHeight : 0;
        if (scroller) scroller.style.maxHeight = `${Math.max(80, Math.min(room - around, sheet.parentElement.classList.contains('proteusMenu') ? innerHeight * TALLEST : Infinity))}px`;
        const left = parseFloat(sheet.style.left) || sheet.offsetLeft;
        sheet.style.top = `${Math.round(box.top - GAP - sheet.offsetHeight)}px`;
        sheet.style.left = `${Math.round(Math.max(box.left, Math.min(left, box.right - sheet.offsetWidth)))}px`;
        sheet.style.transformOrigin = 'bottom right';
    };

    const row = (id, label, value, icon) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'listItem listItem-button actionSheetMenuItem emby-button';
        button.dataset.id = id;
        if (icon) button.append(Object.assign(document.createElement('span'), { className: `actionsheetMenuItemIcon listItemIcon listItemIcon-transparent material-icons ${icon}`, ariaHidden: 'true' }));
        const body = text('', 'listItemBody actionsheetListItemBody');
        body.append(text(label, 'listItemBodyText actionSheetItemText'));
        button.append(body);
        if (value) button.append(text(value, 'listItemAside actionSheetItemAsideText'));
        return button;
    };

    // The menu would take a click for one of its own choices
    const onChoose = (button, then) => {
        button.addEventListener('click', e => {
            e.stopImmediatePropagation();
            e.preventDefault();
            const around = button.closest('.dialogContainer');
            around.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
            around.click();
            const wait = (left = 40) => {
                if (around.isConnected && left) setTimeout(wait, 25, left - 1);
                else then();
            };
            wait();
        }, true);
    };

    // A menu of our own that looks like the ones of Jellyfin
    const showMenu = (rows, anchor) => {
        const around = Object.assign(document.createElement('div'), { className: 'dialogContainer proteusMenu' });
        const sheet = Object.assign(document.createElement('div'), { className: 'focuscontainer dialog actionsheet-not-fullscreen actionSheet centeredDialog opened' });
        const content = text('', 'actionSheetContent');
        const scroller = text('', 'actionSheetScroller scrollY');
        sheet.setAttribute('role', 'menu');
        sheet.style.cssText = 'position:fixed;margin:0;animation:140ms ease-out scaleup';
        scroller.append(...rows);
        content.append(scroller);
        sheet.append(content);
        around.append(sheet);
        const before = document.activeElement;
        const close = () => {
            around.remove();
            document.removeEventListener('keydown', onKey, true);
            before?.focus?.();
        };
        const onKey = e => {
            const way = { ArrowDown: 1, ArrowUp: -1 }[e.key];
            if (way) rows.at((rows.indexOf(document.activeElement) + way + rows.length) % rows.length).focus();
            else if (e.key === 'Escape' || e.key === 'BrowserBack') close();
            else if (e.key.length === 1 && e.key !== ' ') rows.find(r => r.innerText.toLowerCase().startsWith(e.key.toLowerCase()))?.focus();
            else return;
            e.preventDefault();
            e.stopImmediatePropagation();
        };
        document.addEventListener('keydown', onKey, true);
        around.addEventListener('click', e => { if (e.target === around) close(); });
        for (const r of rows) r.addEventListener('click', close);
        const at = anchor?.getBoundingClientRect();
        document.body.append(around);
        if (at && !bar()) {
            // Out of a field: right below it, or above it if there is no room
            sheet.style.minWidth = `${Math.round(Math.min(at.width, 420))}px`;
            const below = at.bottom + 6 + sheet.offsetHeight < innerHeight - 12;
            sheet.style.left = `${Math.round(at.left)}px`;
            sheet.style.top = `${Math.round(below ? at.bottom + 6 : Math.max(12, at.top - 6 - sheet.offsetHeight))}px`;
        } else {
            sheet.style.left = `${Math.round((at ? at.left + at.width / 2 : innerWidth / 2) - sheet.offsetWidth / 2)}px`;
            sheet.style.top = `${Math.round((innerHeight - sheet.offsetHeight) / 2)}px`;
            place(sheet);
        }
        (rows.find(r => r.querySelector('.check')) || rows[0]).focus();
    };

    window.proteusMenu = { show: showMenu, row };

    // ---- The language for all films ----

    const showLanguages = async anchor => {
        const [person, cultures] = await know();
        const settings = person.Configuration;
        const now = settings.PlayDefaultAudioTrack ? '' : settings.AudioLanguagePreference || '';
        const here = new Set(tracks().map(s => s.Language));
        const all = cultures.filter(c => c.TwoLetterISOLanguageName && c.ThreeLetterISOLanguageName)
            .map(c => ({ code: c.ThreeLetterISOLanguageName, codes: c.ThreeLetterISOLanguageNames || [], name: nameOf(c.ThreeLetterISOLanguageName) || c.DisplayName }))
            .sort((a, b) => a.name.localeCompare(b.name));
        // The ones of this film first
        const isHere = l => here.has(l.code) || l.codes.some(c => here.has(c));
        const list = [{ code: '', name: 'As the film suggests' }, ...all.filter(isHere), ...all.filter(l => !isHere(l))];
        const rows = list.map(l => {
            const button = row(l.code, l.name, '', l.code === now ? 'check' : 'proteusNothing');
            button.addEventListener('click', async () => {
                const changed = { ...settings, AudioLanguagePreference: l.code || null, PlayDefaultAudioTrack: !l.code };
                await ApiClient.updateUserConfiguration(person.Id, changed);
                person.Configuration = changed;
            });
            return button;
        });
        showMenu(rows, anchor);
    };

    // ---- Play and pause at once ----

    // After a click on the film, Jellyfin waits 0.3 seconds for a second one, which would mean full
    // screen. Without the wait, the film stops at once. A double click stops and starts it, and
    // then switches to full screen.
    const press = action => {
        window.proteusPressed = true;
        try { action(); } finally { window.proteusPressed = false; }
    };
    const WAIT = 300;
    window.addEventListener('pointerdown', e => {
        if (e.pointerType !== 'mouse' || e.button || !e.target.closest?.('#videoOsdPage')) return;
        const own = window.setTimeout;
        const reset = () => { if (window.setTimeout === atOnce) window.setTimeout = own; };
        function atOnce(action, time, ...more) {
            if (time !== WAIT || typeof action !== 'function') return own.call(window, action, time, ...more);
            reset();
            turn();
            press(action);
            return 0;
        }
        window.setTimeout = atOnce;
        window.addEventListener('pointerdown', reset, { once: true });
        own.call(window, reset, 0);     // If someone keeps the event from getting there
    }, true);

    // A button acts when it is let go, about a tenth of a second after it was pressed. This one acts
    // when it is pressed, and shows its new picture at once instead of after the answer of the player.
    let isDone = false;
    const turn = () => {
        const icon = document.querySelector('#videoOsdPage:not(.hide) .btnPause .material-icons');
        const [now, next] = icon?.classList.contains('pause') ? ['pause', 'play_arrow'] : ['play_arrow', 'pause'];
        icon?.classList.replace(now, next);
    };
    window.addEventListener('pointerdown', e => {
        const playback = window.proteusPlayback;
        isDone = e.pointerType === 'mouse' && !e.button && !!e.target.closest?.('#videoOsdPage .btnPause') && !!playback?._currentPlayer;
        if (!isDone) return;
        turn();
        press(() => playback.playPause(playback._currentPlayer));
    }, true);
    window.addEventListener('click', e => {
        if (isDone && e.isTrusted && e.detail && e.target.closest?.('.btnPause')) {
            e.preventDefault();
            e.stopImmediatePropagation();
        }
        isDone = false;
    }, true);

    // While the page is busy, it hears of a click up to 0.4 seconds late. So the window gets to know
    // what is under the pointer, and stops the film itself (see PlayerComponent::pressedAt).
    const NEAR = 60;
    let under = '', at = null;
    const tell = () => {
        const [x, y, target] = at;
        at = null;
        const page = target.closest?.('#videoOsdPage'), playback = window.proteusPlayback;
        let box = [0, 0, 0, 0];
        // (watching together, the server decides when everybody stops)
        const isOurs = page && playback?._currentPlayer?.playPause && !(playback._localPlayPause && playback.playPause !== playback._localPlayPause);
        const button = isOurs && target.closest('.btnPause');
        if (button) {
            const r = button.getBoundingClientRect();
            box = [r.left, r.top, r.width, r.height];
        } else if (isOurs && !target.closest('.videoOsdBottom, .upNextContainer, button, a, input')) {
            // Moving on for a bit tells nothing new
            const [left, top, width] = under.split(' ').map(Number);
            if (width === 2 * NEAR && Math.max(Math.abs(x - left - NEAR), Math.abs(y - top - NEAR)) < NEAR / 2) return;
            box = [x - NEAR, y - NEAR, 2 * NEAR, 2 * NEAR];
        }
        if (box.join(' ') !== under) window.api.player.setPressPlace(...box);
        under = box.join(' ');
    };
    const note = e => {
        if (e.pointerType !== 'mouse' || !document.querySelector('#videoOsdPage:not(.hide)')) return;
        if (!at) requestAnimationFrame(tell);
        at = [e.clientX, e.clientY, e.target];
    };
    window.addEventListener('pointermove', note, { passive: true });
    // Also when something opens or closes under a pointer that rests
    window.addEventListener('pointerover', note, { passive: true });
    window.addEventListener('pointerup', e => { under = ''; note(e); }, { passive: true });

    // ---- The rows in Jellyfin's own menus ----

    let asked = '';    // which of our buttons opened the menu
    document.addEventListener('click', e => {
        asked = e.target.closest?.('.btnAudio') ? 'audio' : e.target.closest?.('.btnVideoOsdSettings') ? 'settings' : '';
    }, true);

    const extend = sheet => {
        const scroller = sheet.querySelector('.actionSheetScroller');
        if (!scroller) return;
        const kind = asked;
        asked = '';
        if (kind === 'settings' && !scroller.querySelector(`[data-id="${TRACKS}"]`)) {
            const list = tracks();
            const current = list.find(s => s.Index === film()?.index) || list[0];
            const button = row(TRACKS, 'Audio Language', nameOf(current?.Language) || current?.DisplayTitle?.split(' - ')[0] || '');
            onChoose(button, () => seen('.btnAudio')?.click());
            scroller.prepend(button);
        } else if (kind === 'audio') {
            const line = text('', 'actionsheetDivider');
            const note = tracks().length < 2 ? text('This film has no other audio track', 'proteusNote') : '';
            const button = row(LANGUAGES, 'Preferred Language', '…', scroller.querySelector('.actionsheetMenuItemIcon') ? 'language' : '');
            onChoose(button, () => showLanguages(seen('.btnAudio')));
            scroller.append(...[note, line, button].filter(Boolean));
            know().then(([{ Configuration: settings }]) => {
                button.querySelector('.actionSheetItemAsideText').textContent = settings.PlayDefaultAudioTrack || !settings.AudioLanguagePreference ? 'As the film suggests' : nameOf(settings.AudioLanguagePreference) || settings.AudioLanguagePreference;
                if (sheet.isConnected) place(sheet);
            }, () => button.remove());
        }
    };

    // ---- Quiet while the controls are hidden ----

    // Jellyfin writes the time and moves the timeline 1.4 times a second, also while nobody can see
    // them. After each change, the add-ons of the server search the whole page again. That was more
    // work than anything else during a film. So the newest values wait until the controls are back.
    const waitForControls = page => {
        const controls = page.querySelector('.videoOsdBottom-maincontrols');
        const slider = page.querySelector('.osdPositionSlider');
        if (!controls || !slider || controls.proteusWaits) return;
        controls.proteusWaits = true;
        const late = new Map();
        const isHidden = () => controls.classList.contains('hide');
        const hold = (element, name) => {
            let from = element;
            while (from && !Object.getOwnPropertyDescriptor(from, name)) from = Object.getPrototypeOf(from);
            const { get, set } = from ? Object.getOwnPropertyDescriptor(from, name) : {};
            if (!get || !set) return;
            const key = {};
            Object.defineProperty(element, name, {
                configurable: true,
                get() { return late.has(key) ? late.get(key).value : get.call(element); },
                set(value) {
                    late.delete(key);
                    if (isHidden()) late.set(key, { value, write: () => set.call(element, value) });
                    else set.call(element, value);
                }
            });
        };
        for (const text of page.querySelectorAll('.osdPositionText, .osdDurationText, .endsAtText')) hold(text, 'innerHTML');
        hold(slider, 'value');
        const ranges = slider.setBufferedRanges;
        if (ranges) slider.setBufferedRanges = (...list) => {
            const write = () => ranges.apply(slider, list);
            if (isHidden()) late.set('ranges', { write });
            else write();
        };
        // Before the next picture of the page
        new MutationObserver(() => {
            if (!late.size || isHidden()) return;
            const all = [...late.values()];
            late.clear();
            for (const { write } of all) write();
        }).observe(controls, { attributes: true, attributeFilter: ['class'] });
    };

    // ---- The time ----

    // Jellyfin writes where the film is and how long it takes to both ends of the timeline. In the
    // look of Proteus both stand next to the buttons, so the timeline has the full width. A click
    // still changes between the length and what is left.
    let tick = () => {}, ticks = false;
    const running = all => {
        const [h, m, s] = [Math.floor(all / 3600), Math.floor(all / 60) % 60, all % 60].map(String);
        return (h === '0' ? [m] : [h, m.padStart(2, '0')]).concat(s.padStart(2, '0')).join(':');
    };
    const seconds = text => text.replace(/^[-\u2212]/, '').split(':').reduce((sum, part) => sum * 60 + +part, 0);
    const showClock = () => {
        const page = document.querySelector('#videoOsdPage');
        const line = page?.querySelector('.osdTimeText');
        const now = page?.querySelector('.osdPositionText'), end = page?.querySelector('.osdDurationText');
        if (!line || !now || !end || line.querySelector('.proteusClock')) return;
        const clock = Object.assign(document.createElement('button'), { type: 'button', className: 'proteusClock', tabIndex: -1, hidden: true });      // only the look of Proteus shows it
        const [at, of] = [0, 1].map(() => clock.appendChild(document.createElement('span')));
        const put = (span, text) => { if (span.textContent !== text) span.textContent = text; };
        let last = -1, total = 0;
        // Jellyfin writes the time every 0.75 seconds, so the seconds don't change evenly. The
        // player tells the position right after each full second, so both texts follow it. What is
        // not the position stays as it is, such as the time of a program on TV.
        const write = () => {
            const left = /^[-\u2212]/.test(end.textContent);
            const title = left ? 'Time left' : 'Length';
            if (clock.title !== title) clock.title = title;
            const second = Math.floor(last / 1000);
            const follows = Math.abs(seconds(now.textContent) - second) <= 1;     // not if one isn't a number
            const sum = seconds(now.textContent) + seconds(end.textContent);
            if (Math.abs(sum - total) > 1) total = sum;
            put(at, follows ? running(second) : now.textContent);
            put(of, !end.textContent ? '' : !left ? `/ ${end.textContent}` :
                `\u2212${follows && total >= second ? running(total - second) : end.textContent.slice(1)}`);
        };
        clock.addEventListener('click', () => end.click());
        tick = position => {
            last = position;
            window.proteusCalm('clock', () => { if (clock.getClientRects().length) write(); });
        };
        if (!ticks) {
            ticks = true;
            window.api?.player?.positionUpdate?.connect(position => tick(position));
        }
        const watcher = new MutationObserver(write);
        for (const text of [now, end]) watcher.observe(text, { childList: true, characterData: true, subtree: true });
        write();
        line.prepend(clock);
    };
    document.addEventListener('viewshow', e => {
        if (e.target.id !== 'videoOsdPage') return;
        showClock();
        waitForControls(e.target);
    });

    const look = records => {
        for (const { addedNodes } of records) {
            for (const node of addedNodes) {
                if (node.nodeType !== 1 || node.classList.contains('proteusMenu')) continue;
                const sheet = node.matches('.actionSheet') ? node : node.querySelector?.(':scope > .actionSheet');
                if (!sheet || !bar()) continue;
                extend(sheet);
                place(sheet);
                // Jellyfin puts it into place a moment later
                requestAnimationFrame(() => { if (sheet.isConnected) place(sheet); });
            }
        }
    };

    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`
.videoOsdBottom .btnAudio.hide { display: inline-flex !important; }
.actionsheetMenuItemIcon.proteusNothing { visibility: hidden; }
.actionSheetScroller .proteusNote { padding: 0 18px 10px 71px; font-size: 86%; opacity: 0.6; }
.proteusMenu .actionSheet { max-width: min(420px, 90vw); }
`);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    const start = () => new MutationObserver(look).observe(document.body, { childList: true });
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start);
})();
