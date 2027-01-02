// The theme "Proteus Lens": the simple layout of Proteus with finer details.
//
// - The picture of a film fades into the dark like the light at the edge of a lens.
// - There are no panels. Where glass would catch the light there is a highlight, and nothing else.
// - The home page starts with the film that is chosen in its first row.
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

    // ---- Pictures ----

    // Measured in the view through the binoculars in the film "Dune": how much is left of red, green
    // and blue, from the edge to the middle. Red goes first and blue last, so the edge turns blue.
    const FALL = [[0, 0, 0], [.008, .011, .014], [.022, .029, .036], [.043, .062, .08], [.098, .12, .158], [.196, .218, .28],
        [.416, .44, .505], [.623, .626, .672], [.826, .822, .842], [.938, .932, .942], [.984, .983, .987], [1, 1, 1]];
    const DEEP = [7, 10, 14];       // The dark that it fades into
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

    // A picture lies at the top right and is this wide, in parts of the window. In parts of the picture:
    // nothing is left of it at side[0] and foot[0], and it is complete from side[1] and foot[1] on.
    const FADES = {
        home: { wide: 0.76, side: [0, 0.5], foot: [1, 0.42], head: [-0.2, 0.12], dim: 0.06, up: 0.25 },
        film: { wide: 0.8, side: [0.02, 0.56], foot: [1, 0.46], head: [-0.2, 0.12], dim: 0.06, up: 0.25 },
        page: { wide: 1, foot: [0.95, 0.1], dim: 0.85, up: 0.3 }
    };
    const MAP = [256, 144];
    const canvasOf = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
    // One as large as the window takes 8 MB. Left to itself, the browser keeps them until it goes through all of its memory,
    // and does that again and again while new ones come: 18 times within four seconds.
    const free = canvas => { if (canvas) canvas.width = canvas.height = 0; };
    const each = (fade, put) => {
        table ??= Array.from({ length: FINE + 1 }, (_, i) => [0, 1, 2].map(k => smooth(i / FINE, k)));
        const [w, h] = MAP, canvas = canvasOf(w, h), pen = canvas.getContext('2d'), picture = pen.createImageData(w, h), d = picture.data;
        const between = (ends, v) => table[ends ? Math.round(clamp((v - ends[0]) / (ends[1] - ends[0])) * FINE) : FINE];
        for (let j = 0, n = 0; j < h; j++) {
            const y = (j + 0.5) / h, foot = between(fade.foot, y), head = between(fade.head, y);
            for (let i = 0; i < w; i++, n += 4) {
                // (it leans a little, so that nobody sees an upright edge)
                const side = between(fade.side, (i + 0.5) / w - 0.14 * y * y);
                put(d, n, ...side.map((v, k) => v * foot[k] * head[k]));
            }
        }
        pen.putImageData(picture, 0, 0);
        return canvas;
    };
    const MAPS = {
        // What is left of each colour, and what the dark adds
        light: fade => each(fade, (d, n, r, g, b) => { d[n] = r * 255 + 0.5; d[n + 1] = g * 255 + 0.5; d[n + 2] = b * 255 + 0.5; d[n + 3] = 255; }),
        dark: fade => each(fade, (d, n, r, g, b) => { d[n] = DEEP[0] * (1 - r) + 0.5; d[n + 1] = DEEP[1] * (1 - g) + 0.5; d[n + 2] = DEEP[2] * (1 - b) + 0.5; d[n + 3] = 255; }),
        // How soft the picture is
        soft: fade => each({ side: fade.side }, (d, n, r) => { d[n + 3] = 255 * step(0.04, 0.45, 1 - r); }),
        softer: fade => each({ side: fade.side }, (d, n, r) => { d[n + 3] = 255 * step(0.2, 0.85, 1 - r); })
    };
    const maps = new Map();
    const mapOf = (kind, name) => {
        const key = `${kind} ${name}`;
        if (!maps.has(key)) maps.set(key, MAPS[name](FADES[kind]));
        return maps.get(key);
    };
    // Those for a film are made while nobody does anything, and not when the first film is opened
    const makeMaps = () => {
        const next = Object.keys(MAPS).find(name => !maps.has(`film ${name}`));
        if (next) requestIdleCallback(() => { mapOf('film', next); makeMaps(); });
    };

    // Fine grain. It also hides the steps that such dark colours would have.
    const noise = most => {
        const picture = new ImageData(256, 256), d = new Uint32Array(picture.data.buffer), some = new Uint32Array(8192);
        for (let i = 0; i < some.length; i++) {
            const v = Math.random() + Math.random() - 1;
            some[i] = Math.abs(v) * most << 24 | (v > 0 ? 0xffffff : 0);
        }
        // Each line starts somewhere else in them. Nobody sees that, and it takes an eighth of the time.
        for (let i = 0; i < d.length; i += 256) {
            const from = Math.floor(Math.random() * (some.length - 256));
            d.set(some.subarray(from, from + 256), i);
        }
        return picture;
    };
    let fine = null, grain = null;
    const drawGrain = () => {
        if (grain) return grain;
        grain = canvasOf(256, 256);
        grain.getContext('2d').putImageData(fine ??= noise(6), 0, 0);
        return grain;
    };

    // A short address for a picture that styles use. As a "data:" address it would be 116,000 letters long, and the
    // browser reads all of them again whenever the light on a button moves. The file is a plain BMP, straight from
    // the numbers: to pack it, or to read it back from a canvas, took a fifth of a second of each start on a
    // computer that saves power.
    const linkTo = ({ width, height, data }) => {
        const head = new DataView(new ArrayBuffer(122));
        const put = (at, ...values) => values.forEach((v, i) => head.setUint32(at + i * 4, v, true));
        head.setUint16(0, 0x4d42, true);                        // "BM"
        put(2, 122 + data.length, 0, 122, 108, width, -height);  // (a negative height: from the top down)
        head.setUint16(26, 1, true);
        head.setUint16(28, 32, true);
        put(30, 3, data.length, 0, 0, 0, 0, 0xff, 0xff00, 0xff0000, 0xff000000, 0x73524742);    // where each colour is
        return URL.createObjectURL(new Blob([head, data], { type: 'image/bmp' }));
    };

    // Draws the picture of a film with its soft edges
    const draw = (canvas, image, kind) => {
        const { width: w, height: h } = canvas, fade = FADES[kind], pen = canvas.getContext('2d', { alpha: false });
        const wide = Math.round(w * fade.wide), high = fade.wide < 1 ? Math.min(h, Math.round(wide * 9 / 16)) : h, left = w - wide;
        const size = Math.max(wide / image.naturalWidth, high / image.naturalHeight), [iw, ih] = [wide / size, high / size];
        pen.fillStyle = `rgb(${DEEP})`;
        pen.fillRect(0, 0, w, h);
        pen.imageSmoothingQuality = 'high';
        pen.drawImage(image, (image.naturalWidth - iw) / 2, (image.naturalHeight - ih) * fade.up, iw, ih, left, 0, wide, high);
        const over = (picture, how) => {
            pen.globalCompositeOperation = how;
            pen.drawImage(picture, left, 0, wide, high);
            pen.globalCompositeOperation = 'source-over';
        };
        // Two softer versions of it: making a picture small and large again is the cheapest blur
        // (the last one doesn't need the full size either: there is nothing fine in it)
        if (fade.side) for (const [i, sizes] of [[150, 450], [44, 132, 396]].entries()) {
            let from = canvas, part = [left, 0, wide, high];
            for (const width of sizes) {
                const next = canvasOf(width, Math.round(width * high / wide)), to = next.getContext('2d');
                to.imageSmoothingQuality = 'high';
                to.drawImage(from, ...part, 0, 0, next.width, next.height);
                if (from !== canvas) free(from);
                [from, part] = [next, [0, 0, next.width, next.height]];
            }
            const to = from.getContext('2d');
            to.globalCompositeOperation = 'destination-in';
            to.drawImage(mapOf(kind, i ? 'softer' : 'soft'), 0, 0, from.width, from.height);
            over(from, 'source-over');
            free(from);
        }
        pen.fillStyle = `rgba(${DEEP},${fade.dim})`;
        pen.fillRect(left, 0, wide, high);
        over(mapOf(kind, 'light'), 'multiply');
        over(mapOf(kind, 'dark'), 'lighter');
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
    let shown = '', job = 0;
    const lasts = {};           // the last picture of each kind, for coming back
    // (measured when it costs nothing, and not in the middle of a change to another page)
    let room = null;
    const measure = () => { room = [document.documentElement.clientWidth, document.documentElement.clientHeight, innerWidth, innerHeight]; };
    const sizeOf = () => {
        if (room?.[2] !== innerWidth || room[3] !== innerHeight) measure();
        const [w, h] = room, k = Math.min(devicePixelRatio || 1, 1920 / w);
        return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
    };
    const fits = canvas => canvas.width === sizeOf()[0] && canvas.height === sizeOf()[1];
    const paint = async (canvas, key) => {
        const [kind, address] = [key.slice(0, key.indexOf('|')), key.slice(key.indexOf('|') + 1)];
        let last = lasts[kind];
        if (last?.dataset.lens !== key || !fits(last)) {
            // (a library has another picture each time, so drawing it would be for nothing)
            if (kind !== 'home') return;
            const image = await load(address);
            if (!lasts.home?.isConnected) free(lasts.home);
            last = lasts.home = canvasOf(...sizeOf());
            last.dataset.lens = key;
            draw(last, image, kind);
        }
        [canvas.width, canvas.height] = [last.width, last.height];
        canvas.getContext('2d', { alpha: false }).drawImage(last, 0, 0);
    };
    const place = () => {
        if (!stage.isConnected && document.body) document.body.prepend(stage);
    };
    const clear = keep => {
        for (const old of [...stage.children]) {
            if (old === keep) continue;
            old.remove();
            if (!Object.values(lasts).includes(old)) free(old);
        }
    };
    const isHome = () => /^#?[/]?(home)?([?]|$)/.test(location.hash) && !/[?&]tab=[1-9]/.test(location.hash);
    // The picture behind a list comes after its posters. To draw it takes up to a quarter of a second the first
    // time, and that was just when the list came in. The page stays dark for that moment, as it is without one.
    // The title of a film first, and what is drawn behind it right after. Not longer than a moment, though.
    const afterTitle = async () => {
        const end = performance.now() + 500;
        const isWritten = () => document.querySelector('.proteusQuick, .itemDetailPage:not(.hide) .itemName')?.textContent;
        while (!isWritten() && performance.now() < end) await new Promise(requestAnimationFrame);
        await new Promise(r => requestAnimationFrame(() => setTimeout(r)));
    };
    const afterPosters = () => new Promise(r => setTimeout(() => requestIdleCallback(r, { timeout: 900 }), 350));
    const show = async (address, kind) => {
        if (kind === 'home' && !isHome()) return;   // (the next page is on its way)
        const key = address ? `${kind}|${address}` : '';
        if (key === shown && (!key || stage.childElementCount)) return;
        shown = key;
        const mine = ++job;
        place();
        document.documentElement.toggleAttribute('data-proteus-top', !!key && kind !== 'page');
        if (!key) {
            for (const old of stage.children) old.classList.add('leaves');
            setTimeout(() => { if (mine === job) clear(); }, 420);
            return;
        }
        let canvas = lasts[kind];
        if (canvas?.dataset.lens !== key || !fits(canvas)) {
            canvas = canvasOf(...sizeOf());
            canvas.dataset.lens = key;
            try {
                const image = await load(address);
                if (kind === 'page') await afterPosters();
                if (kind === 'film' && !document.hidden) await afterTitle();
                if (mine !== job) return;
                draw(canvas, image, kind);
            } catch {
                if (mine === job) show('');
                return;
            }
            if (mine !== job) return;
        }
        if (lasts[kind] !== canvas && !lasts[kind]?.isConnected) free(lasts[kind]);
        lasts[kind] = canvas;
        canvas.classList.remove('leaves');
        // Two films must not be seen through each other. Only the home page changes from one to the next.
        const isNext = kind === 'home' && stage.dataset.kind === 'home';
        stage.dataset.kind = kind;
        if (!isNext) for (const old of stage.children) if (old !== canvas) old.classList.add('leaves', 'soon');
        canvas.classList.remove('soon');
        stage.append(canvas);
        // The one before stays below it until it has fully appeared
        setTimeout(() => { if (mine === job) clear(canvas); }, 480);
    };

    // The page that is shown. Measuring would make the browser lay out everything, in the middle of the change
    // to another page. The class nearly always tells it, so this is only done if there is more than one.
    const pageOf = () => {
        const all = [...document.querySelectorAll('.page:not(.hide)')].filter(p => !p.parentElement?.closest('.hide'));
        return all.length > 1 ? all.find(p => p.getClientRects().length) : all[0];
    };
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
    const unknown = new Set();      // that the server doesn't tell about
    const prepare = async id => {
        if (known.has(id)) return known.get(id) && load(known.get(id));
        const item = await (window.proteusItem?.(id) ?? ApiClient.getItem(ApiClient.getCurrentUserId(), id));
        known.set(id, pictureOf(item));
        if (known.size > 200) known.delete(known.keys().next().value);
        return known.get(id) && load(known.get(id));
    };
    const idOfPage = () => /^#[/]?details/.test(location.hash) && /[?&]id=([0-9a-f-]{32,36})/i.exec(location.hash)?.[1];
    const FILMS = new Set(['Movie', 'Series', 'Season', 'Episode', 'Video', 'MusicVideo', 'Recording']);
    let callOff = () => {};
    const soon = e => {
        callOff();
        const card = e.target.closest?.('.card[data-id]');
        // An actor has a portrait and nothing else, so the page can show it from its first moment on
        if (card?.matches('.personCard')) known.set(card.dataset.id, '');
        if (!card || !isOn() || !isDesk() || !FILMS.has(card.dataset.type)) return;
        const get = () => prepare(card.dataset.id).catch(() => null);
        if (e.type === 'pointerover') callOff = window.proteusSlowly(get, 130);
        else get();
    };
    for (const name of ['pointerover', 'pointerdown', 'focusin']) document.addEventListener(name, soon, { capture: true, passive: true });
    // The next page has another picture or none, and it takes a moment to come. The one of the page
    // before leaves at once, not when the next page is there.
    let isBetween = 0;
    const leave = () => {
        if (!shown || isHome() || /^#?[/]?video/.test(location.hash)) return;
        clearTimeout(isBetween);
        isBetween = setTimeout(() => { isBetween = 0; follow(); }, 1500);
        shown = '';
        const mine = ++job;
        for (const old of stage.children) old.classList.add('leaves', 'soon');
        setTimeout(() => { if (mine === job) clear(); }, 200);
    };
    let isThere = true, late = 0;
    const arrive = () => {
        clearTimeout(late);
        if (isThere) return;
        isThere = true;
        follow();
    };
    window.addEventListener('proteusway', e => {
        if (!e.detail.isNew || !isOn() || !isDesk()) return;
        // (the seasons and episodes of a series have the same picture, which can stay)
        if (!known.get(idOfPage()) || shown !== `film|${known.get(idOfPage())}`) leave();
        isThere = false;
        clearTimeout(late);
        late = setTimeout(arrive, 1500);
        const id = idOfPage();
        if (!id) return;
        prepare(id).catch(() => known.has(id) || unknown.add(id)).then(() => {
            // Drawing takes about 100 ms, and the page would have to wait for it. So the page comes first
            if (!isThere) return;
            if (idOfPage() === id && known.get(id) && pageOf()?.id !== 'videoOsdPage') show(known.get(id), 'film');
            else follow();
        });
    }, true);
    // A long title is set smaller, from the moment on that it is there
    const fit = page => {
        const box = page.querySelector('.nameContainer');
        const measure = () => {
            const name = box.querySelector('h1');
            if (name) page.style.setProperty('--long', Math.max(1, name.textContent.trim().length / 17).toFixed(2));
        };
        if (!box) return;
        if (!box.proteusFits) new MutationObserver(measure).observe(box, { childList: true, subtree: true, characterData: true });
        box.proteusFits = true;
        measure();
    };
    // What the web app would show behind the page
    const follow = (page = pageOf()) => {
        if (!isOn()) return;
        if (!page || page.id === 'videoOsdPage' || isBetween) return;
        if (page.matches('.homePage') && page.querySelector('.proteusHero')) return;
        const own = page.matches('.itemDetailPage');
        let address = addressOf(document.querySelector('.displayingBackdropImage'));
        if (own) {
            // (it may still be the one of the page before, and later the next one of the same film)
            const mine = known.get(idOfPage()), whose = mine && /Items[/][0-9a-f-]+/i.exec(mine)[0];
            // Until it is known, the web app shows one of any other film
            if (mine === undefined) address = unknown.has(idOfPage()) ? address || addressOf(page.querySelector('.itemBackdrop')) : '';
            else if (!mine || !address.includes(whose)) address = mine;
        }
        if (own) {
            // (most films have one, so the page doesn't have to change once it is known)
            page.dataset.proteusSeen = address || !known.has(idOfPage()) && !unknown.has(idOfPage()) ? 'picture' : 'poster';
            fit(page);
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
            part: item.RunTimeTicks ? clamp(at / item.RunTimeTicks) : 0,
            picture: pictureOf(item) || thumb || ''
        };
    };
    const learn = async cards => {
        const ids = cards.map(c => c.dataset.id).filter(id => id && !facts.has(id));
        if (!ids.length) return;
        const { Items } = await ApiClient.getItems(ApiClient.getCurrentUserId(), { Ids: ids.join(), Fields: 'Genres,PrimaryImageAspectRatio', EnableTotalRecordCount: false });
        for (const item of Items) facts.set(item.Id, describe(item));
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
        box.innerHTML = '<a class="proteusTitle"></a><p class="proteusMeta"></p><div class="proteusActs"><a class="proteusGo"><svg width="14" height="16" viewBox="0 0 14 16" fill="currentColor" aria-hidden="true"><path d="M1 1.7v12.6c0 .6.6.9 1.1.6l10.4-6.3c.5-.3.5-.9 0-1.2L2.1 1.1C1.6.8 1 1.1 1 1.7z"/></svg><span></span></a>'
            + '<span class="proteusPart"><i></i></span><span class="proteusLeft"></span></div>';
        tab.insertBefore(box, sections);
        page.dataset.proteusHero = '';
        facts.clear();          // somebody may have watched something since
        const $ = name => box.querySelector(name);
        const self = { box, page, sections, rail: null, chosen: null };
        const tell = fact => {
            $('.proteusTitle').textContent = fact.title;
            $('.proteusTitle').style.setProperty('--long', Math.max(1, fact.title.length / 24).toFixed(2));
            $('.proteusMeta').replaceChildren(...fact.meta.filter(Boolean).map(text => make('span', '', { textContent: text })));
            $('.proteusLeft').textContent = fact.left;
            $('.proteusPart').hidden = !fact.left;
            $('.proteusPart > i').style.width = `${(fact.part * 100).toFixed(1)}%`;
            $('.proteusGo > span').textContent = fact.word;
            for (const name of ['.proteusTitle', '.proteusGo']) $(name).href = `#/details?id=${fact.id}&serverId=${fact.server || ''}`;
            $('.proteusGo').setAttribute('aria-label', `${fact.word}: ${fact.title}`);
            box.classList.add('told');
            show(fact.picture || '', 'home');
        };
        self.choose = card => {
            if (!card || card === self.chosen) return;
            const cards = [...self.rail.querySelectorAll('.card')], at = cards.indexOf(card);
            for (const other of cards) other.toggleAttribute('data-proteus-chosen', other === card);
            self.chosen = card;
            const say = () => {
                const fact = facts.get(card.dataset.id);
                if (!fact || self.chosen !== card) return;
                tell(fact);
                if (at === 0) try { localStorage.setItem(KEY, JSON.stringify({ user: ApiClient.getCurrentUserId(), fact })); } catch { /* full */ }
            };
            if (facts.has(card.dataset.id)) say();
            else learn(cards).then(say).catch(() => null);
        };
        $('.proteusGo').addEventListener('click', e => {
            if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || !self.chosen?.isConnected) return;
            e.preventDefault();
            go(self.chosen, self.chosen.dataset.positionticks > 0 ? 'resume' : 'play');
        });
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
            for (const card of hero.rail.querySelectorAll('[data-proteus-chosen]')) delete card.dataset.proteusChosen;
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
            // (the other tabs, such as the favourites, are pages of their own)
            if (page.querySelector('#homeTab')?.classList.contains('is-active') === false) return shown.startsWith('home|') && show('', 'page');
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
            // Nothing to show: then the page is as it always was
            if (!hero.rail && time > 9000) dropHero();
            if (time > 20000 || !hero) clearInterval(looking);
        };
        window.proteusCalm('home', search);
        looking = setInterval(() => window.proteusCalm('home', search), 220);
    };
    document.addEventListener('viewshow', () => setTimeout(() => { if (isOn() && isDesk()) makeMaps(); }, 5000), { once: true });
    // For the quick copy of the home page, see proteusHome.js
    window.proteusStage = {
        paint,
        pictureOf,
        // Whether the stage of the real page is complete
        isReady: () => {
            if (!hero) return true;
            window.proteusCalm('home', () => search?.());
            return !hero || hero.box.hidden || !!(hero.rail && hero.box.classList.contains('told'));
        }
    };
    // Each choice draws a picture as large as the window, so not for a pointer that only passes
    let keep = () => {};
    document.addEventListener('pointerover', e => {
        keep();
        if (!hero?.rail) return;
        const card = e.target.closest?.('.card');
        if (card && card !== hero.chosen && hero.rail.contains(card)) keep = window.proteusSlowly(() => hero?.choose(card), 150);
    }, { passive: true });
    document.addEventListener('focusin', e => {
        const card = e.target.closest?.('.card');
        if (card && hero?.rail?.contains(card)) hero.choose(card);
    });
    document.addEventListener('click', e => {
        if (e.target.closest?.('.kefin-home-category-btn')) setTimeout(() => lookHome(pageOf()), 60);
    }, true);

    // ---- The look ----

    const on = 'html[data-proteus="lens"]';
    const desk = `${on}.layout-desktop`;
    const controls = '.raised, .fab, .btnPlay, .MuiButton-root, .smart-search-btn, .emby-input, .emby-textarea, .emby-select';
    // The button that skips an intro comes from the web app or from an add-on, each with its own names
    const skips = '.skip-button, .btnSkipIntro, .skip-intro-button, .skipIntro button, #btnSkipIntro, #skipIntro button';
    const icons = '.videoOsdBottom .paper-icon-button-light, .detailButton:not(.btnPlay)';
    // Words and symbols in the bars at the top: no edge, only light behind them
    const words = '.MuiAppBar-root .MuiButton-root, .MuiAppBar-root .MuiIconButton-root, .MuiAppBar-root .headerButton, .kefin-home-category-item';
    const firsts = '.button-submit, .MuiButton-containedPrimary, .MuiButtonGroup-contained .MuiButton-contained, .smart-search-btn.active, .proteusGo, .btnPlay, .btnStartNow, .proteusWelcome button[type=submit]';
    // Everything whose edge catches the light of the pointer
    const chips = '.kefin-chip, .je-requests-tab, .watchlist-tabs > button, .je-tie-pill';
    const pills = `.raised:not(.btnShuffle, .fab), .btnPlay, .MuiButton-root:not(.MuiAppBar-root *), .smart-search-btn, .je-tie button:not(.je-tie-close, .je-tie-jump), .proteusSettings button, .proteusGo, .upNextContainer, .proteusWelcome button, #connect-form > button, ${chips}, ${skips}`;
    const rounds = `.fab, .btnShuffle, .je-request-watch-btn, .je-request-remove-btn, ${icons}`;
    const lit = `${pills}, ${rounds}`;
    // Chosen, or the first thing to do: more light, but still no surface
    const chosen = '.kefin-chip:is(.hsae-active, .active, [aria-pressed="true"]), .je-requests-tab.active, .watchlist-tabs > button.active, .je-tie-pill:has(input:checked), .je-tie button:is([aria-pressed="true"], [aria-checked="true"], [aria-selected="true"], .active, .is-active, .selected, .je-tie-done, [data-tie-done])';
    // A rule for each of them. With one ":is(all of them)", the browser can't look it up by class and tries it on
    // every element of the page. The "*" always fits, and the rest only keeps all of them equally strong.
    const parts = list => list.split(/,(?![^(]*[)])/).map(one => one.trim());
    const eachOf = (list, more = '', strong = list) => parts(list).map(one => `${on} :where(${one}):is(*, ${strong})${more}`).join(',\n');
    // A shade over a film. It starts and ends without an edge, and gets bluer where it gets weaker.
    const shade = (to, most) => `linear-gradient(${to}, ${Array.from({ length: 13 }, (_, i) => {
        const u = i / 12, blue = [5 + 9 * u, 8 + 15 * u, 12 + 24 * u].map(Math.round);
        return `rgba(${blue}, ${(most * (1 - step(0, 1, u))).toFixed(3)}) ${(u * 100).toFixed(1)}%`;
    }).join(', ')})`;
    const css = () => `
/* A button has no surface and no frame, only light: a very flat ellipse on its upper edge, widest in the middle
   and thinner to both sides, a quieter one on its lower edge, and a trace of grained glow above that one.
   They follow the pointer, see "The light" below. Round buttons have the same two lights as arcs. */
${on} {
    --lens-grain: url("${linkTo(fine ??= noise(6))}");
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
    --lens-light: none;
    --lens-first: none;
    --lens-over: none;
    --lens-noise: url("${linkTo(noise(20))}");
    --lens-gleam: none;
    --lens-hair: rgba(224, 232, 240, 0.09);
    --lens-pane: rgba(178, 204, 232, 0.034);
    --lens-edge: inset 0 0 0 1px rgba(224, 232, 240, 0.11);
}
:where(html[data-proteus="lens"]) { background-color: #070a0e !important; }

${parts(lit).map(one => `:where(${on} ${one})`).join(', ')} { position: relative; }
${eachOf(lit)} { --lens-rest: 1; --lens-even: 0.05; }
${eachOf(icons, '', lit)} { --lens-rest: 0; }
${desk} .itemDetailPage .detailButton:not(.btnPlay, #a) { --lens-rest: 0.9; }
${eachOf(rounds, '', lit)} { --lens-r: 35px; --lens-hs: 0.75; --lens-os: 0.45; }
${eachOf(lit, ':is(:hover, :focus-visible)')} { --lens-rest: 1; --lens-glow: 0.2; --lens-more: 1.24; --lens-thick: 2.6px; }
${eachOf(firsts, '', lit)}, ${eachOf(chosen, '', lit)} { --lens-glow: 0.28; --lens-more: 1.3; --lens-thick: 2.8px; }
${eachOf(firsts, ':is(:hover, :focus-visible)', lit)} { --lens-glow: 0.42; --lens-more: 1.6; --lens-thick: 3.1px; }
/* The ring is a whole and smooth line, and the light is a soft mask on it. (A ring that is cut out of a
   filled shape has steps at its round corners.) */
${eachOf(lit, '::before')},
${on} .cardBox.cardBox:not(.visualCardBox):hover > .cardScalable::before,
${on} .card.card:focus-within > .cardBox:not(.visualCardBox) > .cardScalable::before,
${on} [data-proteus-chosen][data-proteus-chosen] > .cardBox > .cardScalable::before {
    content: "" !important;
    display: block !important;
    position: absolute;
    inset: 0;
    width: auto;
    height: auto;
    margin: 0;
    padding: 0;
    border-radius: inherit;
    pointer-events: none;
    background: none;
    box-shadow: inset 0 0 0 1.2px #fff, inset 0 0 2.5px rgba(255, 255, 255, 0.3);
    opacity: var(--lens-rest, 1);
    mask:
        radial-gradient(circle var(--lens-r, 60px) at var(--lens-hx, 30%) var(--lens-hy, 0px), rgba(0, 0, 0, var(--lens-hs, 0.5)), rgba(0, 0, 0, calc(var(--lens-hs, 0.5) * 0.7)) 34%, rgba(0, 0, 0, calc(var(--lens-hs, 0.5) * 0.22)) 70%, transparent),
        radial-gradient(circle calc(var(--lens-r, 60px) * 0.72) at var(--lens-ox, 70%) var(--lens-oy, 100%), rgba(0, 0, 0, var(--lens-os, 0.24)), rgba(0, 0, 0, calc(var(--lens-os, 0.24) * 0.45)) 45%, transparent),
        linear-gradient(rgba(0, 0, 0, var(--lens-even, 0.3)) 0 0);
    transition: opacity 0.2s linear;
}

${eachOf(pills, '::before')} {
    box-shadow: none;
    background:
        radial-gradient(48% var(--lens-thick, 2.2px) at var(--lens-tx, 41%) 0, rgba(244, 249, 253, calc(var(--lens-t, 0.8) * var(--lens-more, 1))), rgba(244, 249, 253, 0)),
        radial-gradient(46% calc(var(--lens-thick, 2.2px) * 0.86) at var(--lens-bx, 61%) 100%, rgba(214, 228, 242, calc(var(--lens-u, 0.5) * var(--lens-more, 1))), rgba(214, 228, 242, 0)),
        radial-gradient(62% 84% at 50% 116%, rgba(178, 206, 236, var(--lens-glow, 0.1)), rgba(178, 206, 236, 0)),
        var(--lens-noise);
    /* the edges as they are, and the grain only where the glow is */
    mask:
        radial-gradient(50% 3.4px at var(--lens-tx, 41%) 0, #000 72%, transparent),
        radial-gradient(48% 3.2px at var(--lens-bx, 61%) 100%, #000 72%, transparent),
        radial-gradient(64% 96% at 50% 116%, #000 30%, transparent);
}

/* Behind the page: the plain dark, and on it the picture with its lens */
/* (some add-ons make it transparent for pages of their own, with rules that name an id) */
${on}:not(.transparentDocument) .backgroundContainer:not(#a):not(#b) {
    display: block !important;
    z-index: -2;
    background: var(--lens-grain), radial-gradient(80vw 90vh at 50% 12vh, #10171f, #0a0f14 58%, #070a0e) !important;
    /* (the theme of the server lets some of what is behind it through, and that can be white) */
    opacity: 1 !important;
}
/* (the scrollbar of the page is the one of body, and has nothing behind it but the white of the browser) */
${on} body::-webkit-scrollbar, ${on} body::-webkit-scrollbar-track, ${on} body::-webkit-scrollbar-track-piece { background: #070a0e !important; box-shadow: none !important; }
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
html.transparentDocument .proteusStage { opacity: 0; visibility: hidden; transition: opacity 0.16s linear, visibility 0s 0.16s; }
.proteusStage > canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    animation: proteusSeen 0.28s linear;
    transition: opacity 0.4s linear;
}
.proteusStage > canvas.leaves { opacity: 0; }
.proteusStage > canvas.soon { transition-duration: 0.12s !important; }
@keyframes proteusSeen { from { opacity: 0; } }
/* The picture of a film belongs to the top of the page and scrolls away with it. Below it the ground
   has the same dark everywhere, so it has no lower edge. (An effect that follows the scrolling would
   keep the graphics chip busy even while nothing moves.) */
${on}[data-proteus-top] .proteusStage { position: absolute; inset: 0 0 auto; height: 100vh; }
${on}[data-proteus-top]:not(.transparentDocument) .backgroundContainer:not(#a):not(#b) { background: var(--lens-grain), #070a0e !important; }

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
/* KefinTweaks adds the way to an episode one or two seconds after its page. In a second row of the bar, it would move
   the whole page down by 16 pixels then. So it hangs below the bar, and the dark behind the bar reaches further. */
${desk} .MuiAppBar-root:not(.osdHeader) > .MuiToolbar-root > #kefinTweaks-breadcrumbs-wrapper { position: absolute; top: 49px; right: 34px; left: 34px; }
${desk} .MuiAppBar-root:not(.osdHeader):has(> .MuiToolbar-root > #kefinTweaks-breadcrumbs-wrapper[style*="block"])::before { bottom: -52px; }
${on} .MuiAppBar-root .MuiAvatar-root:not(:has(img)) { background: none; box-shadow: none; }
/* Words and symbols of the bars. Under the pointer they get larger and thicker, and a soft light shines
   from behind them that follows the pointer. The line around the letters does not change their width, so
   nothing next to them moves. */
${eachOf(words)} {
    isolation: isolate;
    position: relative;
    border-radius: 99px !important;
    background: none !important;
    box-shadow: none !important;
    outline: 0 !important;
    font-weight: 400 !important;
    color: rgba(214, 226, 238, 0.8) !important;
    -webkit-text-stroke: 0.42px transparent;
    transition: color 0.24s ease, scale 0.34s cubic-bezier(0.2, 0, 0, 1), -webkit-text-stroke-color 0.24s ease, text-shadow 0.3s ease !important;
}
${eachOf(words, '::after')} {
    content: "" !important;
    position: absolute;
    inset: -22px max(-52px, -46%);
    z-index: -1;
    border-radius: 0;
    pointer-events: none;
    /* (it moves by 7 %, and its edge must never reach the end of the box) */
    background: radial-gradient(43% 43% at var(--lens-gx, 50%) var(--lens-gy, 50%), rgba(236, 243, 250, 0.4), rgba(230, 239, 248, 0.24) 26%, rgba(222, 233, 245, 0.1) 54%, rgba(214, 228, 242, 0.03) 78%, transparent);
    opacity: var(--lens-near, 0);
    scale: 0.82;
    transition: opacity 0.32s ease, scale 0.42s cubic-bezier(0.2, 0, 0, 1);
}
${eachOf(words, '::before')} { display: none !important; }
${eachOf(words, ':is(:hover, :focus-visible, [aria-expanded="true"], .is-active, [data-proteus-here])')} { color: #fff !important; }
${eachOf(words, ':is(:hover, :focus-visible)')} { scale: 1.09; -webkit-text-stroke-color: currentColor; text-shadow: 0 0 16px rgba(236, 243, 250, 0.5); }
${eachOf(words, ':is(:hover, :focus-visible)::after')} { opacity: 1; scale: 1; }
${eachOf(words, ':active')} { scale: 1.03; opacity: 1 !important; }
${eachOf(words, '.Mui-disabled')} { opacity: 0.36; }
${eachOf(words, ':is(.is-active, [data-proteus-here], [aria-expanded="true"]):not(:hover)::after')} { opacity: 0.5; }
${eachOf(words, ' > .MuiTouchRipple-root')} { display: none; }
/* Symbols are laid over a surface as a mask, so their light is a shadow of that shape */
${on} .MuiAppBar-root :is(.MuiIconButton-root, .headerButton) { display: inline-flex; align-items: center; justify-content: center; align-self: center; box-sizing: border-box; width: 42px !important; min-width: 0; height: 42px !important; min-height: 0; margin: 0 1px !important; padding: 0 !important; line-height: 1; }
${on} .MuiAppBar-root :is(.MuiIconButton-root, .headerButton) :is(svg, .material-icons, .je-dice-icon) { width: 23px; height: 23px; margin: 0; font-size: 23px; transition: filter 0.3s ease; }
${on} .MuiAppBar-root :is(.MuiIconButton-root, .headerButton):is(:hover, :focus-visible) :is(svg, .material-icons) { filter: drop-shadow(0 0 0.3px #fff) drop-shadow(0 0 6px rgba(236, 243, 250, 0.55)); }
${on} .MuiAppBar-root .MuiChip-root { background: none !important; box-shadow: none; color: rgba(206, 220, 234, 0.62); }
/* The places are words, without a symbol each */
${desk} .MuiAppBar-root:not(.osdHeader) > .MuiToolbar-root > .MuiStack-root > a:not(:first-of-type) .MuiButton-startIcon { display: none; }

${desk} .MuiAppBar-root:not(.osdHeader) > .MuiToolbar-root > .MuiStack-root > a:not(:first-of-type) { padding-inline: 11px; }
/* The quick copy of the home page brings its own bar */
${on}[data-proteus-copy-bar] .MuiAppBar-root { opacity: 0; }
/* Home and Discover are words of the same kind */
${desk} .kefin-home-category-item .kefin-home-category-btn-label.kefin-home-category-btn-label { box-shadow: none !important; padding: 6px 2px !important; background: none !important; font-weight: 400 !important; color: inherit !important; }

/* The start of the home page: the chosen film, what it is, and one button */
.proteusHero { display: none; }
${desk} .proteusHero:not([hidden]) {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: flex-end;
    box-sizing: border-box;
    height: calc(100vh - 71px - 318px);
    min-height: 300px;
    padding: 0 3.3% 34px;
    color: #eef3f8;
}
${desk} .homePage[data-proteus-hero] .homeSectionsContainer.homeSectionsContainer { padding-top: 0 !important; }
.proteusHero > *, .proteusActs > * { margin: 0; white-space: nowrap; }
.proteusHero a { color: inherit; text-decoration: none; cursor: pointer; }
/* (a new page gives it the focus by itself. That only needs a frame for somebody who uses the keys.) */
html:not(.proteusKeys) .proteusHero a:focus-visible { outline: 0; }
.proteusHero > .proteusTitle {
    max-width: 72%;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: clamp(34px, min(4.1vw, 8vh) / var(--long, 1), 78px);
    font-weight: 300;
    line-height: 1.16;
    letter-spacing: -0.018em;
}
.proteusHero > .proteusMeta { display: flex; gap: 22px; margin-top: 8px; font-size: 15.5px; line-height: 24px; color: #bccbd9; }
.proteusActs { display: flex; align-items: center; margin-top: 22px; }
.proteusActs > .proteusGo {
    display: inline-flex;
    align-items: center;
    gap: 11px;
    height: 40px;
    margin-right: 22px;
    padding: 0 20px 0 17px;
    border-radius: 99px;
    font-size: 15px;
    line-height: 1;
}
/* How much of it was seen: a fine line with a round point where it goes on */
.proteusPart { position: relative; width: 116px; height: 1.5px; border-radius: 1px; background: rgba(206, 222, 238, 0.24); }
.proteusPart[hidden] { display: none; }
.proteusPart > i { position: absolute; inset: 0 auto 0 0; min-width: 2px; background: rgba(224, 230, 236, 0.86); }
.proteusPart > i::after { content: ""; position: absolute; right: -3.5px; top: -2.75px; width: 7px; height: 7px; border-radius: 50%; background: #fff; }
.proteusLeft { margin-left: 14px !important; font-size: 14px; color: var(--proteus-soft); font-variant-numeric: tabular-nums; }
.proteusHero:not(.told) > * { visibility: hidden; }

/* The row below it */
${desk} [data-proteus-rail].verticalSection { order: -1000 !important; }
${desk} [data-proteus-rail] .card.overflowBackdropCard { width: 18.6vw !important; }

/* Titles */
${on} :is(.sectionTitle, .userPreferencesPage h2) { font-weight: 400; letter-spacing: 0; }
${on} :is(h1, h2, h3) { letter-spacing: 0; }
${on} .cardText-first { font-weight: 400; }

/* Pictures: no frame. The light comes with the pointer. */
${on} .cardBox:not(.visualCardBox) > .cardScalable::before {
    padding: 0;
    mask: none;
    box-shadow: none;
    background: rgba(7, 10, 14, 0.2);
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
${on} :is(.raised, .fab, .MuiButton-contained, .MuiButton-outlined, .smart-search-btn):hover { background: var(--lens-over) !important; color: #fff; }
${on} :is(.button-submit, .MuiButton-containedPrimary, .MuiButtonGroup-contained .MuiButton-contained, .smart-search-btn.active, .proteusGo, .mainDetailButtons > .btnPlay.btnPlay) {
    background: var(--lens-first) !important;
    box-shadow: none !important;
    color: #fff !important;
}
${on} :is(.button-submit, .MuiButton-containedPrimary, .smart-search-btn.active, .proteusGo, .mainDetailButtons > .btnPlay.btnPlay):hover { background: var(--lens-over) !important; }
${on} .smart-search-btn { border-radius: 99px !important; font-weight: 400 !important; }
${on} :is(.raised.block, .button-submit.block, .MuiButton-fullWidth) { min-height: 42px; }
${on} :is(.emby-input, .emby-textarea, .emby-select, .proteusList, .MuiFilledInput-root, .MuiOutlinedInput-root) {
    background: none !important;
    box-shadow: inset 0 0 0 1px rgba(224, 230, 236, 0.22) !important;
}
${on} :is(.emby-input, .emby-select) { border-radius: 99px !important; padding-inline: 16px !important; }
${on} .emby-textarea { border-radius: 14px !important; padding: 11px 16px !important; }
/* The fields of the newer pages have their name inside, so they are higher. Their shape is the same. */
${on} :is(.MuiFilledInput-root, .MuiOutlinedInput-root) { border-radius: 28px !important; }
${on} :is(.MuiFilledInput-root, .MuiOutlinedInput-root).MuiInputBase-multiline { border-radius: 16px !important; }
${on} .MuiFilledInput-root:not(.MuiInputBase-multiline) > .MuiFilledInput-input { padding-inline: 20px; border-radius: 28px; }
${on} .MuiFilledInput-multiline { padding-inline: 20px; }
${on} .MuiInputLabel-filled { margin-left: 8px; }
${on} .MuiSelect-icon { right: 16px; }
${on} .MuiFormHelperText-root { margin-inline: 20px; }
${on} :is(.emby-input, .emby-textarea, .emby-select, .MuiFilledInput-root, .MuiOutlinedInput-root):hover { box-shadow: inset 0 0 0 1px rgba(224, 230, 236, 0.4) !important; }
${on} :is(.emby-input, .emby-textarea, .emby-select):focus, ${on} :is(.MuiFilledInput-root, .MuiOutlinedInput-root):focus-within { box-shadow: inset 0 0 0 1.3px rgba(255, 255, 255, 0.8) !important; }
${on} .smart-search-input:focus { box-shadow: none !important; }

/* Menus, dialogs and everything that opens: one dark ground, one fine edge, one kind of line. The film or
   the page behind them is covered enough to read each word. */
${on} :is(.MuiMenu-paper, .MuiPopover-paper, .MuiAutocomplete-paper, .proteusList, .actionSheet.actionSheet.actionSheet) {
    background: rgba(10, 14, 19, 0.95) !important;
    backdrop-filter: blur(22px);
    border: 0 !important;
    border-radius: 14px !important;
    box-shadow: 0 18px 54px rgba(0, 0, 0, 0.55), var(--lens-edge) !important;
}
${on} .MuiDialog-paper,
${on} .dialog:not(.dialog-fullscreen):not(.dialog-fullscreen-lowres):not(.actionSheet) {
    background: #0b1016 !important;
    backdrop-filter: none !important;
    border: 0 !important;
    border-radius: 18px !important;
    box-shadow: 0 30px 90px rgba(0, 0, 0, 0.6), var(--lens-edge) !important;
}
${on} .MuiDrawer-paper { box-shadow: none; }
${on} :is(.MuiMenu-list, .MuiAutocomplete-listbox) { padding: 6px !important; }
${on} .actionSheet .actionSheetScroller { padding: 6px !important; }
${on} .actionSheet .actionSheetContent { padding: 0 !important; }
${on} .actionSheet .actionSheetTitle { margin: 0 !important; padding: 13px 18px 5px !important; font-size: 13px !important; font-weight: 400 !important; color: rgba(206, 220, 234, 0.58) !important; }
${on} .actionSheet .actionSheetText { margin: 0 !important; padding: 0 18px 8px !important; font-size: 13.5px; color: rgba(206, 220, 234, 0.58); }
${on} :is(.actionSheetMenuItem.actionSheetMenuItem, .MuiMenu-list .MuiMenuItem-root, .MuiAutocomplete-option, .proteusListRow) {
    box-sizing: border-box;
    min-height: 38px !important;
    margin: 0 !important;
    padding-block: 0 !important;
    border: 0 !important;
    border-radius: 9px !important;
    background: none;
    font-size: 14.5px !important;
    font-weight: 400 !important;
    color: rgba(222, 232, 241, 0.88) !important;
    transition: background-color 0.13s ease, color 0.13s ease !important;
}
${on} .proteusListRow { display: flex; align-items: center; min-height: 36px !important; }
${on} .actionSheetMenuItem :is(.listItemBodyText, .actionSheetItemText) { font-size: 14.5px !important; font-weight: 400 !important; color: inherit !important; }
${on} .actionSheetMenuItem .actionSheetItemAsideText { margin-left: 26px; font-size: 13px !important; color: rgba(206, 220, 234, 0.55) !important; }
${on} :is(.actionSheetMenuItem .listItemIcon, .MuiMenuItem-root .MuiListItemIcon-root) { color: rgba(206, 220, 234, 0.72) !important; }
${on} :is(.actionSheetMenuItem .listItemIcon) { font-size: 20px !important; background: none !important; }
${on} .MuiMenuItem-root .MuiListItemIcon-root { min-width: 34px !important; }
${on} .MuiMenuItem-root .MuiListItemText-primary { font-size: 14.5px; }
${on} :is(.actionSheetMenuItem.actionSheetMenuItem, .MuiMenu-list .MuiMenuItem-root, .MuiAutocomplete-option, .proteusListRow):is(:hover, :focus, .Mui-focusVisible, .Mui-focused, .marked) { background: rgba(224, 232, 240, 0.09) !important; color: #fff !important; box-shadow: none !important; outline: 0 !important; }
${on} :is(.actionSheetMenuItem, .MuiMenuItem-root):is(:hover, :focus) :is(.listItemIcon, .MuiListItemIcon-root) { color: #fff !important; }
${on} :is(.MuiMenuItem-root.Mui-selected, .proteusListRow[aria-selected="true"]) { background: rgba(224, 232, 240, 0.12) !important; color: #fff !important; }
${on} :is(.actionsheetDivider, .MuiMenu-list .MuiDivider-root) { height: 1px; margin: 6px 12px !important; border: 0 !important; background: var(--lens-hair) !important; }
${on} .actionSheet .btnCloseActionSheet { margin: 0 10px 10px; }
/* The filters: each group opens in its place */
${on} .MuiPopover-paper :is(.MuiAccordion-root, .MuiAccordionSummary-root, .MuiAccordionDetails-root) { background: none !important; box-shadow: none !important; }
${on} .MuiPopover-paper .MuiAccordion-root { margin: 0 !important; border: 0 !important; }
${on} .MuiPopover-paper .MuiAccordion-root + .MuiAccordion-root { box-shadow: inset 0 1px var(--lens-hair) !important; }
${on} .MuiPopover-paper .MuiAccordion-root::before { display: none; }
${on} .MuiPopover-paper .MuiAccordionSummary-root { min-height: 42px !important; }
${on} .MuiPopover-paper .MuiAccordionSummary-root:hover { background: rgba(224, 232, 240, 0.06) !important; }
${on} .MuiPopover-paper .MuiAccordionSummary-content { margin: 0 !important; }
${on} :is(.MuiAccordionSummary-root, .MuiAccordionSummary-root .MuiTypography-root) { font-size: 14.5px !important; font-weight: 400; }
/* Check boxes in them */
${on} .MuiCheckbox-root:not(.userPreferencesPage *) { color: rgba(206, 220, 234, 0.5) !important; }
${on} .MuiCheckbox-root.Mui-checked:not(.userPreferencesPage *) { color: #dfe7ef !important; }
/* What a button does, when the pointer rests on it */
${on} .MuiTooltip-tooltip { padding: 7px 12px; border-radius: 9px; background: rgba(12, 17, 23, 0.96) !important; box-shadow: 0 8px 26px rgba(0, 0, 0, 0.45), var(--lens-edge); font-size: 12.5px; font-weight: 400; color: #e6edf4; }
${on} .MuiTooltip-arrow { display: none; }
${on} .toastVisible { padding: 12px 20px; border-radius: 99px !important; background: rgba(12, 17, 23, 0.97) !important; box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5), var(--lens-edge) !important; font-size: 14.5px; color: #eef3f8; }
${on} .toastContainer { padding: 26px; }
${on} .jellyfin-enhanced-toast { bottom: 26px !important; right: 26px !important; padding: 12px 20px !important; border: 0 !important; border-radius: 99px !important; background: rgba(12, 17, 23, 0.97) !important; backdrop-filter: none !important; box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5), var(--lens-edge) !important; font-size: 14.5px !important; font-weight: 400 !important; text-shadow: none !important; }
${on} .trackSelectionFieldContainer select.detailTrackSelect { padding-right: 36px !important; text-overflow: ellipsis; }
${on} .trackSelectionFieldContainer .selectArrowContainer { top: 0 !important; bottom: 0; display: flex; align-items: center; height: auto; margin: 0; }
${on} .itemDetailPage .overview-expand { margin-left: 0 !important; padding-left: 0 !important; }
${on} .dialogBackdropOpened { opacity: 0.62 !important; background: #030508 !important; }
/* What is playing beside a page */
${on} .appfooter:has(.nowPlayingBar:not(.hide)) { background: rgba(10, 14, 19, 0.96) !important; box-shadow: inset 0 1px var(--lens-hair); backdrop-filter: none; }
${on} .nowPlayingBar :is(.mediaButton, .paper-icon-button-light) { border-radius: 99px !important; }
${on} .dialog :is(.formDialogHeader, .formDialogFooter):not(.formDialogHeader-clear):not(.formDialogFooter-clear) { box-shadow: none; }

/* Settings: each group is one panel, as in the window "Client Settings" (proteusSettings.js) */
${on} .userPreferencesPage form > .MuiStack-root > .MuiStack-root:has(> h2),
${on} .userPreferencesPage .settingsContainer .verticalSection:not(.verticalSection .verticalSection):not(:empty),
${on} .userPreferencesPage .verticalSection:has(> .listItem-border),
${on} .userPreferencesPage form > .verticalSection:not(:empty),
${on} #userProfilePage .passwordSection > .detailSection,
${on} #quickConnectPreferencesPage form {
    margin-bottom: 18px !important;
    padding: 20px 26px 16px !important;
    border-radius: 16px;
    background: var(--lens-pane);
    box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.07);
}
${on} .userPreferencesPage .verticalSection:has(> .listItem-border) { padding: 14px 12px 12px !important; }
${on} .userPreferencesPage .verticalSection:has(> .listItem-border) > .sectionTitle { margin: 4px 14px 10px !important; }
${on} .userPreferencesPage :is(h2, .sectionTitle) { font-size: 17px !important; font-weight: 500 !important; color: #f4f8fb; }
${on} .userPreferencesPage .listItem-border { border-radius: 11px; }
${on} .userPreferencesPage .listItem-border:hover { background: rgba(224, 232, 240, 0.07); }
${on} .userPreferencesPage .listItem-border .listItemIcon { background: none !important; color: rgba(206, 220, 234, 0.78); }
${on} .userPreferencesPage .fieldDescription { color: rgba(206, 220, 234, 0.58); line-height: 1.5; }
/* The switches of add-ons have the shape of all others */
${on} :is(.section-toggle-switch, .kefin-toggle-switch) { background: rgba(255, 255, 255, 0.05) !important; box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.2) !important; }
${on} :is(.section-toggle-switch, .kefin-toggle-switch):is([data-enabled="true"], [aria-pressed="true"], [aria-checked="true"]) { background: #dfe7ef !important; box-shadow: none !important; }
${on} .toggle-slider { width: 38px !important; height: 22px !important; }
${on} .toggle-slider > .toggle-slider-thumb { left: 4px !important; width: 14px !important; height: 14px !important; background: rgba(224, 232, 240, 0.7) !important; box-shadow: none !important; }
${on} .toggle-slider:is([data-enabled="true"], [aria-pressed="true"], [aria-checked="true"]) > .toggle-slider-thumb { left: 20px !important; background: #0f151c !important; }
${on} .toggle-slider-thumb > * { display: none !important; }
/* Without a picture, the web app shows a bright white figure */
${on} #userProfilePage #image[style*="avatar.png"] { opacity: 0.3; }
${on} .passwordSection .raised + .raised { margin-top: 10px !important; }
${on} .kefin-chip { padding: 7px 15px !important; border: 0 !important; border-radius: 99px !important; background: none !important; box-shadow: none !important; }
${on} .homeScreenSettingsContainer .paperList { border-radius: 14px; background: var(--lens-pane); box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.07); }
${on} .jtLockNote { background: none; }
${on} .proteusAbout.proteusAbout { padding: 16px 20px; border-radius: 16px; background: var(--lens-pane); box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.07); }
${on} #loginPage > .proteusCard { background: none !important; box-shadow: none !important; }

/* The page of a film: the picture at the right, everything about it at the left */
${desk} .itemDetailPage[data-proteus-seen] .itemBackdrop { display: none !important; }
${desk} .itemDetailPage[data-proteus-seen] .detailLogo { display: none !important; }
${desk} .itemDetailPage[data-proteus-seen="picture"] .detailImageContainer { display: none !important; }
/* Without a picture to look at through the lens, the poster takes its place */
${desk} .itemDetailPage[data-proteus-seen="poster"] .detailImageContainer {
    position: absolute !important;
    inset: 9.5vh 4.4vw auto auto !important;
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
${desk} .itemDetailPage[data-proteus-seen] .detailImageContainer:has([data-src=""]) { display: none !important; }
${desk} .itemDetailPage[data-proteus-seen] .detailPageWrapperContainer { margin-top: 0 !important; }
${desk} .itemDetailPage[data-proteus-seen] .detailPagePrimaryContainer {
    display: flex !important;
    flex-direction: column;
    align-items: flex-start;
    box-sizing: border-box;
    min-height: calc(100vh - 56px - 96px);
    padding: 9.5vh 0 40px 3.3vw !important;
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
    margin: 34px 0 0 !important;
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
/* (the name of the series is a link, which would stand lower than the title of a film) */
${desk} .itemDetailPage[data-proteus-seen] .nameContainer h1 a { line-height: inherit !important; }
${desk} .itemDetailPage[data-proteus-seen] .nameContainer h4 { margin: 10px 0 0 !important; font-size: 16px !important; font-weight: 400 !important; color: #aebccb; }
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
    margin: 26px 0 18px !important;
    padding: 0 !important;
    background: none !important;
    box-shadow: none;
    backdrop-filter: none !important;
}
${desk} .itemDetailPage[data-proteus-seen] .mainDetailButtons > .detailButton:not(.btnPlay) { border-radius: 99px !important; width: 38px; min-width: 0; height: 38px; margin: 0 2px 0 0 !important; padding: 0 !important; justify-content: center; color: #cfdbe6; }
${desk} .itemDetailPage[data-proteus-seen] .mainDetailButtons > .detailButton:not(.btnPlay):hover { background: var(--lens-over) !important; color: #fff; }
${desk} .itemDetailPage[data-proteus-seen] .trackSelections { order: 6; margin: 8px 0 0 !important; padding: 0 !important; width: min(460px, 100%); background: none !important; box-shadow: none; }
${desk} .itemDetailPage[data-proteus-seen] .trackSelections .trackSelectionFieldContainer:not(.hide) { display: flex !important; align-items: center; margin: 0 0 4px !important; }
${desk} .itemDetailPage[data-proteus-seen] .trackSelections .selectLabel { min-width: 92px; margin: 0 !important; padding: 0 !important; color: #8699aa; }
${desk} .itemDetailPage[data-proteus-seen] .trackSelections .emby-select { padding: 7px 26px 7px 15px !important; margin: 0 !important; }
${desk} .itemDetailPage[data-proteus-seen] .itemDetailsGroup { order: 7; margin: 18px 0 0 !important; max-width: 44em; }
${desk} .itemDetailPage[data-proteus-seen] .itemDetailsGroup .detailsGroupItem { padding: 0 !important; margin: 0 0 6px !important; background: none !important; }
${desk} .itemDetailPage[data-proteus-seen] .itemDetailsGroup .label { min-width: 92px; margin-right: 0; color: #8699aa; }
${desk} .itemDetailPage[data-proteus-seen] .itemDetailsGroup :is(.focuscontainer-x, .focuscontainer-x *) { margin: 0; padding: 0; font-weight: 400 !important; }
${on} :is(.detailSectionContent, .trackSelections, .detailsGroupItem) { box-shadow: none; }

/* Play: the button with the most light */
${desk} .itemDetailPage[data-proteus-seen] .mainDetailButtons > .btnPlay.btnPlay {
    position: relative !important;
    inset: auto !important;
    translate: none !important;
    transform: none !important;
    flex: none;
    display: inline-flex;
    align-items: center;
    width: auto !important;
    min-width: 0;
    height: 42px !important;
    margin: 0 12px 0 0 !important;
    padding: 0 22px 0 15px !important;
    border-radius: 99px !important;
}
${desk} .itemDetailPage[data-proteus-seen] .btnPlay .detailButton-icon { font-size: 22px !important; width: 22px; height: 22px; }
${desk} .itemDetailPage[data-proteus-seen] .btnPlay.btnPlay::after { margin-left: 9px; font-size: 15.5px; font-weight: 400; }

/* The player: the simple row of "Proteus Glass", with nothing over the film but a soft shade above
   and below. Only the details are finer. */
${desk} .videoOsdBottom.videoOsdBottom { padding: 150px 44px 20px !important; background: ${shade('0deg', 0.95)} !important; }
${desk} .osdHeader { padding-bottom: 70px; background: ${shade('180deg', 0.76)} !important; }
${on}.transparentDocument .dialogBackdrop { opacity: 0.12 !important; }
/* The lines are clear from their first to their last point */
${desk} .videoOsdBottom .mdl-slider-background-flex.mdl-slider-background-flex.mdl-slider-background-flex.mdl-slider-background-flex {
    height: 2px !important;
    margin-top: -1px !important;
    background: rgba(224, 230, 236, 0.26) !important;
    mask: none !important;
    border-radius: 2px;
}
${desk} .videoOsdBottom .mdl-slider-background-lower { background: rgba(224, 230, 236, 0.9) !important; }
${desk} .videoOsdBottom .mdl-slider-background-upper { background: rgba(224, 230, 236, 0.16) !important; }
${desk} .videoOsdBottom :is(.osdPositionSlider, .osdVolumeSlider).mdl-slider.mdl-slider.mdl-slider::-webkit-slider-thumb {
    width: 12px !important;
    height: 12px !important;
    border: 0 !important;
    border-radius: 50% !important;
    background: #fff !important;
    box-shadow: none !important;
    opacity: 1;
}
${desk} .videoOsdBottom .osdVolumeSlider.mdl-slider.mdl-slider.mdl-slider::-webkit-slider-thumb { width: 10px !important; height: 10px !important; border-radius: 50% !important; }
/* Chapters: a small dot each */
${desk} .videoOsdBottom .sliderContainer.sliderContainer.sliderContainer .sliderMarker.sliderMarker.sliderMarker {
    width: 5px !important;
    height: 5px !important;
    margin-left: -2.5px !important;
    border-radius: 9px !important;
    background: #f4f8fb !important;
    box-shadow: none !important;
    transform: translateY(-2.5px) !important;
}
/* A button is only light, and pause always has some */
${desk} .videoOsdBottom .paper-icon-button-light, ${desk} .osdHeader .headerButton { border-radius: 99px; }
${desk} .videoOsdBottom .paper-icon-button-light { width: 36px; height: 36px; margin-inline: 2px; border-radius: 50% !important; }
${desk} .videoOsdBottom .paper-icon-button-light > :is(.material-icons, svg) { width: 20px; height: 20px; font-size: 20px !important; }
${desk} .videoOsdBottom .buttons > div { align-items: center; }
${desk} .videoOsdBottom .paper-icon-button-light:is(:hover, :focus-visible) { background: var(--lens-over) !important; outline: 0; }
/* A ring around each would be too much for so many: only pause has one, the others get it under the pointer */
${desk} .videoOsdBottom .paper-icon-button-light:not(#a, .btnPause, :hover, :focus-visible) { --lens-rest: 0; background: none; }
${desk} .osdHeader button:not(#a) { background: none !important; }
${desk} .osdHeader button :is(svg, .material-icons) { transition: transform 0.22s cubic-bezier(0.2, 0.8, 0.3, 1), filter 0.22s ease; }
${desk} .osdHeader button:is(:hover, :focus-visible) :is(svg, .material-icons) { transform: scale(1.1); filter: drop-shadow(0 0 5px rgba(255, 255, 255, 0.7)) drop-shadow(0 0 14px rgba(255, 255, 255, 0.5)); }
${desk} .videoOsdBottom .btnPause.btnPause:not(#a) { width: 42px; height: 42px; margin-inline: 4px; --lens-rest: 0.9; }
${desk} .videoOsdBottom .btnPause.btnPause > .material-icons { width: 25px; height: 25px; font-size: 25px !important; }

/* The time under the pointer */
${desk} .videoOsdBottom .sliderBubble.sliderBubble.sliderBubble.sliderBubble { background: rgba(9, 13, 18, 0.88) !important; box-shadow: none; }
${desk} .videoOsdBottom .sliderBubble.sliderBubble.sliderBubble.sliderBubble:not(:has(.chapterThumbWrapper)) { border-radius: 99px !important; padding: 4px 13px; }

/* The next episode, and the button that skips an intro: dark enough to be read on any film, and light only at the edges */
${on} .upNextContainer.upNextContainer { border: 0; border-radius: 10px; background: radial-gradient(120% 140% at 80% 100%, rgba(22, 30, 40, 0.96), rgba(11, 15, 21, 0.9)); }
${on} .upNextContainer .upNextDialog-title { font-weight: 400; }
${on} .upNextContainer .btnStartNow.btnStartNow.btnStartNow.btnStartNow { background: var(--lens-first) !important; color: #fff !important; }
${eachOf(skips)} {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    width: auto;
    height: 42px;
    min-width: 0;
    min-height: 0;
    padding: 0 20px !important;
    border: 0 !important;
    border-radius: 99px !important;
    outline: 0;
    background: rgba(9, 13, 18, 0.74) !important;
    box-shadow: none !important;
    font-size: 15px !important;
    font-weight: 400 !important;
    line-height: 1 !important;
    letter-spacing: 0;
    text-transform: none;
    text-shadow: none !important;
    color: #f4f8fb !important;
    --lens-rest: 1;
}
${eachOf(skips, ' :is(.material-icons, svg)')} { width: 20px; height: 20px; margin: 0; font-size: 20px !important; line-height: 1; }
${eachOf(skips, ':is(:hover, :focus-visible)')} { background: rgba(24, 32, 42, 0.9) !important; color: #fff !important; }

/* The start, the greeting, and signing in */
${on} .proteusWelcome { background: var(--lens-grain), radial-gradient(60vmax 44vmax at 50% 46%, #121b25, #0b1016 56%, #070a0e); }
${on} .proteusWelcome > p { font-weight: 300; }
${on} .proteusWelcome input { border-radius: 99px; background: none; box-shadow: inset 0 0 0 1px rgba(224, 230, 236, 0.3); }
${on} .proteusWelcome input:focus { box-shadow: inset 0 0 0 1.3px rgba(255, 255, 255, 0.8); }
${on} .proteusWelcome button {
    border-radius: 99px;
    font-weight: 400;
    background: var(--lens-light), var(--lens-gleam);
    box-shadow: none;
    color: #eef3f8;
}
${on} .proteusWelcome button[type=submit] { background: var(--lens-first); }
${on} #loginPage :is(.raised, .button-submit) + .raised, ${on} #loginPage .btnQuick { margin-top: 14px; }
${on} body:has(> #container > .logo) { background: var(--lens-grain), radial-gradient(70vmax 52vmax at 50% 42%, #0c1218, #090d12 58%, #070a0e) fixed; }
${on} #connect-form > #title { font-weight: 400; }
${on} #connect-form > #address { margin-bottom: 1.6em; border-radius: 99px; background: none; box-shadow: inset 0 0 0 1px rgba(224, 230, 236, 0.3); }
${on} #connect-form > #address:focus { background: none; box-shadow: inset 0 0 0 1.3px rgba(255, 255, 255, 0.8); }
${on} #connect-form > button { border-radius: 99px; font-weight: 400; color: #fff; background: none; box-shadow: none; --lens-glow: 0.28; --lens-more: 1.3; --lens-thick: 2.8px; }
${on} #connect-form > button:hover:not(:disabled) { background: none; --lens-glow: 0.42; --lens-more: 1.6; }
${on} #connect-form > button.cancel { width: auto; min-width: 150px; min-height: 42px; padding: 0 28px; background: none; box-shadow: none; --lens-glow: 0.1; --lens-more: 1; --lens-thick: 2.2px; }
${on} #connect-form > #status { margin-bottom: 1.4em; }
${on} #connect-form > button:focus-visible { outline: 1px solid rgba(214, 226, 238, 0.36); }
${on} #connect-form > button:disabled { color: rgba(206, 220, 233, 0.5); background: var(--lens-light); --lens-rest: 0.4; }

/* Add-ons. Their blue is gone already (proteusSpeed.js), this is about shapes and grounds. */
${on} .je-page-title { font-size: 24px !important; font-weight: 400 !important; letter-spacing: -0.01em; }
${on} .je-page-title .je-page-icon { font-size: 24px !important; }
${on} :is(.je-requests-tab, .watchlist-tabs > button, .watchlist-header-stats) {
    height: auto !important;
    margin: 0 3px !important;
    padding: 9px 17px !important;
    border: 0 !important;
    border-radius: 99px !important;
    background: none !important;
    box-shadow: none !important;
    font: 400 14px/1.2 Geist, "Noto Sans", sans-serif !important;
    color: rgba(214, 226, 238, 0.76) !important;
    transition: color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease !important;
}
${on} .watchlist-header-stats { box-shadow: none !important; background: rgba(224, 232, 240, 0.06) !important; }
${on} .watchlist-header-stats span { font: inherit !important; color: inherit !important; }
${on} :is(.je-requests-tab, .watchlist-tabs > button):is(:hover, .active) { color: #fff !important; }
${eachOf(chosen, '', lit)} { border-color: transparent !important; background: none !important; box-shadow: none !important; color: #fff !important; }
${on} .watchlist-tabs > button::after { display: none !important; }
${on} .watchlist-tabs { border: 0 !important; background: none !important; }
${on} .je-request-card { border-radius: 14px !important; background: var(--lens-pane) !important; box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.07) !important; }
${on} :is(.je-request-watch-btn, .je-request-remove-btn) { background: none !important; color: #dfe7ef !important; }
${on} :is(.je-request-watch-btn, .je-request-remove-btn):hover { color: #fff !important; }
${on} .je-tie-backdrop { background: rgba(3, 5, 8, 0.62) !important; backdrop-filter: none !important; }
${on} .je-tie { border: 0 !important; border-radius: 18px !important; background: #0b1016 !important; box-shadow: 0 30px 90px rgba(0, 0, 0, 0.6), var(--lens-edge) !important; color: #dfe7ef !important; font-family: inherit !important; }
${on} .je-tie :is(.je-tie-head, .je-tie-foot) { background: none !important; border-color: var(--lens-hair) !important; }
${on} .je-tie .je-tie-title { font-size: 18px !important; font-weight: 500 !important; color: #f4f8fb !important; }
${on} .je-tie :is(section, fieldset, .je-tie-section, .je-tie-group, .je-tie-panel) { border: 0 !important; border-radius: 14px !important; background: var(--lens-pane) !important; box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.07) !important; }
${on} .je-tie button { border: 0 !important; border-radius: 99px !important; font-family: inherit !important; font-weight: 400 !important; color: #eef3f8 !important; background: var(--lens-light) !important; box-shadow: none !important; }
${on} .je-tie button:hover { background: var(--lens-over) !important; }
${on} .je-tie button:is([aria-pressed="true"], [aria-checked="true"], [aria-selected="true"], .active, .is-active, .selected, .je-tie-done, [data-tie-done]) { color: #fff !important; }
${on} .je-tie :is(.je-tie-close, .je-tie-jump) { background: none !important; }
${on} .je-tie-pill { border-color: transparent !important; background: none !important; }
${on} .je-tie-pill:has(input:checked) { color: #fff !important; }
${on} .MuiBadge-colorInfo { background-color: #dfe7ef; }
${on} .je-tie select { min-height: 36px; padding-inline: 14px !important; border: 0 !important; border-radius: 99px !important; background-color: rgba(9, 13, 18, 0.5) !important; box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.18) !important; color: #eef3f8 !important; font-family: inherit !important; }
${on} :is(.je-tie, #jellyfin-enhanced-panel) :is(input[type="range"], input[type="radio"], progress) { accent-color: #dfe7ef !important; }
${on} .je-tie input[type="checkbox"] { appearance: none; flex: none; position: relative; width: 36px !important; height: 20px !important; margin: 0 !important; border: 0 !important; border-radius: 99px; background: rgba(255, 255, 255, 0.05); box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.2); cursor: pointer; transition: background-color 0.18s ease; }
${on} .je-tie input[type="checkbox"]::after { content: ""; position: absolute; left: 3px; top: 3px; width: 14px; height: 14px; border-radius: 50%; background: rgba(224, 232, 240, 0.7); transition: translate 0.2s cubic-bezier(0.2, 0, 0, 1), background-color 0.18s ease; }
${on} .je-tie input[type="checkbox"]:checked { background: #dfe7ef; box-shadow: none; }
${on} .je-tie input[type="checkbox"]:checked::after { translate: 16px; background: #0f151c; }
${on} #jellyfin-enhanced-panel { border-radius: 18px !important; background: #0b1016 !important; backdrop-filter: none !important; box-shadow: 0 30px 90px rgba(0, 0, 0, 0.6), var(--lens-edge) !important; }
${on} #jellyfin-enhanced-panel [style*="border-left"] { border-radius: 14px !important; background: var(--lens-pane) !important; box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.07); }
${on} #jellyfin-enhanced-panel .tab-button { border-radius: 10px !important; }
${on} #jellyfin-enhanced-panel :is(button:not([class]), .je-panel-size, .je-panel-size-btn, #closeSettingsPanel, .je-pane-back, input[type="text"], input[type="search"], input[type="number"], input:not([type]), select, .je-tag-looks-save) { border-radius: 99px !important; font-weight: 400 !important; }
${on} #jellyfin-enhanced-panel :is(input[type="text"], input[type="search"], input[type="number"], input:not([type]), select) { padding-inline: 16px !important; background-color: rgba(9, 13, 18, 0.5) !important; box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.18) !important; }
${on} #jellyfin-enhanced-panel textarea { border-radius: 14px !important; padding-block: 10px !important; }

@media (prefers-reduced-motion: reduce) {
    ${eachOf(words)} { transition: none !important; scale: none !important; }
    ${on} :is(.proteusStage, .proteusStage *) { animation: none !important; transition: none !important; }
}
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
    ${on} { --proteus-soft: #d5e0ea; }
    ${on} :is(.MuiMenu-paper, .MuiPopover-paper, .MuiDialog-paper), ${on} .dialog:not(.dialog-fullscreen) { background: #0b1016 !important; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.5) !important; }
}
`;
    // ---- The light ----

    // On a round button and a poster, the light simply is where the pointer is, and shines on whatever edge is close to it. So there is no
    // side that it could jump to: in the very middle of a button, its whole edge is lit the same. Outside of
    // a button, it stands at the point of the edge that is closest. A second, weaker one is across.
    // Where everything is, is only measured right after a picture was drawn. In the middle of a movement, the browser
    // would work out the whole page for each answer. So a picture of the light only writes, and only for what is
    // within its reach and really changes: what is far away changes in larger steps, or not at all.
    const STALE = 400, OLD = 2500, REACH = 1.5;
    const given = new WeakMap();    // button -> the values it has
    const inReach = new WeakSet(), skipped = new WeakSet();
    let pointer = null, card = null, isAsked = false, isStale = true, lookedAt = 0, scrolledAt = 0;
    let lights = [], lines = [], said = [], own = [], ownCard = null;
    // All of them, also those out of sight. To find them takes longer than to measure them, so that is done once in a
    // while, and as soon as the pointer is on one that is not known yet.
    let found = [[], [], []], isFound = new WeakSet(), foundAt = -OLD;
    const onScreen = e => {
        const b = e.getBoundingClientRect();
        return b.width && b.bottom > 0 && b.right > 0 && b.top < innerHeight && b.left < innerWidth ? [e, b] : null;
    };
    const find = (root, list) => [...root.querySelectorAll(list)];
    const look = () => {
        if (!isOn()) return;
        const now = performance.now();
        if (isStale || now - lookedAt > STALE) {
            lookedAt = now;
            if (now - foundAt > OLD) {
                foundAt = now;
                found = [find(document, lit).filter(e => !e.closest('.card')), find(document, '.proteusLine'), find(document, words)];
                isFound = new WeakSet(found.flat());
            }
            [lights, lines, said] = found.map(list => list.map(onScreen).filter(Boolean).slice(0, 80));
        }
        // The buttons on a poster are only there while the pointer is on it
        ownCard = card;
        own = card?.isConnected ? [...find(card, '.cardScalable'), ...find(card, lit)].map(onScreen).filter(Boolean) : [];
        isStale = false;
        ask();
    };
    // On a pill, the light glides along the upper and the lower edge. Which of the two is the stronger one changes
    // little by little on the way through the button, so there is nothing to jump in its middle either.
    const ringed = `${rounds}, .cardScalable`;
    const inSteps = (value, size) => Math.round(value / size) * size;
    const farFrom = (b, x, y) => Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom));
    const give = (e, values, names) => {
        const text = values.join(' ');
        if (given.get(e) === text) return;
        given.set(e, text);
        names.forEach((name, i) => e.style.setProperty(`--lens-${name}`, values[i]));
    };
    const glide = (e, b, x, y, rem, far) => {
        const near = 1 / (1 + far * far * 9), isNear = near > 0.5;
        const side = inSteps(32 + clamp((x - b.left) / b.width) * 36, isNear ? 1 : 6);
        const low = clamp(0.5 + (y - b.top - b.height / 2) / (b.height + 6 * rem));
        const main = 0.62 + 0.3 * near, other = 0.4 + 0.12 * near, soft = low * low * (3 - 2 * low), fine = isNear ? 0.01 : 0.04;
        give(e, [`${side}%`, `${100 - side}%`, inSteps(main + (other - main) * soft, fine).toFixed(2), inSteps(other + (main - other) * soft, fine).toFixed(2)], ['tx', 'bx', 't', 'u']);
    };
    const ring = (e, b, x, y, rem, far) => {
        const most = 0.34 + 0.66 / (1 + far * far * 9), isNear = far < 0.3, step = isNear ? 1 : 6;
        const X = Math.round(clamp(inSteps(x - b.left, step), 0, b.width)), Y = Math.round(clamp(inSteps(y - b.top, step), 0, b.height));
        const strong = inSteps(most, isNear ? 0.01 : 0.04);
        const size = Math.min(b.width, b.height);     // small and round: two arcs, not a whole ring
        give(e, [`${X}px`, `${Y}px`, `${Math.round(b.width - X)}px`, `${Math.round(b.height - Y)}px`, strong.toFixed(2), (strong * 0.42).toFixed(2),
            `${Math.round(size < 4 * rem ? size * 0.92 : clamp(size * 1.7, 2.6 * rem, 7 * rem))}px`], ['hx', 'hy', 'ox', 'oy', 'hs', 'os', 'r']);
    };
    // Once more when the pointer has left, so that nothing stays bright
    const isIn = (e, is) => {
        const was = inReach.has(e);
        if (is) inReach.add(e);
        else inReach.delete(e);
        return is || was || !given.has(e);
    };
    const shine = () => {
        isAsked = false;
        if (!isOn() || !pointer) return;
        if (isStale || card !== ownCard || performance.now() - lookedAt > STALE) window.proteusCalm('light', look);
        if (isStale) return;
        const [x, y] = pointer, rem = innerWidth / 120;
        for (const [e, b] of card === ownCard ? [...lights, ...own] : lights) {
            const far = farFrom(b, x, y) / rem / 26;
            if (!isIn(e, far < REACH)) continue;
            (e.matches(ringed) ? ring : glide)(e, b, x, y, rem, far);
        }
        // The light behind the words comes up a little before the pointer is there. It fades from step to step by
        // itself, and each step starts that anew, so there are only a few.
        for (const [e, b] of said) {
            const far = farFrom(b, x, y) / rem;
            const near = far > 9 ? 0 : inSteps(0.34 * (1 - far / 9) ** 2, 0.05);
            if (!near && !given.get(e)) continue;
            if (!near) {
                given.set(e, '');
                e.style.setProperty('--lens-near', '0');
            } else give(e, [near.toFixed(2), `${Math.round(43 + clamp((x - b.left) / b.width) * 14)}%`, `${Math.round(43 + clamp((y - b.top) / b.height) * 14)}%`], ['near', 'gx', 'gy']);
        }
        for (const [e, b] of lines) {
            const d = Math.max(b.top - y, 0, y - b.bottom) / rem / 16;
            if (!isIn(e, d < 2.4)) continue;
            const near = (1 / (1 + d * d * 6)).toFixed(2), at = `${inSteps(clamp(x - b.left, 0, b.width), d < 0.5 ? 1 : 8)}px`;
            if (given.get(e) === near + at) continue;
            given.set(e, near + at);
            e.style.setProperty('--near', near);
            e.style.setProperty('--x', at);
        }
    };
    const ask = () => {
        if (isAsked) return;
        isAsked = true;
        requestAnimationFrame(shine);
    };
    document.addEventListener('pointermove', e => {
        pointer = [e.clientX, e.clientY];
        const over = e.target.closest?.('.cardBox:not(.visualCardBox), button, a');
        card = over?.matches('.cardBox') ? over : over?.closest('.cardBox:not(.visualCardBox)') ?? null;
        if (over && !card && !isFound.has(over) && !skipped.has(over)) {
            // Something new, or something without light. Only the first is worth another look.
            skipped.add(over);
            if (over.matches(`${lit}, ${words}`)) { foundAt = -OLD; isStale = true; }
        }
        // (what passes below the pointer while the page scrolls needs no light)
        if (e.timeStamp - scrolledAt > 120) ask();
    }, { passive: true, capture: true });
    for (const name of ['scroll', 'resize']) window.addEventListener(name, e => { isStale = true; scrolledAt = e.timeStamp; }, { capture: true, passive: true });

    // Only made once it is needed
    let sheet = null;
    const makeSheet = () => {
        sheet = new CSSStyleSheet();
        sheet.replaceSync(css());
        window.proteusSpread?.(sheet);
        return sheet;
    };

    const enter = page => {
        if (!isOn()) return;
        place();
        if (page?.matches('.homePage')) lookHome(page);
        else clearInterval(looking);
        window.proteusCalm('room', measure);
        follow(page?.matches('.itemDetailPage, #videoOsdPage') ? page : undefined);
    };
    const pictures = new MutationObserver(() => window.proteusCalm('stage', follow));
    const watch = () => {
        const container = document.querySelector('.backdropContainer');
        if (container && container !== watch.at) {
            watch.at = container;
            pictures.disconnect();
            pictures.observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
        }
    };
    // The link in the bar that leads to the page that is open
    const markHere = () => {
        const wanted = /[?&](topParentId=[0-9a-f-]+|tab=[1-9])/i.exec(location.hash)?.[1];
        for (const link of document.querySelectorAll('.MuiAppBar-root > .MuiToolbar-root > .MuiStack-root > a')) link.toggleAttribute('data-proteus-here', !!wanted && (link.getAttribute('href') ?? '').includes(wanted));
    };
    document.addEventListener('viewshow', () => { markHere(); setTimeout(markHere, 600); });
    window.addEventListener('proteusway', () => setTimeout(markHere, 60));
    document.addEventListener('viewbeforeshow', e => { if (isOn() && e.target.matches?.('.itemDetailPage')) fit(e.target); });
    document.addEventListener('viewshow', e => {
        clearTimeout(isBetween);
        isBetween = 0;
        watch();
        enter(e.target);
        arrive();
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
            document.documentElement.removeAttribute('data-proteus-top');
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
