// The theme "Proteus Lens": the page is what a lens shows, and the controls are only light.
//
// - Pictures are seen through a lens. Towards its edge they get softer, darker and bluer.
// - There are no panels. Where glass would catch the light there is a highlight, and nothing else.
// - The home page starts with a stage for the film that is chosen in the row below it.
//
// It lies on top of proteusTheme.js, which is the theme "Proteus Glass" by itself and stays as it is.
// Everything here only counts while the page is marked with data-proteus="lens".
//
// A picture is drawn once, when it is needed, and then is a still picture for the graphics chip.
(() => {
    const main = () => window.jmpInfo.settings?.main ?? {};
    // (glassLook is false for the theme "Legacy Jellyfin", see SettingsComponent.cpp)
    const isOn = () => main().glassLook !== false && (main().theme ?? 'lens') === 'lens';
    const isDesk = () => document.documentElement.classList.contains('layout-desktop') && innerWidth >= 1000 && innerHeight >= 560;
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const make = (tag, className, more = {}) => Object.assign(document.createElement(tag), { className }, more);

    // ---- The lens ----

    // Measured in the view through the binoculars in the film "Dune": how much is left of red, green
    // and blue, from the edge to the middle. Red goes first and blue last, so the edge turns blue.
    const FALL = [[0, 0, 0], [.008, .011, .014], [.022, .029, .036], [.043, .062, .08], [.098, .12, .158], [.196, .218, .28],
        [.416, .44, .505], [.623, .626, .672], [.826, .822, .842], [.938, .932, .942], [.984, .983, .987], [1, 1, 1]];
    const DEEP = [7, 10, 14];       // The dark of the lens itself
    const FINE = 1024;
    let table = null;
    const smooth = (u, k) => {
        const p = u * (FALL.length - 1), i = Math.min(FALL.length - 2, Math.floor(p)), t = p - i;
        const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(j => FALL[clamp(j, 0, FALL.length - 1)][k]);
        return clamp(b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))));
    };
    const step = (a, b, v) => {
        const t = clamp((v - a) / (b - a));
        return t * t * (3 - 2 * t);
    };

    // The middle and the size of each lens, in parts of the window. Its light begins to fall at "from".
    // Below and above, the picture sinks into the dark with the same curve: nothing is left at foot[0].
    const LENSES = {
        home: { x: 0.5, y: 0.5, w: 0.47, h: 0.98, from: 0.6, foot: [0.765, 0.24], head: [-0.17, 0.15], dim: 0.1, up: 0.3 },
        film: { x: 0.83, y: 0.44, w: 0.51, h: 1.02, from: 0.48, foot: [1.02, 0.55], head: [-0.17, 0.15], dim: 0.12, up: 0.25 },
        page: { x: 0.5, y: 0.2, w: 0.72, h: 1, from: 0.1, foot: [0.95, 0.1], dim: 0.7, up: 0.3 },
        open: { x: 0.5, y: 0.46, w: 0.485, h: 1.18, from: 0.69, foot: [1.04, 0.6], head: [-0.055, 0.22] },
        aside: { x: 0.2, y: 0.46, w: 0.52, h: 1.18, from: 0.62, foot: [1.04, 0.6], head: [-0.055, 0.22] }
    };
    const MAP = [384, 216];
    const canvasOf = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
    const each = (lens, put) => {
        table ??= Array.from({ length: FINE + 1 }, (_, i) => [0, 1, 2].map(k => smooth(i / FINE, k)));
        const [w, h] = MAP, canvas = canvasOf(w, h), pen = canvas.getContext('2d'), picture = pen.createImageData(w, h), d = picture.data;
        const at = u => table[Math.round(clamp(u) * FINE)], full = table[FINE];
        for (let j = 0, n = 0; j < h; j++) {
            const y = (j + 0.5) / h, dy = ((y - lens.y) / lens.h) ** 2;
            const foot = lens.foot ? at((lens.foot[0] - y) / (lens.foot[0] - lens.foot[1])) : full;
            const head = lens.head ? at((y - lens.head[0]) / (lens.head[1] - lens.head[0])) : full;
            for (let i = 0; i < w; i++, n += 4) {
                const x = (i + 0.5) / w, t = at((1 - Math.sqrt(((x - lens.x) / lens.w) ** 2 + dy)) / (1 - lens.from));
                put(d, n, t[0] * foot[0] * head[0], t[1] * foot[1] * head[1], t[2] * foot[2] * head[2]);
            }
        }
        pen.putImageData(picture, 0, 0);
        return canvas;
    };
    const maps = {};
    const mapsOf = kind => maps[kind] ??= (lens => ({
        // What is left of each colour, and what the lens adds
        light: each(lens, (d, n, r, g, b) => { d[n] = r * 255 + 0.5; d[n + 1] = g * 255 + 0.5; d[n + 2] = b * 255 + 0.5; d[n + 3] = 255; }),
        dark: each(lens, (d, n, r, g, b) => { d[n] = DEEP[0] * (1 - r) + 0.5; d[n + 1] = DEEP[1] * (1 - g) + 0.5; d[n + 2] = DEEP[2] * (1 - b) + 0.5; d[n + 3] = 255; }),
        // How soft the picture is
        soft: [[0.04, 0.45], [0.2, 0.85]].map(([a, b]) => each({ ...lens, from: lens.from * 0.84, foot: null, head: null }, (d, n, r) => { d[n + 3] = 255 * step(a, b, 1 - r); }))
    }))(LENSES[kind]);
    // For a running film: one sheet over it, which can only have one strength for all three colours.
    // Its own colour makes up for the difference.
    const LIT = [58, 58, 58];
    const veil = kind => each(LENSES[kind], (d, n, r, g, b) => {
        const a = 1 - r;
        if (a < 0.003) return;
        for (const [k, t] of [r, g, b].entries()) d[n + k] = clamp((LIT[k] * (t - r) + DEEP[k] * (1 - t)) / a, 0, 255) + 0.5;
        d[n + 3] = a * 255 + 0.5;
    });

    // Fine grain. It also hides the steps that such dark colours would have.
    let grain = null;
    const drawGrain = () => {
        if (grain) return grain;
        grain = canvasOf(256, 256);
        const pen = grain.getContext('2d'), picture = pen.createImageData(256, 256), d = picture.data;
        for (let i = 0; i < d.length; i += 4) {
            const v = Math.random() + Math.random() - 1;
            d[i] = d[i + 1] = d[i + 2] = v > 0 ? 255 : 0;
            d[i + 3] = Math.abs(v) * 6;
        }
        pen.putImageData(picture, 0, 0);
        return grain;
    };

    // Draws a picture as it looks through the lens
    const draw = (canvas, image, kind) => {
        const { width: w, height: h } = canvas, lens = LENSES[kind], pen = canvas.getContext('2d', { alpha: false });
        const size = Math.max(w / image.naturalWidth, h / image.naturalHeight), iw = image.naturalWidth * size, ih = image.naturalHeight * size;
        pen.imageSmoothingQuality = 'high';
        pen.drawImage(image, (w - iw) / 2, (h - ih) * lens.up, iw, ih);
        const { light, dark, soft } = mapsOf(kind);
        const over = (picture, how, to = pen) => {
            to.globalCompositeOperation = how;
            to.imageSmoothingQuality = 'high';
            to.drawImage(picture, 0, 0, w, h);
            to.globalCompositeOperation = 'source-over';
        };
        // Two softer versions of it: making a picture small and large again is the cheapest blur
        for (const [i, tiny] of [150, 44].entries()) {
            const steps = [[tiny, Math.round(tiny * h / w)], [tiny * 3, Math.round(tiny * 3 * h / w)]];
            let from = canvas;
            for (const [width, height] of steps) {
                const next = canvasOf(width, height), to = next.getContext('2d');
                to.imageSmoothingQuality = 'high';
                to.drawImage(from, 0, 0, width, height);
                from = next;
            }
            const wide = canvasOf(w, h), to = wide.getContext('2d');
            over(from, 'source-over', to);
            over(soft[i], 'destination-in', to);
            over(wide, 'source-over');
        }
        if (lens.dim) {
            pen.fillStyle = `rgba(7,10,14,${lens.dim})`;
            pen.fillRect(0, 0, w, h);
        }
        over(light, 'multiply');
        over(dark, 'lighter');
        pen.fillStyle = pen.createPattern(drawGrain(), 'repeat');
        pen.fillRect(0, 0, w, h);
    };

    // ---- The stage: the picture behind the page ----

    const images = new Map();
    const load = address => {
        let found = images.get(address);
        if (!found) {
            const image = new Image();
            image.src = address;
            found = image.decode().then(() => image);
            found.catch(() => images.delete(address));
            images.set(address, found);
            if (images.size > 5) images.delete(images.keys().next().value);
        }
        return found;
    };
    const stage = make('div', 'proteusStage');
    let shown = '', job = 0, home = null;       // home: the last picture of the home page, for coming back
    const sizeOf = () => {
        const { clientWidth: w, clientHeight: h } = document.documentElement, k = Math.min(devicePixelRatio || 1, 1920 / w);
        return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
    };
    const fits = canvas => canvas.width === sizeOf()[0] && canvas.height === sizeOf()[1];
    const paint = async (canvas, key) => {
        const [kind, address] = [key.slice(0, key.indexOf('|')), key.slice(key.indexOf('|') + 1)];
        if (home?.dataset.lens !== key || !fits(home)) {
            const image = await load(address), fresh = canvasOf(...sizeOf());
            fresh.dataset.lens = key;
            draw(fresh, image, kind);
            home = fresh;
        }
        [canvas.width, canvas.height] = [home.width, home.height];
        canvas.getContext('2d', { alpha: false }).drawImage(home, 0, 0);
    };
    const place = () => {
        if (!stage.isConnected && document.body) document.body.prepend(stage);
    };
    const clear = keep => {
        for (const old of [...stage.children]) if (old !== keep) old.remove();
    };
    const show = async (address, kind) => {
        const key = address ? `${kind}|${address}` : '';
        if (key === shown && (!key || stage.childElementCount)) return;
        shown = key;
        const mine = ++job;
        place();
        if (!key) {
            for (const old of stage.children) old.classList.add('leaves');
            setTimeout(() => { if (mine === job) clear(); }, 420);
            return;
        }
        let canvas = home;
        if (home?.dataset.lens !== key || !fits(home)) {
            canvas = canvasOf(...sizeOf());
            canvas.dataset.lens = key;
            try {
                draw(canvas, await load(address), kind);
            } catch {
                if (mine === job) show('');
                return;
            }
            if (mine !== job) return;
        }
        if (kind === 'home') home = canvas;
        canvas.classList.remove('leaves');
        stage.dataset.kind = kind;
        stage.append(canvas);
        // The one before stays below it until it has fully appeared
        setTimeout(() => { if (mine === job) clear(canvas); }, 480);
    };

    const pageOf = () => [...document.querySelectorAll('.page')].find(p => !p.classList.contains('hide') && p.isConnected && p.getClientRects().length);
    const addressOf = element => /url\("?([^")]+)/.exec(element?.style.backgroundImage ?? '')?.[1] ?? '';
    // The web app passes the picture of a film on once it has loaded, and most of that time the
    // server needs to make it. Here it is asked for as soon as the film is known, which may be while
    // the pointer still rests on its poster. It has the same address, so it is only loaded once.
    const WIDTHS = [480, 720, 1280, 1440, 1920, 2560, 3840, 5120, 7680];
    const pictureOf = item => {
        const own = item.BackdropImageTags?.length, id = own ? item.Id : item.ParentBackdropItemId, tag = own ? item.BackdropImageTags[0] : item.ParentBackdropImageTags?.[0];
        if (!id || !tag) return '';
        const wide = innerHeight > innerWidth ? innerHeight * 16 / 9 : innerWidth;
        return ApiClient.getUrl(`Items/${id}/Images/Backdrop/0?tag=${tag}&maxWidth=${WIDTHS.reduce((a, b) => Math.abs(b - wide) < Math.abs(a - wide) ? b : a)}&quality=80`);
    };
    const known = new Map();        // id of a film to the address of its picture
    const prepare = async id => {
        if (known.has(id)) return known.get(id) && load(known.get(id));
        const item = await ApiClient.getItem(ApiClient.getCurrentUserId(), id);
        known.set(id, pictureOf(item));
        if (known.size > 200) known.delete(known.keys().next().value);
        return known.get(id) && load(known.get(id));
    };
    const idOfPage = () => /^#[/]?details/.test(location.hash) && /[?&]id=([0-9a-f-]{32,36})/i.exec(location.hash)?.[1];
    const FILMS = new Set(['Movie', 'Series', 'Season', 'Episode', 'Video', 'MusicVideo', 'Recording']);
    let rests = 0;
    const soon = e => {
        clearTimeout(rests);
        const card = e.target.closest?.('.card[data-id]');
        if (card && isOn() && isDesk() && FILMS.has(card.dataset.type)) rests = setTimeout(() => prepare(card.dataset.id).catch(() => null), e.type === 'pointerover' ? 130 : 0);
    };
    for (const name of ['pointerover', 'pointerdown', 'focusin']) document.addEventListener(name, soon, { capture: true, passive: true });
    window.addEventListener('hashchange', () => {
        const id = idOfPage();
        if (id && isOn() && isDesk()) prepare(id).catch(() => null).then(follow);
    });
    // What the web app would show behind the page
    const follow = () => {
        if (!isOn()) return;
        const page = pageOf();
        if (!page || page.id === 'videoOsdPage') return;
        if (page.matches('.homePage') && page.querySelector('.proteusHero')) return;
        const own = page.matches('.itemDetailPage');
        let address = addressOf(document.querySelector('.displayingBackdropImage'));
        if (own) {
            // (it may still be the one of the page before, and later the next one of the same film)
            const mine = known.get(idOfPage()), whose = mine && /Items[/][0-9a-f-]+/i.exec(mine)[0];
            if (mine === undefined) address ||= addressOf(page.querySelector('.itemBackdrop'));
            else if (!mine || !address.includes(whose)) address = mine;
        }
        if (own) {
            page.dataset.proteusSeen = address ? 'picture' : 'poster';
            const name = page.querySelector('.nameContainer h1');
            if (name) page.style.setProperty('--long', Math.max(1, name.textContent.trim().length / 17).toFixed(2));
        }
        show(address, own ? 'film' : 'page');
    };

    // ---- The home page ----

    const KEY = 'proteusHero';
    const facts = new Map();        // id of a film to what is known about it
    const clock = ticks => {
        const minutes = Math.max(1, Math.round(ticks / 600000000));
        return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60 ? `${minutes % 60} min` : ''}`.trim();
    };
    const describe = item => {
        const thumb = item.ImageTags?.Primary && item.PrimaryImageAspectRatio > 1.3 && ApiClient.getUrl(`Items/${item.Id}/Images/Primary?tag=${item.ImageTags.Primary}&maxWidth=1440&quality=80`);
        const at = item.UserData?.PlaybackPositionTicks || 0;
        const part = item.IndexNumber != null ? `${item.ParentIndexNumber != null ? `S${item.ParentIndexNumber}:` : ''}E${item.IndexNumber}` : '';
        return {
            id: item.Id,
            server: item.ServerId,
            title: item.SeriesName || item.Name || '',
            meta: item.SeriesName ? [[part, item.Name].filter(Boolean).join('  '), item.RunTimeTicks && clock(item.RunTimeTicks)]
                : [item.RunTimeTicks && clock(item.RunTimeTicks), item.ProductionYear, item.Genres?.[0]],
            left: at && item.RunTimeTicks > at ? `${clock(item.RunTimeTicks - at)} left` : '',
            word: at ? 'Continue' : 'Play',
            picture: pictureOf(item) || thumb || ''
        };
    };
    const learn = async cards => {
        const ids = cards.map(c => c.dataset.id).filter(id => id && !facts.has(id));
        if (!ids.length) return;
        const { Items } = await ApiClient.getItems(ApiClient.getCurrentUserId(), { Ids: ids.join(), Fields: 'Genres,PrimaryImageAspectRatio', EnableTotalRecordCount: false });
        for (const item of Items) facts.set(item.Id, describe(item));
    };

    const curve = (side, y, w, h) => w / 2 + side * 0.4245 * w * Math.sqrt(Math.max(0, 1 - ((y / h - 0.5) / 0.87) ** 2));
    // One of the two curved lines, with a fine scale and a brighter dot for each word
    const drawArc = (side, stops, w, h) => {
        const from = 0.02 * h, to = 0.72 * h, n = v => Math.round(v * 10) / 10;
        const line = Array.from({ length: 37 }, (_, i) => from + (to - from) * i / 36).map((y, i) => `${i ? 'L' : 'M'}${n(curve(side, y, w, h))} ${n(y)}`).join('');
        const id = side < 0 ? 'proteusArcL' : 'proteusArcR';
        let dots = '', rays = '';
        const add = (y, r, wide, a) => {
            const x = curve(side, y, w, h);
            dots += `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" opacity="${n(a * 10) / 10}"/>`;
            rays += `M${n(x)} ${n(y - r * 0.6)}l${n(-side * wide)} ${n(r * 0.6)}l${n(side * wide)} ${n(r * 0.6)}z`;
        };
        for (let y = 0.11 * h; y < 0.7 * h; y += 17) add(y, 1, 13, 0.42 * step(0.08 * h, 0.2 * h, y) * step(0.72 * h, 0.58 * h, y) + 0.04);
        for (const y of stops) add(y, 1.8, 24, 0.9);
        const [near, far] = side < 0 ? [0, 1] : [1, 0];
        return `<svg class="proteusArc" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" aria-hidden="true"><defs>
<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${n(from)}" y2="${n(to)}"><stop stop-color="#a9c0d4" stop-opacity="0"/><stop offset=".3" stop-color="#b4c9db" stop-opacity=".42"/><stop offset=".7" stop-color="#b4c9db" stop-opacity=".42"/><stop offset="1" stop-color="#a9c0d4" stop-opacity="0"/></linearGradient>
<linearGradient id="${id}B" x1="${near}" x2="${far}"><stop stop-color="#5f90d2" stop-opacity=".62"/><stop offset="1" stop-color="#5f90d2" stop-opacity="0"/></linearGradient></defs>
<path d="${line}" stroke="url(#${id})" stroke-width=".9"/><path d="${rays}" fill="url(#${id}B)" opacity=".5"/><g fill="#d3e0ec">${dots}</g></svg>`;
    };

    const go = (card, action) => {
        // The web app listens for clicks on such buttons in its rows
        const button = make('button', 'itemAction', { type: 'button', hidden: true });
        button.dataset.action = action;
        card.append(button);
        button.click();
        button.remove();
    };

    let hero = null;
    const buildHero = page => {
        const tab = page.querySelector('#homeTab') ?? page;
        const sections = tab.querySelector('.homeSectionsContainer, .sections');
        if (!sections) return null;
        tab.querySelector(':scope > .proteusHero')?.remove();
        const box = make('section', 'proteusHero');
        box.innerHTML = '<div class="proteusScene"><div class="proteusArcs"></div><nav class="proteusWords left"></nav><nav class="proteusWords right"></nav>'
            + '<span class="proteusLeft"></span><a class="proteusAim"><i></i><i></i><b></b></a><a class="proteusGo"></a><a class="proteusTitle"></a><p class="proteusMeta"></p></div>';
        tab.insertBefore(box, sections);
        page.dataset.proteusHero = '';
        facts.clear();          // somebody may have watched something since
        const $ = name => box.querySelector(name);
        const spots = { left: [], right: [] };
        const self = { box, page, sections, rail: null, chosen: null, active: { left: 0, right: 0 } };

        // Where the point with its two bars is, and how far it leans
        const spot = side => {
            const y = spots[side][self.active[side]] ?? 0, { clientWidth: w } = document.documentElement, h = innerHeight, way = side === 'left' ? -1 : 1;
            const lean = Math.atan((curve(way, y + 1, w, h) - curve(way, y - 1, w, h)) / 2) * -180 / Math.PI;
            return [`translate(${curve(way, y, w, h).toFixed(1)}px, ${y.toFixed(1)}px)`, `rotate(${lean.toFixed(1)})`];
        };
        // It glides to the word below the pointer, and back
        const pointTo = (side, i) => {
            if (i < 0 || !spots[side].length) return;
            self.active[side] = i;
            const here = box.querySelector(`.proteusHere.${side}`), [place, lean] = spot(side);
            here.style.transform = place;
            here.lastChild.setAttribute('transform', lean);
            box.querySelectorAll(`.proteusWords.${side} > *`).forEach((e, k) => e.classList.toggle('here', k === i));
        };
        for (const side of ['left', 'right']) {
            const words = $(`.proteusWords.${side}`);
            let away = 0;
            for (const name of ['pointerover', 'focusin']) words.addEventListener(name, e => {
                clearTimeout(away);
                pointTo(side, [...words.children].indexOf(e.target));
            });
            for (const name of ['pointerout', 'focusout']) words.addEventListener(name, () => {
                clearTimeout(away);
                away = setTimeout(() => pointTo(side, 0), 260);
            });
        }
        // Words along the two curves: the places of the web app on the left, the rows of this page on the right
        let written = '';
        self.write = () => {
            const { clientWidth: w } = document.documentElement, h = innerHeight;
            const discover = [...document.querySelectorAll('#kefin-home-category-rail .kefin-home-category-item')].slice(1);
            const places = [{ name: 'Home', href: '#/home', go: () => scrollTo({ top: 0, behavior: 'smooth' }) },
                ...discover.map(item => ({ name: item.querySelector('.kefin-home-category-btn-label')?.textContent.trim(), href: '#/home', go: () => item.querySelector('button').click() })),
                ...[...document.querySelectorAll('.MuiAppBar-root .MuiToolbar-root > .MuiStack-root > a')].slice(1).map(a => ({ name: a.textContent.trim(), href: a.getAttribute('href') || '#/home', go: () => a.click() }))]
                .filter(p => p.name).slice(0, 9);
            const rows = [...sections.children].filter(s => s.matches('.verticalSection') && s.querySelector('.card') && s.getClientRects().length)
                .map((s, i) => ({ s, i, order: s === self.rail ? -1e6 : +getComputedStyle(s).order || 0 })).sort((a, b) => a.order - b.order || a.i - b.i)
                .map(({ s }) => ({ name: s.querySelector('.sectionTitle')?.textContent.trim(), href: '#/home', go: () => scrollTo({ top: s === self.rail ? 0 : s.getBoundingClientRect().top + scrollY - 76, behavior: 'smooth' }) }))
                .filter(r => r.name).slice(0, 7);
            const form = JSON.stringify([w, h, places.map(p => p.name), rows.map(r => r.name)]);
            if (form === written) return;
            written = form;
            self.active = { left: 0, right: 0 };
            let arcs = '';
            for (const [side, way, list] of [['left', -1, places], ['right', 1, rows]]) {
                const gap = Math.min(52, 0.5 * h / Math.max(1, list.length - 1)), middle = 0.41 * h;
                spots[side] = list.map((_, i) => middle + (i - (list.length - 1) / 2) * gap);
                const words = box.querySelector(`.proteusWords.${side}`);
                words.replaceChildren(...list.map((entry, i) => {
                    const word = make('a', '', { textContent: entry.name, href: entry.href });
                    const x = curve(way, spots[side][i], w, h);
                    word.style.cssText = `top:${(spots[side][i] - 17).toFixed(1)}px;${side}:${((side === 'left' ? x : w - x) + 34).toFixed(1)}px`;
                    word.addEventListener('click', e => {
                        if (e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
                        e.preventDefault();
                        entry.go();
                    });
                    return word;
                }));
                arcs += drawArc(way, spots[side], w, h);
                arcs += list.length ? `<svg class="proteusHere ${side}" style="transform:${spot(side)[0]}" width="64" height="64" viewBox="-32 -32 64 64" fill="none" aria-hidden="true"><defs><radialGradient id="proteusHere${side}"><stop stop-color="#e6f1fb" stop-opacity=".5"/><stop offset=".4" stop-color="#cfe2f4" stop-opacity=".14"/><stop offset="1" stop-color="#cfe2f4" stop-opacity="0"/></radialGradient><linearGradient id="proteusBar${side}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`
                    + `<g transform="${spot(side)[1]}"><circle r="15" fill="url(#proteusHere${side})"/><circle r="3.2" fill="#f6fafd"/><rect x="${way < 0 ? 20 : -21.8}" y="-12" width="1.8" height="24" fill="url(#proteusBar${side})" opacity=".95"/><rect x="${way < 0 ? -21.8 : 20}" y="-12" width="1.8" height="24" fill="url(#proteusBar${side})" opacity=".32"/></g></svg>` : '';
            }
            $('.proteusArcs').innerHTML = arcs;
            for (const side of ['left', 'right']) box.querySelectorAll(`.proteusWords.${side} > *`).forEach((e, i) => e.classList.toggle('here', i === self.active[side]));
        };
        const tell = fact => {
            $('.proteusTitle').textContent = fact.title;
            $('.proteusTitle').style.setProperty('--long', Math.max(1, fact.title.length / 21).toFixed(2));
            $('.proteusMeta').replaceChildren(...fact.meta.filter(Boolean).map(text => make('span', '', { textContent: text })));
            $('.proteusLeft').textContent = fact.left;
            $('.proteusGo').textContent = fact.word;
            for (const name of ['.proteusTitle', '.proteusAim', '.proteusGo']) $(name).href = `#/details?id=${fact.id}&serverId=${fact.server || ''}`;
            $('.proteusAim').setAttribute('aria-label', `${fact.word}: ${fact.title}`);
            box.classList.add('told');
            show(fact.picture || '', 'home');
        };
        // How far each poster of the row is from the chosen one
        self.spread = () => {
            const cards = [...self.rail.querySelectorAll('.card')], at = cards.indexOf(self.chosen);
            cards.forEach((c, i) => { c.dataset.proteusFar = Math.min(3, Math.abs(i - at)); });
            return cards;
        };
        self.choose = card => {
            if (!card || card === self.chosen) return;
            self.chosen = card;
            const cards = self.spread(), at = cards.indexOf(card);
            const fact = facts.get(card.dataset.id);
            if (!fact) {
                learn(cards).then(() => { if (self.chosen === card && facts.has(card.dataset.id)) tell(facts.get(card.dataset.id)); }).catch(() => null);
                return;
            }
            tell(fact);
            if (at === 0) try { localStorage.setItem(KEY, JSON.stringify({ user: ApiClient.getCurrentUserId(), fact })); } catch { /* full */ }
        };
        for (const name of ['.proteusAim', '.proteusGo']) $(name).addEventListener('click', e => {
            if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || !self.chosen?.isConnected) return;
            e.preventDefault();
            go(self.chosen, self.chosen.dataset.positionticks > 0 ? 'resume' : 'play');
        });
        // The light on the rings follows the pointer a little
        let moved = null;
        const aim = $('.proteusAim');
        page.addEventListener('pointermove', e => {
            if (scrollY > innerHeight / 2 || !box.isConnected) return;
            if (!moved) requestAnimationFrame(() => {
                const r = aim.getBoundingClientRect(), way = clamp((moved.clientX - r.left - r.width / 2) / innerWidth, -0.5, 0.5);
                aim.style.setProperty('--lens-a', `${(50 + way * 62).toFixed(1)}%`);
                aim.style.setProperty('--lens-b', `${(50 - way * 62).toFixed(1)}%`);
                moved = null;
            });
            moved = e;
        }, { passive: true });
        try {
            const last = JSON.parse(localStorage.getItem(KEY));
            if (last?.fact && last.user === ApiClient.getCurrentUserId()) tell(last.fact);
        } catch { /* nothing yet */ }
        return self;
    };
    const isOther = () => {
        const kefin = document.querySelector('#kefin-home-category-rail')?.dataset.category;
        return kefin && kefin !== 'none';
    };
    const dropHero = () => {
        hero?.box.remove();
        if (hero) delete hero.page.dataset.proteusHero;
        if (hero?.rail) {
            delete hero.rail.dataset.proteusRail;
            for (const card of hero.rail.querySelectorAll('[data-proteus-far]')) delete card.dataset.proteusFar;
        }
        hero = null;
    };
    let looking = 0, search = null;
    const lookHome = page => {
        clearInterval(looking);
        if (!isOn() || !isDesk() || !page?.matches('.homePage')) return dropHero();
        if (hero?.page !== page || !hero.box.isConnected) hero = buildHero(page);
        const since = performance.now();
        search = () => {
            if (hero?.page !== page || !page.isConnected) return clearInterval(looking);
            if (page.querySelector('#homeTab')?.classList.contains('is-active') === false) return;
            hero.box.hidden = isOther();
            page.toggleAttribute('data-proteus-hero', !isOther());
            if (isOther()) return show('', 'home');
            const rows = [...hero.sections.children].filter(s => s.getClientRects().length && s.querySelector('.card'));
            const time = performance.now() - since;
            // What was started. If there is no such row after a while, the first one with something to watch
            const has = (s, wanted) => [...s.querySelectorAll('.card')].some(c => FILMS.has(c.dataset.type) && wanted(c));
            const rail = rows.find(s => has(s, c => c.dataset.positionticks > 0)) ?? (time > 3500 ? rows.find(s => has(s, () => true)) : null);
            if (rail && rail !== hero.rail) {
                if (hero.rail) delete hero.rail.dataset.proteusRail;
                rail.dataset.proteusRail = '';
                hero.rail = rail;
                hero.chosen = null;
            }
            const first = hero.rail?.querySelector('.card');
            if (first && !hero.chosen?.isConnected) hero.choose(first);
            else if (hero.rail?.querySelector('.card:not([data-proteus-far])')) hero.spread();
            hero.write();
            // Nothing to show: then the page is as it always was
            if (!hero.rail && time > 9000) dropHero();
            if (time > 20000 || !hero) clearInterval(looking);
        };
        search();
        looking = setInterval(search, 220);
    };
    // For the quick copy of the home page, see proteusHome.js
    window.proteusStage = {
        paint,
        // Whether the stage of the real page is complete
        isReady: () => {
            if (!hero) return true;
            search?.();
            return !hero || hero.box.hidden || !!(hero.rail && hero.box.classList.contains('told'));
        }
    };
    let rest = 0;
    document.addEventListener('pointerover', e => {
        clearTimeout(rest);
        if (!hero?.rail) return;
        const card = e.target.closest?.('.card');
        if (card && card !== hero.chosen && hero.rail.contains(card)) rest = setTimeout(() => hero?.choose(card), 150);
    }, { passive: true });
    document.addEventListener('focusin', e => {
        const card = e.target.closest?.('.card');
        if (card && hero?.rail?.contains(card)) hero.choose(card);
    });
    document.addEventListener('click', e => {
        if (e.target.closest?.('.kefin-home-category-btn')) setTimeout(() => lookHome(pageOf()), 60);
    }, true);

    // ---- The player ----

    const DOTS = 21, veils = {};
    const dressPlayer = page => {
        const controls = page.querySelector('.osdControls'), bottom = page.querySelector('.videoOsdBottom-maincontrols');
        if (!controls || !bottom || page.querySelector('.proteusVeil')) return;
        const sheet = make('div', 'proteusVeil');
        for (const kind of ['open', 'aside']) {
            const canvas = veils[kind] ??= veil(kind);
            canvas.className = kind;
            sheet.append(canvas);
        }
        page.prepend(sheet);

        // The time above the point. While the point is dragged, both come from the same value.
        const line = controls.querySelector('.osdPositionSlider'), track = line?.closest('.sliderContainer')?.querySelector('.mdl-slider-background-lower');
        if (track) {
            const point = make('span', 'proteusNow'), now = point.appendChild(document.createElement('b'));
            line.closest('.sliderContainer').append(point);
            const seconds = text => (text || '').replace(/^[-\u2212]/, '').split(':').reduce((sum, part) => sum * 60 + +part, 0);
            const running = all => {
                const [h, m, s] = [Math.floor(all / 3600), Math.floor(all / 60) % 60, Math.floor(all) % 60].map(String);
                return (h === '0' ? [m] : [h, m.padStart(2, '0')]).concat(s.padStart(2, '0')).join(':');
            };
            let drags = false, total = 0;
            const write = () => {
                const part = (parseFloat(track.style.width) || 0) / 100;
                point.style.left = `calc(8px + ${(part * 100).toFixed(2)}% - ${(part * 16).toFixed(1)}px)`;
                const at = page.querySelector('.osdPositionText')?.textContent, end = page.querySelector('.osdDurationText')?.textContent;
                if (!drags) total = /^[-\u2212]/.test(end) ? seconds(at) + seconds(end) : seconds(end);
                const text = drags && total > 0 ? running(part * total) : page.querySelector('.proteusClock > span')?.textContent || at || '';
                if (now.textContent !== text) now.textContent = text;
            };
            new MutationObserver(write).observe(track, { attributes: true, attributeFilter: ['style'] });
            const clockText = page.querySelector('.proteusClock');
            if (clockText) new MutationObserver(write).observe(clockText, { childList: true, characterData: true, subtree: true });
            line.addEventListener('pointerdown', () => { drags = true; });
            for (const name of ['pointerup', 'pointercancel', 'change']) line.addEventListener(name, () => { drags = false; });
            write();
        }

        // The volume: a scale on the curve at the right. It moves the slider of the web app.
        const volume = controls.querySelector('.osdVolumeSlider'), level = volume?.closest('.sliderContainer')?.querySelector('.mdl-slider-background-lower');
        if (level) {
            const scale = make('div', 'proteusVolume', { title: 'Volume' });
            scale.innerHTML = '<svg fill="none" aria-hidden="true"></svg>';
            page.append(scale);
            const svg = scale.firstChild, n = v => Math.round(v * 10) / 10;
            let size = '';
            const write = () => {
                const w = innerWidth, h = innerHeight, now = `${w}x${h}`, part = clamp((parseFloat(level.style.width) || 0) / 100);
                const y = i => h * (0.655 - 0.37 * i / (DOTS - 1)), x = v => curve(1, v, w, h) - w + 170;
                if (now !== size) {
                    size = now;
                    svg.setAttribute('viewBox', `0 0 170 ${h}`);
                    svg.innerHTML = '<defs><linearGradient id="proteusVol" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#c3d5e5" stop-opacity="0"/><stop offset=".25" stop-color="#c3d5e5" stop-opacity=".34"/><stop offset=".75" stop-color="#c3d5e5" stop-opacity=".34"/><stop offset="1" stop-color="#c3d5e5" stop-opacity="0"/></linearGradient></defs>'
                        + `<path d="${Array.from({ length: 25 }, (_, i) => h * (0.12 + 0.68 * i / 24)).map((v, i) => `${i ? 'L' : 'M'}${n(x(v))} ${n(v)}`).join('')}" stroke="url(#proteusVol)" stroke-width=".9"/>`
                        + Array.from({ length: DOTS }, (_, i) => `<circle cx="${n(x(y(i)))}" cy="${n(y(i))}" r="1.4"/>`).join('') + '<g><circle r="13" opacity=".12"/><circle r="3.2"/><rect x="-19" y="-10" width="1.8" height="20"/><rect x="17.2" y="-10" width="1.8" height="20" opacity=".4"/></g>';
                }
                svg.querySelectorAll('circle[cx]').forEach((dot, i) => dot.setAttribute('opacity', i / (DOTS - 1) <= part + 0.001 ? 0.95 : 0.26));
                const at = h * (0.655 - 0.37 * part);
                svg.lastChild.setAttribute('transform', `translate(${n(x(at))} ${n(at)})`);
                scale.setAttribute('aria-valuenow', Math.round(part * 100));
            };
            const put = e => {
                volume.value = clamp((0.655 - e.clientY / innerHeight) / 0.37) * 100;
                volume.dispatchEvent(new Event('input', { bubbles: true }));
                volume.dispatchEvent(new Event('change', { bubbles: true }));
            };
            scale.addEventListener('pointerdown', e => {
                if (e.button) return;
                e.stopPropagation();
                scale.setPointerCapture(e.pointerId);
                put(e);
                scale.onpointermove = put;
            });
            scale.addEventListener('pointerup', () => { scale.onpointermove = null; });
            for (const name of ['click', 'dblclick']) scale.addEventListener(name, e => e.stopPropagation());
            new MutationObserver(write).observe(level, { attributes: true, attributeFilter: ['style'] });
            window.addEventListener('resize', write);
            write();
        }
    };
    // A menu of the player: the lens moves aside, and the words stand in its dark edge
    const watchMenus = new MutationObserver(() => {
        const sheet = document.querySelector('#videoOsdPage .proteusVeil');
        if (!sheet) return;
        const menu = document.querySelector('.dialogContainer .actionSheet');
        const box = menu?.getBoundingClientRect();
        sheet.classList.toggle('aside', !!box && box.left + box.width / 2 > innerWidth * 0.55);
    });

    // ---- The look ----

    const on = 'html[data-proteus="lens"]';
    const desk = `${on}.layout-desktop`;
    const controls = '.raised, .fab, .btnPlay, .MuiButton-root, .smart-search-btn, .emby-input, .emby-textarea, .emby-select';
    const css = () => `
/* A highlight is a very flat ellipse on an edge: widest in its middle, and thinner to both sides. */
${on} {
    --proteus-ink: #eef3f8;
    --proteus-soft: rgba(196, 211, 226, 0.68);
    --proteus-glass: rgba(178, 204, 232, 0.045);
    --proteus-glass-strong: rgba(178, 204, 232, 0.09);
    --proteus-solid: rgba(9, 13, 18, 0.96);
    --proteus-veil: rgba(9, 13, 18, 0.84);
    --proteus-line: none;
    --proteus-rim: none;
    --proteus-well: none;
    --proteus-drop: 0 20px 60px rgba(2, 4, 7, 0.6);
    --proteus-panel: 10px;
    --proteus-item: 6px;
    --proteus-field: 6px;
    --proteus-pane: transparent;
    --proteus-back: #070a0e;
    --jf-palette-background-default: #070a0e !important;
    --jf-palette-background-paper: #0b1016 !important;
    --primary-background-color: #070a0e !important;
    --secondary-background-color: transparent !important;
    --primary-background-transparent: transparent !important;
    --secondary-background-transparent: rgba(7, 10, 14, 0.5) !important;
    --tertiary-background-transparent: rgba(9, 13, 18, 0.9) !important;
    --rounded-cards: 4px !important;
    --jf-card-borderRadius: 4px;
    --lens-light: radial-gradient(46% 2px at 40% 0, rgba(240, 247, 253, 0.8), rgba(240, 247, 253, 0)), radial-gradient(44% 1.7px at 62% 100%, rgba(208, 224, 240, 0.46), rgba(208, 224, 240, 0));
    --lens-gleam: radial-gradient(52% 60% at 60% 112%, rgba(178, 206, 236, 0.1), rgba(178, 206, 236, 0));
}
:where(html[data-proteus="lens"]) { background-color: #070a0e !important; }

/* Behind the page: the plain dark, and on it the picture with its lens */
${on}:not(.transparentDocument) .backgroundContainer.backgroundContainer {
    display: block !important;
    z-index: -2;
    background: url("${drawGrain().toDataURL()}"), radial-gradient(80vw 90vh at 50% 12vh, #10171f, #0a0f14 58%, #070a0e) !important;
}
${on}:not(.transparentDocument) .backgroundContainer.backgroundContainer::after { display: none; }
${on} .backdropContainer { display: none !important; }
.proteusStage { display: none; }
${on} .proteusStage {
    display: block;
    position: fixed;
    inset: 0;
    z-index: -1;
    overflow: hidden;
    pointer-events: none;
}
html.transparentDocument .proteusStage { display: none !important; }
.proteusStage > canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    animation: proteusSeen 0.42s linear;
    transition: opacity 0.4s linear;
}
.proteusStage > canvas.leaves { opacity: 0; }
@keyframes proteusSeen { from { opacity: 0; } }
/* It gives way to what comes up from below. The graphics chip does that by itself. */
@supports (animation-timeline: scroll()) {
    ${on} .proteusStage {
        animation: proteusSinks linear both;
        animation-timeline: scroll(root block);
        animation-range: 0 62vh;
    }
    @keyframes proteusSinks { to { opacity: 0.1; } }
}

/* The bar */
${desk} .MuiAppBar-root:not(.osdHeader) > .MuiToolbar-root {
    margin: 0;
    padding-inline: 34px !important;
    min-height: 56px;
    border-radius: 0;
    background: none;
    box-shadow: none;
}
${desk} .MuiAppBar-root:not(.osdHeader) > .MuiToolbar-root[data-proteus-over] { backdrop-filter: none; }
${desk} .MuiAppBar-root:not(.osdHeader):has(> .MuiToolbar-root)::before {
    content: "";
    position: absolute;
    inset: 0 0 -34px;
    z-index: -1;
    pointer-events: none;
    background: linear-gradient(rgba(7, 10, 14, 0.96), rgba(7, 10, 14, 0.9) 46%, rgba(7, 10, 14, 0.62) 68%, rgba(7, 10, 14, 0.22) 86%, rgba(7, 10, 14, 0));
    opacity: 0;
    transition: opacity 0.2s linear;
}
${desk} .MuiAppBar-root:not(.osdHeader):has(> [data-proteus-over])::before { opacity: 1; }
${on} .MuiAppBar-root :is(.MuiButton-root, .MuiIconButton-root, .headerButton):hover { background: var(--lens-gleam) !important; }
${on} .MuiAppBar-root .MuiButton-root { font-weight: 400; color: rgba(214, 226, 238, 0.86); }
${on} .MuiAppBar-root .MuiAvatar-root:not(:has(img)) { background: none; }
${desk} [data-proteus-centre] { position: relative; }
${desk} [data-proteus-centre] > .MuiStack-root > a:first-of-type {
    position: absolute;
    left: 50%;
    width: 56px;
    min-width: 0;
    padding: 0;
    translate: -50% 0;
    font-size: 0;
}
${desk} [data-proteus-centre] > .MuiStack-root > a:first-of-type .MuiButton-startIcon { margin: 0; }
/* The quick copy of the home page brings its own bar */
${on}:has(> .proteusHome > .bar) .MuiAppBar-root { opacity: 0; }
/* At the top of the home page, the places stand on the left curve instead */
${desk}:has(.homePage:not(.hide)[data-proteus-hero]) [data-proteus-centre]:not([data-proteus-over]) > .MuiStack-root:not(:focus-within) > a:not(:first-of-type) {
    opacity: 0;
    pointer-events: none;
}
${desk}:has(.homePage:not(.hide)[data-proteus-hero]) #kefin-home-category-rail { display: none !important; }

/* The stage of the home page */
.proteusHero { display: none; }
${desk} .proteusHero:not([hidden]) {
    display: block;
    position: relative;
    height: calc(100vh - 71px - 246px);
    min-height: 330px;
}
${desk} .homePage[data-proteus-hero] .homeSectionsContainer.homeSectionsContainer { padding-top: 0 !important; }
.proteusScene {
    position: absolute;
    inset: -71px 0 auto;
    height: 100vh;
    pointer-events: none;
    color: #eef3f8;
}
.proteusScene > :is(a, nav, span, p), .proteusWords > a { position: absolute; margin: 0; white-space: nowrap; }
.proteusScene a { pointer-events: auto; color: inherit; text-decoration: none; cursor: pointer; }
.proteusWords { inset: 0; pointer-events: none; }
.proteusArcs > svg { position: absolute; left: 0; top: 0; }
.proteusHere { margin: -32px 0 0 -32px; transition: transform 0.36s cubic-bezier(0.2, 0, 0, 1); }
.proteusWords > a {
    padding: 6px 10px;
    margin-inline: -10px;
    font-size: 15.5px;
    line-height: 22px;
    max-width: 230px;
    overflow: hidden;
    text-overflow: ellipsis;
    color: #a9bccd;
    transition: color 0.16s linear;
}
.proteusWords > a:is(:hover, :focus-visible, .here) { color: #eaf1f8; }
.proteusWords > a { text-shadow: 0 0 16px rgba(7, 10, 14, 0.9), 0 0 4px rgba(7, 10, 14, 0.65); }
.proteusScene > .proteusAim { left: 50%; top: 32.4%; width: 172px; height: 172px; margin: -86px 0 0 -86px; border-radius: 50%; }
.proteusScene > :is(.proteusGo, .proteusLeft) { top: 32.4%; margin-top: -19px; padding: 8px 10px; font-size: 16px; line-height: 22px; text-shadow: 0 0 18px rgba(7, 10, 14, 0.9), 0 0 5px rgba(7, 10, 14, 0.6); }
.proteusScene > .proteusGo { left: calc(50% + 136px); }
.proteusScene > .proteusLeft { right: calc(50% + 136px); }
.proteusScene > .proteusTitle {
    left: 50%;
    top: 61.8%;
    translate: -50% -100%;
    max-width: 88%;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: calc(min(4.7vw, 9.2vh) / var(--long, 1));
    font-weight: 300;
    line-height: 1.16;
    letter-spacing: -0.014em;
}
.proteusScene > .proteusMeta { left: 50%; top: 62.6%; translate: -50% 0; display: flex; gap: 30px; font-size: 16px; line-height: 24px; color: #d5e0ea; }
.proteusHero:not(.told) :is(.proteusAim, .proteusGo, .proteusLeft) { visibility: hidden; }

/* The rings: only where they would catch the light */
.proteusAim > i, ${desk} .itemDetailPage[data-proteus-seen] .btnPlay > .detailButton-content::before, ${desk} .itemDetailPage[data-proteus-seen] .btnPlay > .detailButton-content::after, ${desk} .videoOsdBottom .btnPause.btnPause::before, ${desk} .videoOsdBottom .btnPause.btnPause::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 50%;
    padding: 1.5px;
    pointer-events: none;
    background: radial-gradient(54% 26% at var(--lens-a, 50%) 0, rgba(228, 239, 249, 0.36), rgba(228, 239, 249, 0)), radial-gradient(62% 30% at var(--lens-b, 50%) 100%, rgba(244, 249, 253, 0.95), rgba(244, 249, 253, 0));
    mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
    transition: scale 0.35s cubic-bezier(0.2, 0, 0, 1), opacity 0.2s linear;
    opacity: 0.9;
}
.proteusAim > i:first-child, ${desk} .itemDetailPage[data-proteus-seen] .btnPlay > .detailButton-content::before, ${desk} .videoOsdBottom .btnPause.btnPause::before {
    inset: 19%;
    background: radial-gradient(62% 32% at var(--lens-a, 50%) 0, rgba(248, 251, 254, 1), rgba(248, 251, 254, 0)), radial-gradient(54% 26% at var(--lens-b, 50%) 100%, rgba(228, 239, 249, 0.36), rgba(228, 239, 249, 0));
}
.proteusAim > b {
    position: absolute;
    inset: calc(50% - 1px) -28% auto;
    height: 2px;
    background: radial-gradient(50% 50% at 50% 50%, rgba(236, 244, 251, 0.85), rgba(236, 244, 251, 0)) 0 0 / 17% 100% no-repeat, radial-gradient(50% 50% at 50% 50%, rgba(236, 244, 251, 0.85), rgba(236, 244, 251, 0)) 100% 0 / 17% 100% no-repeat;
    pointer-events: none;
}
.proteusAim:is(:hover, :focus-visible) > i { opacity: 1; scale: 1.035; }
.proteusAim:is(:hover, :focus-visible) > i:first-child { scale: 0.95; }
.proteusAim:active > i { scale: 0.98; }

/* The row below the stage: what is not chosen lies further away */
${desk} [data-proteus-rail].verticalSection {
    order: -1000 !important;
    margin-bottom: 26px;
}
${desk} [data-proteus-rail] .card.overflowBackdropCard { width: 16.6vw !important; }
${desk} [data-proteus-rail] :is(.sectionTitle, .sectionTitleTextButton) { font-size: 14px !important; font-weight: 400 !important; color: var(--proteus-soft); }
${desk} [data-proteus-rail] .sectionTitleContainer, ${desk} [data-proteus-rail] > .sectionTitle { min-height: 0; margin: 0; }
${desk} [data-proteus-rail] .cardScalable { transition: filter 0.35s linear; }
${desk} [data-proteus-rail] .cardText { transition: opacity 0.35s linear; }
${desk} [data-proteus-rail] [data-proteus-far="1"] .cardScalable { filter: brightness(0.66) saturate(0.86); }
${desk} [data-proteus-rail] [data-proteus-far="2"] .cardScalable { filter: brightness(0.5) saturate(0.76) blur(0.8px); }
${desk} [data-proteus-rail] [data-proteus-far="3"] .cardScalable { filter: brightness(0.4) saturate(0.7) blur(1.6px); }
${desk} [data-proteus-rail] :is([data-proteus-far="2"], [data-proteus-far="3"]) .cardText { opacity: 0.6; }

/* Titles */
${on} :is(.sectionTitle, .userPreferencesPage h2) { font-weight: 400; letter-spacing: 0; }
${on} :is(h1, h2, h3) { letter-spacing: 0; }
${on} .cardText-first { font-weight: 400; }

/* Pictures: no frame. The light comes with the pointer. */
${on} .cardBox:not(.visualCardBox) > .cardScalable::before {
    padding: 0;
    mask: none;
    box-shadow: none;
    background: rgba(7, 10, 14, 0.14);
}
@media (hover: hover) and (pointer: fine) {
    ${on} .cardBox:not(.visualCardBox):hover > .cardScalable::before {
        padding: 0;
        mask: none;
        background: radial-gradient(54% 2.4px at var(--proteus-x, 50%) 0, rgba(248, 252, 255, 0.98), rgba(248, 252, 255, 0)), radial-gradient(50% 2px at var(--proteus-x, 50%) 100%, rgba(214, 228, 242, 0.66), rgba(214, 228, 242, 0));
    }
}
${on} .card:focus-within > .cardBox:not(.visualCardBox) > .cardScalable::before,
${on} [data-proteus-far="0"] > .cardBox > .cardScalable::before {
    background: radial-gradient(54% 2.4px at 46% 0, rgba(248, 252, 255, 0.98), rgba(248, 252, 255, 0)), radial-gradient(50% 2px at 56% 100%, rgba(214, 228, 242, 0.66), rgba(214, 228, 242, 0));
}
${on} :is(.countIndicator, .playedIndicator) {
    background: rgba(9, 13, 18, 0.72) !important;
    box-shadow: none !important;
    color: #eaf1f8 !important;
}
${on} .cardImageContainer .itemProgressBar.itemProgressBar.itemProgressBar.itemProgressBar { height: 2px !important; margin: 0 9px 8px !important; background: rgba(214, 228, 242, 0.24) !important; }
${on} .quality-overlay-container .quality-overlay-label.quality-overlay-label { background: rgba(9, 13, 18, 0.55) !important; font-weight: 400 !important; }

/* Buttons and fields */
${on} :is(${controls}) {
    --lens-at: var(--proteus-x, 42%);
}
${on} :is(.raised, .fab, .MuiButton-contained):not(.button-submit):not(.button-delete):not(.btnPlay):not(.MuiButton-containedPrimary),
${on} .MuiButton-outlined,
${on} .smart-search-btn:not(.active) {
    background: var(--lens-light), var(--lens-gleam) !important;
    box-shadow: none !important;
}
${on} :is(.raised, .MuiButton-contained, .MuiButton-outlined, .MuiButton-text) { border-radius: 99px !important; font-weight: 400; }
${on} :is(.raised, .fab, .MuiButton-contained, .MuiButton-outlined, .smart-search-btn):hover {
    background: radial-gradient(56% 2.6px at 42% 0, #fff, rgba(255, 255, 255, 0)), radial-gradient(52% 2.2px at 60% 100%, rgba(224, 236, 247, 0.8), rgba(224, 236, 247, 0)), radial-gradient(56% 90% at 58% 116%, rgba(178, 206, 236, 0.2), rgba(178, 206, 236, 0)) !important;
}
${on} :is(.button-submit, .MuiButton-containedPrimary, .MuiButtonGroup-contained .MuiButton-contained, .smart-search-btn.active) {
    background: radial-gradient(58% 2.8px at 42% 0, #fff, rgba(255, 255, 255, 0)), radial-gradient(54% 2.4px at 60% 100%, rgba(236, 244, 251, 0.9), rgba(236, 244, 251, 0)), radial-gradient(70% 110% at 50% 118%, rgba(190, 216, 242, 0.3), rgba(190, 216, 242, 0.05)) !important;
    box-shadow: none !important;
    color: #fff !important;
}
${on} :is(.emby-input, .emby-textarea, .emby-select, .proteusList) {
    background: radial-gradient(50% 1.6px at 50% 100%, rgba(208, 224, 240, 0.62), rgba(208, 224, 240, 0)), radial-gradient(50% 90% at 50% 122%, rgba(178, 206, 236, 0.09), rgba(178, 206, 236, 0)) !important;
    box-shadow: none !important;
}
${on} :is(.emby-input, .emby-textarea, .emby-select):is(:hover, :focus) {
    background: radial-gradient(56% 2.2px at 50% 100%, #fff, rgba(255, 255, 255, 0)), radial-gradient(56% 100% at 50% 122%, rgba(178, 206, 236, 0.17), rgba(178, 206, 236, 0)) !important;
}
${on} :is(.emby-input, .emby-textarea, .emby-select, .smart-search-input):focus { box-shadow: none !important; }
${on} .MuiFilledInput-root, ${on} .MuiOutlinedInput-root {
    background: radial-gradient(50% 1.6px at 50% 100%, rgba(208, 224, 240, 0.62), rgba(208, 224, 240, 0)), radial-gradient(50% 90% at 50% 122%, rgba(178, 206, 236, 0.09), rgba(178, 206, 236, 0)) !important;
    box-shadow: none !important;
}

/* Menus and dialogs need a dark ground to be read. It has no frame, only light on two edges. */
${on} :is(.MuiMenu-paper, .MuiPopover-paper, .MuiDialog-paper, .MuiAutocomplete-paper),
${on} .dialog:not(.dialog-fullscreen):not(.dialog-fullscreen-lowres) {
    background: radial-gradient(44% 2.2px at 36% 0, rgba(244, 249, 253, 0.92), rgba(244, 249, 253, 0)), radial-gradient(42% 1.8px at 66% 100%, rgba(208, 224, 240, 0.5), rgba(208, 224, 240, 0)), radial-gradient(60% 30% at 64% 108%, rgba(178, 206, 236, 0.07), rgba(178, 206, 236, 0)), rgba(8, 12, 17, 0.86) !important;
    backdrop-filter: blur(22px);
    box-shadow: var(--proteus-drop) !important;
}
${on} .MuiDrawer-paper { box-shadow: none; }
${on} :is(.actionSheetMenuItem, .MuiMenuItem-root):hover { background: var(--lens-gleam), rgba(178, 204, 232, 0.05) !important; }
${on} .toastVisible { background: var(--lens-light), var(--proteus-solid) !important; box-shadow: var(--proteus-drop); }
${on} .dialog :is(.formDialogHeader, .formDialogFooter):not(.formDialogHeader-clear):not(.formDialogFooter-clear) { box-shadow: none; }

/* Settings: groups are told apart by room and by one fading line above each */
${on} .userPreferencesPage form > .MuiStack-root > .MuiStack-root:has(> h2),
${on} .userPreferencesPage .settingsContainer .verticalSection:not(.verticalSection .verticalSection):not(:empty),
${on} .userPreferencesPage .verticalSection:has(> .listItem-border) {
    border-radius: 0;
    background: radial-gradient(50% 1.6px at 40% 0, rgba(208, 224, 240, 0.5), rgba(208, 224, 240, 0));
    box-shadow: none;
}
${on} .jtLockNote { background: none; }
${on} .proteusAbout.proteusAbout { border-radius: 0; background: radial-gradient(50% 1.6px at 40% 0, rgba(208, 224, 240, 0.5), rgba(208, 224, 240, 0)); box-shadow: none; }
${on} #loginPage > .proteusCard { background: none !important; box-shadow: none !important; }

/* The page of a film: the picture at the right, everything about it at the left */
${desk} .itemDetailPage[data-proteus-seen] .itemBackdrop { display: none !important; }
${desk} .itemDetailPage[data-proteus-seen] .detailLogo { display: none !important; }
${desk} .itemDetailPage[data-proteus-seen="picture"] .detailImageContainer { display: none !important; }
/* Without a picture to look at through the lens, the poster takes its place */
${desk} .itemDetailPage[data-proteus-seen="poster"] .detailImageContainer {
    position: absolute !important;
    inset: 9.5vh 6.4vw auto auto !important;
    width: min(23vw, 340px);
    height: auto;
    margin: 0 !important;
    padding: 0 !important;
}
${desk} .itemDetailPage[data-proteus-seen="poster"] .detailImageContainer .card {
    position: static !important;
    width: 100% !important;
    max-width: none !important;
    margin: 0 !important;
    padding: 0 !important;
    translate: none;
    transform: none !important;
}
${desk} .itemDetailPage[data-proteus-seen="poster"] .detailImageContainer :is(.cardScalable, .cardPadder, .cardImageContainer, .cardContent):not([style*="url("]) { background-color: rgba(178, 204, 232, 0.05) !important; }
${desk} .itemDetailPage[data-proteus-seen] .detailPageWrapperContainer { margin-top: 0 !important; }
${desk} .itemDetailPage[data-proteus-seen] .detailPagePrimaryContainer {
    display: flex !important;
    flex-direction: column;
    align-items: flex-start;
    box-sizing: border-box;
    min-height: calc(100vh - 56px - 96px);
    padding: 9.5vh 0 40px 6.4vw !important;
    position: relative;
    width: 100%;
    background: none !important;
}
${desk} .itemDetailPage[data-proteus-seen] :is(.detailRibbon, .infoWrapper, .detailPagePrimaryContent, .detailSection, .detailSectionContent) { display: contents !important; }
:where(${desk} .itemDetailPage[data-proteus-seen] :is(.detailRibbon, .infoWrapper, .detailPagePrimaryContent, .detailSection, .detailSectionContent)) > * { order: 9; max-width: min(49vw, 780px); }
/* Episodes, films of a collection, songs: below, in the full width of the page */
${desk} .itemDetailPage[data-proteus-seen] .detailPagePrimaryContainer :is(.verticalSection, .series-episodes-section, .collectionItems) {
    order: 20;
    align-self: stretch;
    max-width: none;
    margin: 34px 0 0 calc(3.3vw - 6.4vw) !important;
    padding-right: 3.3vw;
}
${desk} .itemDetailPage[data-proteus-seen] .detailPagePrimaryContainer :is(.series-episodes-section, .collectionItems):empty { display: none; }
${desk} .itemDetailPage[data-proteus-seen] .detailPagePrimaryContainer :is(.verticalSection, .series-episodes-section, .collectionItems) .verticalSection { margin: 0 0 24px !important; padding-right: 0; }
${desk} .itemDetailPage[data-proteus-seen] .nameContainer {
    order: 1;
    position: static !important;
    display: block !important;
    margin: 0 !important;
    max-width: min(54vw, 860px);
}
${desk} .itemDetailPage[data-proteus-seen] .nameContainer h1 {
    margin: 0 !important;
    font-size: clamp(34px, min(5vw, 9.4vh) / var(--long, 1), 96px) !important;
    font-weight: 300;
    line-height: 1.08;
    letter-spacing: -0.018em;
    text-wrap: balance;
    white-space: normal;
    color: #f0f5fa;
}
${desk} .itemDetailPage[data-proteus-seen] .nameContainer :is(h1, h3) :is(a, bdi, button) { font-weight: inherit !important; }
${desk} .itemDetailPage[data-proteus-seen] .nameContainer h3 { margin: 10px 0 0 !important; font-size: 22px !important; font-weight: 400; color: #d5e0ea; }
${desk} .itemDetailPage[data-proteus-seen] .itemMiscInfo { order: 2; position: static !important; margin: 18px 0 0 !important; flex-wrap: wrap; gap: 6px 4px; max-width: 46vw; color: #cfdbe6; }
${desk} .itemDetailPage[data-proteus-seen] .itemMiscInfo-secondary { order: 3; margin-top: 6px !important; }
${desk} .itemDetailPage[data-proteus-seen] .detailSectionContent > * { order: 8; max-width: 34em; }
${desk} .itemDetailPage[data-proteus-seen] .detailSectionContent > :is(.tagline, .overview, .overview-controls) { order: 4; }
${desk} .itemDetailPage[data-proteus-seen] .detailSectionContent > .tagline { margin: 20px 0 0; font-weight: 400; font-size: 17px; color: #dfe8f0; }
${desk} .itemDetailPage[data-proteus-seen] .detailSectionContent > .overview { margin: 14px 0 0; font-size: 16px; line-height: 1.58; color: #aebccb; }
${desk} .itemDetailPage[data-proteus-seen] .detailSectionContent > .overview p { margin: 0; }
${desk} .itemDetailPage[data-proteus-seen] .detailSectionContent > .overview:has(+ .overview-controls .overview-expand:not(.hide)) { max-height: 7.9em; overflow: hidden; }
${desk} .itemDetailPage[data-proteus-seen] .detailSectionContent > :is(.itemTags, .itemExternalLinks, .itemGenres) { font-size: 14px; line-height: 1.7; color: #8699aa; }
${desk} .itemDetailPage[data-proteus-seen] .detailSectionContent > :is(.itemTags, .itemExternalLinks, .itemGenres) a { font-weight: 400; color: #b4c4d3; }
${desk} .itemDetailPage[data-proteus-seen] .mainDetailButtons {
    order: 5;
    align-items: center;
    gap: 4px;
    margin: 26px 0 18px 26px !important;
    padding: 0 !important;
    background: none !important;
    box-shadow: none;
    backdrop-filter: none !important;
}
${desk} .itemDetailPage[data-proteus-seen] .mainDetailButtons > .detailButton:not(.btnPlay) { border-radius: 50% !important; width: 44px; min-width: 0; height: 44px; margin: 0 !important; padding: 0 !important; justify-content: center; color: #cfdbe6; }
${desk} .itemDetailPage[data-proteus-seen] .mainDetailButtons > .detailButton:not(.btnPlay):hover { background: radial-gradient(60% 34% at 50% 0, rgba(240, 247, 253, 0.12), transparent), radial-gradient(60% 40% at 50% 100%, rgba(190, 214, 240, 0.16), transparent) !important; color: #fff; }
${desk} .itemDetailPage[data-proteus-seen] .trackSelections { order: 6; margin: 8px 0 0 !important; padding: 0 !important; width: min(460px, 100%); background: none !important; box-shadow: none; }
${desk} .itemDetailPage[data-proteus-seen] .trackSelections .selectLabel { min-width: 92px; color: #8699aa; }
${desk} .itemDetailPage[data-proteus-seen] .itemDetailsGroup { order: 7; margin: 18px 0 0 !important; max-width: 44em; }
${desk} .itemDetailPage[data-proteus-seen] .itemDetailsGroup .detailsGroupItem { padding: 0 !important; margin: 0 0 6px !important; background: none !important; }
${desk} .itemDetailPage[data-proteus-seen] .itemDetailsGroup .label { min-width: 92px; color: #8699aa; }
${on} :is(.detailSectionContent, .trackSelections, .detailsGroupItem) { box-shadow: none; }

/* Play: the ring of the lens. Its word stands next to it. */
${desk} .itemDetailPage[data-proteus-seen] .mainDetailButtons > .btnPlay.btnPlay {
    position: relative !important;
    inset: auto !important;
    translate: none !important;
    transform: none !important;
    flex: none;
    width: 92px !important;
    min-width: 0;
    height: 92px !important;
    margin: 0 124px 0 0 !important;
    padding: 0 !important;
    overflow: visible;
    border-radius: 50% !important;
    background: none !important;
    color: #f4f8fc !important;
    font-size: 0 !important;
}
${desk} .itemDetailPage[data-proteus-seen] .btnPlay > .detailButton-content { position: absolute; inset: 0; display: grid; place-items: center; width: auto; height: auto; }
${desk} .itemDetailPage[data-proteus-seen] .btnPlay .detailButton-icon { font-size: 30px !important; width: 30px; height: 30px; }
${desk} .itemDetailPage[data-proteus-seen] .btnPlay.btnPlay::after { position: absolute; left: 124px; font-size: 16.5px; font-weight: 400; }
${desk} .itemDetailPage[data-proteus-seen] .btnPlay.btnPlay::before {
    content: "";
    position: absolute;
    display: block;
    inset: calc(50% - 1px) -26% auto;
    width: auto;
    height: 2px;
    background: radial-gradient(50% 50% at 50% 50%, rgba(236, 244, 251, 0.85), rgba(236, 244, 251, 0)) 0 0 / 17% 100% no-repeat, radial-gradient(50% 50% at 50% 50%, rgba(236, 244, 251, 0.85), rgba(236, 244, 251, 0)) 100% 0 / 17% 100% no-repeat;
}

/* The player. The lens closes around the film while the controls are there, and opens when they go. */
.proteusVeil { display: none; }
${on} #videoOsdPage > .proteusVeil {
    display: block;
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
}
${on} .proteusVeil > canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    transition: opacity 0.45s linear, transform 0.6s cubic-bezier(0.2, 0, 0, 1);
}
${on} .proteusVeil > .open { transform: scale(1.16); }
${on} #videoOsdPage:has(> .videoOsdBottom-maincontrols:not(.hide):not(.videoOsdBottom-hidden)) > .proteusVeil:not(.aside) > .open,
${on} #videoOsdPage:has(> .videoOsdBottom-maincontrols:not(.hide):not(.videoOsdBottom-hidden)) > .proteusVeil.aside > .aside { opacity: 1; transform: none; }
${on} .osdHeader { background: none !important; }
${desk} .videoOsdBottom.videoOsdBottom { padding: 0 8vw 20px !important; background: none !important; }
${desk} .osdHeader .MuiToolbar-root { padding-inline: calc(8vw - 14px) !important; }
${desk} .videoOsdBottom .osdControls .mdl-slider-container.flex-grow { margin-inline: -8px 86px !important; }
${desk} .videoOsdBottom .buttons { position: relative; height: 92px; padding: 0 !important; margin: 0; }
${desk} .videoOsdBottom .buttons > div:first-child { position: absolute; left: 50%; top: 0; height: 92px; align-items: center; translate: -50% 0; }
${desk} .videoOsdBottom .osdTimeText { margin: 0; }
${desk} .videoOsdBottom .buttons:not(:has(#je-osd-rating-container)) > .osdTimeText, ${desk} .videoOsdBottom .buttons > #je-osd-rating-container { margin-inline-end: auto !important; }
${desk} .videoOsdBottom .osdTimeText .proteusClock { position: absolute; right: 0; top: -26px; font-size: 16px; }
${desk} .videoOsdBottom .osdTimeText .proteusClock > span + span { color: #c6d4e1; }
${on}.transparentDocument .dialogBackdrop { opacity: 0.12 !important; }
${desk} .videoOsdBottom .osdTimeText .proteusClock > span:first-child { display: none; }
${desk} .videoOsdBottom .paper-icon-button-light { border-radius: 50%; }
${desk} .videoOsdBottom .paper-icon-button-light:hover { background: radial-gradient(60% 34% at 50% 0, rgba(240, 247, 253, 0.12), transparent), radial-gradient(60% 40% at 50% 100%, rgba(190, 214, 240, 0.16), transparent) !important; }
${desk} .videoOsdBottom .btnPause.btnPause { position: relative; width: 84px; height: 84px; margin: 0 20px; background: none !important; }
${desk} .videoOsdBottom .osdVolumeSliderContainer { display: none; }
/* The line */
${desk} .videoOsdBottom .osdPositionSlider ~ .mdl-slider-background-flex-container .mdl-slider-background-flex.mdl-slider-background-flex.mdl-slider-background-flex { height: 1px !important; margin-top: 0; border-radius: 0; background: linear-gradient(90deg, rgba(206, 222, 238, 0.12), rgba(206, 222, 238, 0.36) 8%, rgba(206, 222, 238, 0.36) 90%, rgba(206, 222, 238, 0.12)) !important; }
${desk} .videoOsdBottom .osdPositionSlider.mdl-slider.mdl-slider.mdl-slider::-webkit-slider-thumb {
    width: 16px !important;
    height: 16px !important;
    margin-top: 0 !important;
    opacity: 1;
    box-shadow: 0 0 14px 5px rgba(206, 226, 246, 0.2) !important;
    background: radial-gradient(circle 4px at 50% 50%, #fff 78%, rgba(255, 255, 255, 0)) !important;
}
${desk} .videoOsdBottom .sliderContainer.sliderContainer.sliderContainer .sliderMarker.sliderMarker.sliderMarker {
    width: 5px !important;
    height: 5px !important;
    margin-left: -2.5px !important;
    border-radius: 50% !important;
    background: #dfeaf4 !important;
    box-shadow: 0 0 9px 2px rgba(206, 226, 246, 0.3);
    transform: translateY(-2px) !important;
}
.proteusNow, .proteusVolume { display: none; }
/* The time, and a short bar on both sides of the point */
${desk} .proteusNow { display: block; position: absolute; top: 50%; width: 0; height: 0; pointer-events: none; }
${desk} .proteusNow > b {
    position: absolute;
    left: 0;
    bottom: 17px;
    translate: -50% 0;
    font-weight: 400;
    font-size: 16px;
    line-height: 22px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    color: #f0f5fa;
    transition: opacity 0.12s linear;
}
${desk} .sliderContainer:hover > .proteusNow > b { opacity: 0; }
${desk} .proteusNow::before, ${desk} .proteusNow::after {
    content: "";
    position: absolute;
    left: -18px;
    top: -11px;
    width: 1.6px;
    height: 22px;
    background: linear-gradient(rgba(255, 255, 255, 0), #fff, rgba(255, 255, 255, 0));
}
${desk} .proteusNow::after { left: 16.4px; opacity: 0.6; }
${desk} .proteusVolume {
    display: block;
    position: absolute;
    right: 0;
    top: 0;
    width: 170px;
    height: 100%;
    clip-path: inset(22% 0 28%);
    cursor: pointer;
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.3s linear;
}
${desk} .proteusVolume > svg { position: absolute; left: 0; top: 0; width: 170px; height: 100%; fill: #e2ecf5; }
${desk} .proteusVolume path { fill: none; }
${desk} #videoOsdPage:has(> .videoOsdBottom-maincontrols:not(.hide):not(.videoOsdBottom-hidden)) > .proteusVolume { opacity: 0.8; pointer-events: auto; }
${desk} #videoOsdPage:has(> .videoOsdBottom-maincontrols:not(.hide):not(.videoOsdBottom-hidden)) > .proteusVolume:hover { opacity: 1; }

/* The logo between the two rings of the lens */
${on} .proteusWelcome > span::before, ${on} .proteusWelcome > span::after {
    content: "";
    position: absolute;
    left: 50%;
    top: 39%;
    z-index: 2;
    width: 100%;
    aspect-ratio: 1;
    translate: -50% -50%;
    padding: 1.5px;
    border-radius: 50%;
    pointer-events: none;
    background: radial-gradient(54% 26% at 50% 0, rgba(228, 239, 249, 0.3), rgba(228, 239, 249, 0)), radial-gradient(62% 30% at 50% 100%, rgba(244, 249, 253, 0.85), rgba(244, 249, 253, 0));
    mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
}
${on} .proteusWelcome > span::before {
    width: 66%;
    background: radial-gradient(62% 32% at 50% 0, rgba(248, 251, 254, 0.95), rgba(248, 251, 254, 0)), radial-gradient(54% 26% at 50% 100%, rgba(228, 239, 249, 0.34), rgba(228, 239, 249, 0));
}
/* The rings come up around the logo that the start picture left there */
${on} .proteusWelcome > span::before, ${on} .proteusWelcome > span::after { animation: proteusSeen 0.7s 0.05s ease-out both; }
${on} .proteusWelcome { background: radial-gradient(60vmax 44vmax at 50% 46%, #121b25, #0b1016 56%, #070a0e); }
${on} .proteusWelcome > :is(p, form) { top: calc(50% + 124px); }
${on} .proteusWelcome > p { font-weight: 300; }
${on} .proteusWelcome input {
    border-radius: 6px;
    background: radial-gradient(50% 1.6px at 50% 100%, rgba(208, 224, 240, 0.72), rgba(208, 224, 240, 0)), radial-gradient(50% 90% at 50% 122%, rgba(178, 206, 236, 0.11), rgba(178, 206, 236, 0));
    box-shadow: none;
}
${on} .proteusWelcome button {
    border-radius: 99px;
    font-weight: 400;
    background: var(--lens-light), var(--lens-gleam);
    box-shadow: none;
    color: #eef3f8;
}
${on} .proteusWelcome button[type=submit] { background: radial-gradient(58% 2.8px at 42% 0, #fff, rgba(255, 255, 255, 0)), radial-gradient(54% 2.4px at 60% 100%, rgba(236, 244, 251, 0.9), rgba(236, 244, 251, 0)), radial-gradient(70% 110% at 50% 118%, rgba(190, 216, 242, 0.3), rgba(190, 216, 242, 0.05)); }
${on} #loginPage :is(.raised, .button-submit) + .raised, ${on} #loginPage .btnQuick { margin-top: 14px; }
/* The pages to connect to a server, see find-webclient.html, and to sign in */
${on} body:has(> #container > .logo) { background: radial-gradient(70vmax 52vmax at 50% 42%, #0c1218, #090d12 58%, #070a0e) fixed; }
${on} :is(#container > .logo, .proteusLogo)::before, ${on} :is(#container > .logo, .proteusLogo)::after {
    content: "";
    position: absolute;
    left: 50%;
    top: 39%;
    width: 66%;
    aspect-ratio: 1;
    translate: -50% -50%;
    padding: 1.5px;
    border-radius: 50%;
    pointer-events: none;
    background: radial-gradient(62% 32% at 50% 0, rgba(248, 251, 254, 0.9), rgba(248, 251, 254, 0)), radial-gradient(54% 24% at 50% 100%, rgba(228, 239, 249, 0.3), rgba(228, 239, 249, 0));
    mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
    animation: proteusSeen 0.7s ease-out both;
}
/* (its lower half would run through the name) */
${on} :is(#container > .logo, .proteusLogo)::after { width: 100%; background: radial-gradient(54% 26% at 50% 0, rgba(228, 239, 249, 0.36), rgba(228, 239, 249, 0)); }
${on} #connect-form > #title { font-weight: 400; }
${on} #connect-form > #address {
    margin-bottom: 1.6em;
    border-radius: 6px;
    background: radial-gradient(50% 1.8px at 50% 100%, rgba(208, 224, 240, 0.66), rgba(208, 224, 240, 0)), radial-gradient(50% 90% at 50% 122%, rgba(178, 206, 236, 0.1), rgba(178, 206, 236, 0));
    box-shadow: none;
}
${on} #connect-form > #address:focus { background: radial-gradient(56% 2.4px at 50% 100%, #fff, rgba(255, 255, 255, 0)), radial-gradient(56% 100% at 50% 122%, rgba(178, 206, 236, 0.17), rgba(178, 206, 236, 0)); }
${on} #connect-form > button {
    border-radius: 99px;
    font-weight: 400;
    color: #fff;
    background: radial-gradient(48% 2.8px at 42% 0, #fff, rgba(255, 255, 255, 0)), radial-gradient(46% 2.4px at 60% 100%, rgba(236, 244, 251, 0.9), rgba(236, 244, 251, 0)), radial-gradient(60% 110% at 50% 118%, rgba(190, 216, 242, 0.28), rgba(190, 216, 242, 0.03));
    box-shadow: none;
}
${on} #connect-form > #status { margin-bottom: 1.4em; }
${on} #connect-form > button:focus-visible { outline: 1px solid rgba(214, 226, 238, 0.36); }
${on} #connect-form > button:disabled { color: rgba(206, 220, 233, 0.5); background: var(--lens-light); opacity: 0.8; }
@media (prefers-reduced-motion: reduce) {
    ${on} .proteusWelcome > span::before, ${on} .proteusWelcome > span::after { animation: none; }
    ${on} :is(.proteusStage, .proteusStage *, .proteusVeil *, .proteusHere, .proteusAim i) { animation: none !important; transition: none !important; }
}
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
    ${on} { --proteus-soft: #d5e0ea; }
    ${on} :is(.MuiMenu-paper, .MuiPopover-paper, .MuiDialog-paper), ${on} .dialog:not(.dialog-fullscreen) { background: #0b1016 !important; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.5) !important; }
}
`;
    // Only made once it is needed
    let sheet = null;
    const makeSheet = () => {
        sheet = new CSSStyleSheet();
        sheet.replaceSync(css());
        return sheet;
    };

    // The logo stands in the middle of the bar, if there is room for it
    const centre = () => {
        for (const bar of document.querySelectorAll('.MuiAppBar-root:not(.osdHeader) > .MuiToolbar-root')) {
            const stack = bar.querySelector(':scope > .MuiStack-root'), first = stack?.querySelector(':scope > a');
            if (!first) continue;
            const last = [...stack.querySelectorAll(':scope > :is(a, button)')].at(-1), box = bar.getBoundingClientRect(), middle = box.left + box.width / 2;
            const free = e => {
                const { left, right, width } = e.getBoundingClientRect();
                return !width || right < middle - 44 || left > middle + 44;
            };
            bar.toggleAttribute('data-proteus-centre', free(last) && [...bar.querySelectorAll('button, a')].every(e => stack.contains(e) || free(e)));
        }
    };

    const enter = page => {
        if (!isOn()) return;
        place();
        if (page?.id === 'videoOsdPage') {
            dressPlayer(page);
            watchMenus.observe(document.body, { childList: true });
            return;
        }
        watchMenus.disconnect();
        if (page?.matches('.homePage')) lookHome(page);
        else clearInterval(looking);
        follow();
        setTimeout(centre, 60);
        setTimeout(centre, 900);
    };
    const pictures = new MutationObserver(follow);
    const watch = () => {
        const container = document.querySelector('.backdropContainer');
        if (container && container !== watch.at) {
            watch.at = container;
            pictures.disconnect();
            pictures.observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
        }
    };
    document.addEventListener('viewshow', e => {
        watch();
        enter(e.target);
    });
    let sized = 0;
    window.addEventListener('resize', () => {
        clearTimeout(sized);
        sized = setTimeout(() => {
            if (!isOn()) return;
            shown = '';
            const page = pageOf();
            if (page?.matches('.homePage')) lookHome(page);
            if (hero?.chosen) {
                const card = hero.chosen;
                hero.chosen = null;
                hero.choose(card);
            }
            follow();
            centre();
        }, 180);
    });

    const apply = () => {
        const now = isOn();
        if (now) document.documentElement.dataset.proteus = 'lens';
        else delete document.documentElement.dataset.proteus;
        const others = document.adoptedStyleSheets.filter(s => s !== sheet);
        document.adoptedStyleSheets = now ? [...others, sheet ?? makeSheet()] : others;
        if (now) {
            watch();
            enter(pageOf());
        } else {
            dropHero();
            show('');
            for (const e of document.querySelectorAll('.proteusVeil, .proteusNow, .proteusVolume')) e.remove();
        }
    };
    const start = () => {
        apply();
        let before = isOn();
        window.jmpInfo.settingsUpdate?.push(section => {
            if (section !== 'main' || isOn() === before) return;
            before = isOn();
            apply();
        });
    };
    if (document.documentElement) start();
    else new MutationObserver((_, watcher) => {
        if (!document.documentElement) return;
        watcher.disconnect();
        start();
    }).observe(document, { childList: true });
})();
