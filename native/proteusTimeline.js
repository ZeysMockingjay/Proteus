// The timeline of the player.
//
// The one of the web app leaves the line where the film is while somebody drags the point, and only
// jumps once it is let go. Every step of it also changes the page, and the add-ons of the server
// search all of it again each time, so the point moves in jerks.
//
// This one lies over it in a tree of its own, which nobody else watches. The pill stands exactly
// where the pointer is, in each picture of the window, and the line always ends in it. Meanwhile the
// film shows the full pictures closest to it (PlayerComponent::scrubTo). The slider below stays in
// charge of everything else: keys, screen readers, live TV, and the jump itself.
(() => {
    const isOn = () => window.jmpInfo.settings?.main?.glassLook !== false && document.documentElement?.dataset.theme !== 'light';
    const look = `
:host { position: absolute; inset: 0; pointer-events: none; contain: layout style; --light: 230, 238, 245; }
i, b, span, output { position: absolute; display: block; }
i { top: calc(50% - 1px); left: 0; height: 2px; transform-origin: 0 50%; }
.way { width: 100%; background: rgba(var(--light), 0.2); }
.loaded { background: rgba(var(--light), 0.16); }
.seen { width: 100%; background: rgba(var(--light), 0.92); will-change: transform; }
.mark { top: calc(50% - 1.5px); width: 7px; height: 3px; margin-left: -3.5px; border-radius: 2px; background: rgb(var(--light)); box-shadow: 0 0 0 1.5px rgba(8, 11, 15, 0.42); opacity: 0.8; }
b { left: -1.5px; top: calc(50% - 7px); width: 3px; height: 14px; border-radius: 2px; background: #fff; will-change: transform; }
:host(.held) b, :host(.over) b { top: calc(50% - 9px); height: 18px; }
output { bottom: calc(50% + 17px); left: 0; font: 400 14px/1 Geist, "Noto Sans", sans-serif; font-variant-numeric: tabular-nums; color: #f4f8fb; text-shadow: 0 0 6px rgba(0, 0, 0, 0.7), 0 1px 2px rgba(0, 0, 0, 0.6); white-space: nowrap; opacity: 0; will-change: transform; }
:host(:is(.held, .over)) output { opacity: 1; }
u { display: none; }
/* "Proteus Lens": a fine line that is clear from its first to its last point, round dots for the chapters, and
   a round point. Only here, where the light breaks, there is a trace of teal and orange. */
:host-context(html[data-proteus="lens"]) { --light: 224, 230, 236; }
:host-context(html[data-proteus="lens"]) i { top: calc(50% - 0.75px); height: 1.5px; border-radius: 1px; }
:host-context(html[data-proteus="lens"]) .way { background: rgba(var(--light), 0.32); }
:host-context(html[data-proteus="lens"]) .loaded { background: rgba(var(--light), 0.14); }
:host-context(html[data-proteus="lens"]) .seen { background: rgba(var(--light), 0.92); }
:host-context(html[data-proteus="lens"]) .mark { top: calc(50% - 2.5px); width: 5px; height: 5px; margin-left: -2.5px; border-radius: 9px; background: #f4f8fb; box-shadow: none; opacity: 1; }
:host-context(html[data-proteus="lens"]) b { left: calc(-5.5px - var(--grow, 0px)); top: calc(50% - 5.5px - var(--grow, 0px)); width: calc(11px + 2 * var(--grow, 0px)); height: calc(11px + 2 * var(--grow, 0px)); border-radius: 50%; box-shadow: 0 0 3.5px rgba(var(--light), 0.28), -1px 0 1.2px rgba(34, 214, 204, 0.64), 1px 0 1.2px rgba(255, 146, 52, 0.64); }
:host(:is(.held, .over)) { --grow: 1.5px; }
:host-context(html[data-proteus="lens"]) u { position: absolute; display: block; inset: calc(50% - 5px) 0; height: 10px; background:
    radial-gradient(90px 1.6px at var(--x, 50%) 50%, rgba(255, 255, 255, calc(var(--near, 0) * 0.7)), transparent),
    radial-gradient(50px 1.5px at var(--x, 50%) calc(50% - 1px), rgba(34, 214, 204, calc(var(--near, 0) * 0.32)), transparent),
    radial-gradient(50px 1.5px at var(--x, 50%) calc(50% + 1px), rgba(255, 146, 52, calc(var(--near, 0) * 0.32)), transparent); }
`;
    const clock = seconds => {
        const s = Math.max(0, Math.floor(seconds)), two = n => String(n).padStart(2, '0');
        return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
    };

    const setUp = page => {
        const slider = page.querySelector('.osdPositionSlider'), box = slider?.closest('.mdl-slider-container');
        if (!box || box.querySelector('.proteusLine')) return;
        const host = document.createElement('div');
        host.className = 'proteusLine';
        host.setAttribute('aria-hidden', 'true');
        const root = host.attachShadow({ mode: 'open' });
        root.innerHTML = `<style>${look}</style><i class="way"></i><span class="ranges"></span><i class="seen"></i><u></u><span class="marks"></span><b></b><output></output>`;
        const [ranges, seen, marks, pill, label] = ['.ranges', '.seen', '.marks', 'b', 'output'].map(s => root.querySelector(s));
        for (const layer of [ranges, marks]) layer.style.cssText = 'inset:0';
        box.append(host);
        box.classList.add('proteusHasLine');

        // What the web app knows about the film that plays now
        const ask = what => {
            const playback = window.proteusPlayback;
            return playback?._currentPlayer ? playback[what](playback._currentPlayer) : null;
        };
        const length = () => (ask('duration') || 0) / 1e7;      // in seconds
        let width = 0, place = 0, held = false, kept = 0;

        const put = part => {
            place = part;
            seen.style.transform = `scaleX(${part})`;
            pill.style.transform = `translateX(${(part * width).toFixed(2)}px)`;
        };
        const tell = part => {
            label.textContent = clock(part * length());
            const half = label.offsetWidth / 2;
            label.style.transform = `translateX(${(Math.min(width - half, Math.max(half, part * width)) - half).toFixed(2)}px)`;
        };
        const partOf = value => Math.min(1, Math.max(0, (value - slider.min) / (slider.max - slider.min))) || 0;
        const follow = () => {
            if (held || performance.now() < kept) return;
            put(partOf(+slider.value));
        };
        new ResizeObserver(() => { width = host.clientWidth; put(place); }).observe(host);
        for (const type of ['valueset', 'input', 'change']) slider.addEventListener(type, follow);
        // Chapters and what is loaded already
        const mark = () => {
            marks.replaceChildren(...(slider.getMarkerInfo?.() ?? []).filter(m => m.progress > 0.002 && m.progress < 0.998).map(m => {
                const one = document.createElement('i');
                one.className = 'mark';
                one.style.left = `${m.progress * 100}%`;
                return one;
            }));
        };
        const setRanges = slider.setBufferedRanges;
        slider.setBufferedRanges = function (list, runtime, position) {
            if (runtime) ranges.replaceChildren(...(list ?? []).map(({ start = 0, end = 0 }) => {
                const one = document.createElement('i');
                one.className = 'loaded';
                one.style.cssText = `left:${start / runtime * 100}%;width:${Math.max(0, end - start) / runtime * 100}%`;
                return one;
            }));
            return setRanges?.call(this, list, runtime, position);
        };

        // ---- The pointer ----

        // A film that the server converts, or live TV, can only be moved by the web app
        const canShow = () => ask('playMethod') !== 'Transcode';
        const isOurs = () => isOn() && !slider.disabled && length() > 0 && ask('currentItem')?.Type !== 'TvChannel';
        let x = 0, left = 0, isAsked = false, isOver = false, told = -1;
        const partAt = () => Math.min(1, Math.max(0, (x - left) / width));
        const draw = () => {
            isAsked = false;
            if (!width || !(held || isOver)) return;
            const part = partAt();
            tell(part);
            if (!held) return;
            put(part);
            const at = Math.round(part * length() * 1000);
            if (at !== told && canShow()) window.api.player.scrubTo(told = at);
        };
        // Only the newest place counts, right before the picture is drawn
        const move = e => {
            x = e.clientX;
            if (isAsked) return;
            isAsked = true;
            requestAnimationFrame(draw);
        };
        const measure = () => { const r = host.getBoundingClientRect(); left = r.left; width = r.width; };
        slider.addEventListener('pointerenter', e => {
            if (!isOurs()) return;
            measure();
            isOver = true;
            host.classList.add('over');
            mark();
            move(e);
        });
        slider.addEventListener('pointerleave', () => { isOver = false; host.classList.remove('over'); });
        slider.addEventListener('pointermove', move, { passive: true });
        // Otherwise the slider moves its own point as well
        for (const type of ['mousedown', 'touchstart']) slider.addEventListener(type, e => { if (isOurs()) e.preventDefault(); }, { passive: false });
        slider.addEventListener('pointerdown', e => {
            if (e.button || !isOurs()) return;
            measure();
            held = slider.dragging = true;
            told = -1;
            slider.setPointerCapture(e.pointerId);
            host.classList.add('held');
            if (canShow()) window.api.player.startScrub();
            x = e.clientX;
            draw();
        });
        const end = isDone => {
            if (!held) return;
            draw();
            held = slider.dragging = false;
            host.classList.remove('held');
            if (!isDone) {
                if (canShow()) window.api.player.endScrub(-1);
                return follow();
            }
            // The web app jumps, and tells the server. Until the film is there, the pill stays.
            kept = performance.now() + 900;
            setTimeout(follow, 920);
            window.proteusScrubs = canShow();
            slider.value = +slider.min + place * (slider.max - slider.min);
            slider.dispatchEvent(new Event('change', { bubbles: true }));
            // (watching together, the server decides when everybody jumps)
            if (window.proteusScrubs) window.api.player.endScrub(-1);
            window.proteusScrubs = false;
        };
        slider.addEventListener('pointerup', () => end(true));
        slider.addEventListener('pointercancel', () => end(false));
        document.addEventListener('keydown', e => {
            if (!held || e.key !== 'Escape') return;
            e.stopImmediatePropagation();
            end(false);
        }, true);
        follow();
        mark();
        page.addEventListener('viewshow', () => setTimeout(mark, 1500));
        setTimeout(mark, 1500);
    };
    document.addEventListener('viewshow', e => {
        if (e.target.id === 'videoOsdPage') setUp(e.target);
    });

    const sheet = new CSSStyleSheet();
    const on = 'html:not([data-theme="light"]) .videoOsdBottom .proteusHasLine';
    sheet.replaceSync(`
${on} > .osdPositionSlider.mdl-slider.mdl-slider.mdl-slider { opacity: 0 !important; touch-action: none; }
${on} :is(.mdl-slider-background-flex-container, .sliderMarkerContainer) { visibility: hidden !important; }
${on} .sliderBubble.sliderBubble.sliderBubble.sliderBubble.sliderBubble:not(:has(.chapterThumbWrapper)) { display: none !important; }
`);
    const apply = () => {
        const others = document.adoptedStyleSheets.filter(s => s !== sheet);
        document.adoptedStyleSheets = isOn() ? [...others, sheet] : others;
        for (const host of document.querySelectorAll('.proteusLine')) host.hidden = !isOn();
    };
    apply();
    window.jmpInfo.settingsUpdate?.push?.(section => section === 'main' && apply());
})();
