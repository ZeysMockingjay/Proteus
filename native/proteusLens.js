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
    const MAP = [384, 216];
    const canvasOf = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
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
    const maps = {};
    const mapsOf = kind => maps[kind] ??= (fade => ({
        // What is left of each colour, and what the dark adds
        light: each(fade, (d, n, r, g, b) => { d[n] = r * 255 + 0.5; d[n + 1] = g * 255 + 0.5; d[n + 2] = b * 255 + 0.5; d[n + 3] = 255; }),
        dark: each(fade, (d, n, r, g, b) => { d[n] = DEEP[0] * (1 - r) + 0.5; d[n + 1] = DEEP[1] * (1 - g) + 0.5; d[n + 2] = DEEP[2] * (1 - b) + 0.5; d[n + 3] = 255; }),
        // How soft the picture is
        soft: [[0.04, 0.45], [0.2, 0.85]].map(([a, b]) => each({ side: fade.side }, (d, n, r) => { d[n + 3] = 255 * step(a, b, 1 - r); }))
    }))(FADES[kind]);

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

    // Draws the picture of a film with its soft edges
    const draw = (canvas, image, kind) => {
        const { width: w, height: h } = canvas, fade = FADES[kind], pen = canvas.getContext('2d', { alpha: false });
        const wide = Math.round(w * fade.wide), high = fade.wide < 1 ? Math.min(h, Math.round(wide * 9 / 16)) : h, left = w - wide;
        const size = Math.max(wide / image.naturalWidth, high / image.naturalHeight), [iw, ih] = [wide / size, high / size];
        pen.fillStyle = `rgb(${DEEP})`;
        pen.fillRect(0, 0, w, h);
        pen.imageSmoothingQuality = 'high';
        pen.drawImage(image, (image.naturalWidth - iw) / 2, (image.naturalHeight - ih) * fade.up, iw, ih, left, 0, wide, high);
        const { light, dark, soft } = mapsOf(kind);
        const over = (picture, how) => {
            pen.globalCompositeOperation = how;
            pen.drawImage(picture, left, 0, wide, high);
            pen.globalCompositeOperation = 'source-over';
        };
        // Two softer versions of it: making a picture small and large again is the cheapest blur
        if (fade.side) for (const [i, tiny] of [150, 44].entries()) {
            let from = canvas, part = [left, 0, wide, high];
            for (const width of [tiny, tiny * 3, wide]) {
                const next = canvasOf(width, Math.round(width * high / wide)), to = next.getContext('2d');
                to.imageSmoothingQuality = 'high';
                to.drawImage(from, ...part, 0, 0, next.width, next.height);
                [from, part] = [next, [0, 0, next.width, next.height]];
            }
            const to = from.getContext('2d');
            to.globalCompositeOperation = 'destination-in';
            to.drawImage(soft[i], 0, 0, from.width, from.height);
            over(from, 'source-over');
        }
        pen.fillStyle = `rgba(${DEEP},${fade.dim})`;
        pen.fillRect(left, 0, wide, high);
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
    const isHome = () => /^#?[/]?(home)?([?]|$)/.test(location.hash);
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
        return all.length > 1 ? all.find(p => p.getClientRects().length) : all[0]?.checkVisibility() ? all[0] : undefined;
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
    window.addEventListener('hashchange', () => {
        if (!isOn() || !isDesk()) return;
        leave();
        const id = idOfPage();
        if (!id) return;
        prepare(id).catch(() => known.has(id) || unknown.add(id)).then(() => {
            // (the page itself may still be on its way)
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
    const follow = () => {
        if (!isOn()) return;
        const page = pageOf();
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

    // ---- The look ----

    const on = 'html[data-proteus="lens"]';
    const desk = `${on}.layout-desktop`;
    const controls = '.raised, .fab, .btnPlay, .MuiButton-root, .smart-search-btn, .emby-input, .emby-textarea, .emby-select';
    // A shade over a film. It starts and ends without an edge, and gets bluer where it gets weaker.
    const shade = (to, most) => `linear-gradient(${to}, ${Array.from({ length: 13 }, (_, i) => {
        const u = i / 12, blue = [5 + 9 * u, 8 + 15 * u, 12 + 24 * u].map(Math.round);
        return `rgba(${blue}, ${(most * (1 - step(0, 1, u))).toFixed(3)}) ${(u * 100).toFixed(1)}%`;
    }).join(', ')})`;
    const css = () => `
/* A highlight is a very flat ellipse on an edge: widest in its middle, and thinner to both sides. */
${on} {
    --lens-grain: url("${drawGrain().toDataURL()}");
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
    --lens-first: radial-gradient(58% 2.8px at 42% 0, #fff, rgba(255, 255, 255, 0)), radial-gradient(54% 2.4px at 60% 100%, rgba(236, 244, 251, 0.9), rgba(236, 244, 251, 0)), radial-gradient(70% 110% at 50% 118%, rgba(190, 216, 242, 0.3), rgba(190, 216, 242, 0.05));
    --lens-over: radial-gradient(56% 2.4px at 46% 0, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0)), radial-gradient(52% 2px at 56% 100%, rgba(224, 236, 247, 0.7), rgba(224, 236, 247, 0)), radial-gradient(60% 90% at 56% 116%, rgba(178, 206, 236, 0.18), rgba(178, 206, 236, 0));
    --lens-gleam: radial-gradient(52% 60% at 60% 112%, rgba(178, 206, 236, 0.1), rgba(178, 206, 236, 0));
}
:where(html[data-proteus="lens"]) { background-color: #070a0e !important; }

/* Behind the page: the plain dark, and on it the picture with its lens */
${on}:not(.transparentDocument) .backgroundContainer.backgroundContainer {
    display: block !important;
    z-index: -2;
    background: var(--lens-grain), radial-gradient(80vw 90vh at 50% 12vh, #10171f, #0a0f14 58%, #070a0e) !important;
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
${on}[data-proteus-top]:not(.transparentDocument) .backgroundContainer.backgroundContainer { background: var(--lens-grain), #070a0e !important; }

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
/* The places are words, without a symbol each */
${desk} .MuiAppBar-root:not(.osdHeader) > .MuiToolbar-root > .MuiStack-root > a:not(:first-of-type) .MuiButton-startIcon,
${desk} .MuiAppBar-root:not(.osdHeader) > .MuiToolbar-root > .MuiStack-root > a[id^="customTabButton"]::before { display: none; }
${desk} .MuiAppBar-root:not(.osdHeader) > .MuiToolbar-root > .MuiStack-root > a:not(:first-of-type) { padding-inline: 11px; }
/* The quick copy of the home page brings its own bar */
${on}:has(> .proteusHome > .bar) .MuiAppBar-root { opacity: 0; }
/* Home and Discover: a fading line below the chosen one */
${desk} .kefin-home-category-item .kefin-home-category-btn-label.kefin-home-category-btn-label { box-shadow: none; font-weight: 400 !important; }
${desk} .kefin-home-category-item.is-active .kefin-home-category-btn-label.kefin-home-category-btn-label { box-shadow: none; background: radial-gradient(56% 1.8px at 50% 100%, #f4f9fd, rgba(244, 249, 253, 0)) !important; }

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
    height: 44px;
    margin-right: 22px;
    padding: 0 24px 0 20px;
    border-radius: 99px;
    font-size: 15.5px;
    line-height: 1;
}
/* How much of it was seen: a fine line with a small bar where it goes on */
.proteusPart { position: relative; width: 116px; height: 1.5px; border-radius: 1px; background: rgba(206, 222, 238, 0.24); }
.proteusPart[hidden] { display: none; }
.proteusPart > i { position: absolute; inset: 0 auto 0 0; min-width: 2px; background: linear-gradient(90deg, rgba(214, 228, 242, 0.5), #f4f9fd); }
.proteusPart > i::after { content: ""; position: absolute; right: -1.5px; top: -4.25px; width: 3px; height: 10px; border-radius: 2px; background: #f4f9fd; }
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
${on} [data-proteus-chosen] > .cardBox > .cardScalable::before {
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
${on} :is(.button-submit, .MuiButton-containedPrimary, .MuiButtonGroup-contained .MuiButton-contained, .smart-search-btn.active, .proteusGo, .mainDetailButtons > .btnPlay.btnPlay) {
    background: var(--lens-first) !important;
    box-shadow: none !important;
    color: #fff !important;
}
${on} :is(.proteusGo, .mainDetailButtons > .btnPlay.btnPlay):is(:hover, :focus-visible) { background: radial-gradient(70% 3.2px at 46% 0, #fff, rgba(255, 255, 255, 0)), radial-gradient(66% 2.8px at 56% 100%, #fff, rgba(255, 255, 255, 0)), radial-gradient(76% 120% at 50% 118%, rgba(190, 216, 242, 0.46), rgba(190, 216, 242, 0.08)) !important; }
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
${desk} .itemDetailPage[data-proteus-seen] .mainDetailButtons > .detailButton:not(.btnPlay) { border-radius: 99px !important; width: 48px; min-width: 0; height: 40px; margin: 0 !important; padding: 0 !important; justify-content: center; color: #cfdbe6; }
${desk} .itemDetailPage[data-proteus-seen] .mainDetailButtons > .detailButton:not(.btnPlay):hover { background: var(--lens-over) !important; color: #fff; }
${desk} .itemDetailPage[data-proteus-seen] .trackSelections { order: 6; margin: 8px 0 0 !important; padding: 0 !important; width: min(460px, 100%); background: none !important; box-shadow: none; }
${desk} .itemDetailPage[data-proteus-seen] .trackSelections .trackSelectionFieldContainer:not(.hide) { display: flex !important; align-items: center; margin: 0 0 4px !important; }
${desk} .itemDetailPage[data-proteus-seen] .trackSelections .selectLabel { min-width: 92px; margin: 0 !important; padding: 0 !important; color: #8699aa; }
${desk} .itemDetailPage[data-proteus-seen] .trackSelections .emby-select { padding: 7px 24px 7px 0 !important; margin: 0 !important; }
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
    height: 46px !important;
    margin: 0 14px 0 0 !important;
    padding: 0 26px 0 18px !important;
    border-radius: 99px !important;
}
${desk} .itemDetailPage[data-proteus-seen] .btnPlay .detailButton-icon { font-size: 22px !important; width: 22px; height: 22px; }
${desk} .itemDetailPage[data-proteus-seen] .btnPlay.btnPlay::after { margin-left: 9px; font-size: 15.5px; font-weight: 400; }

/* The player: the simple row of "Proteus Glass", with nothing over the film but a soft shade above
   and below. Only the details are finer. */
${desk} .videoOsdBottom.videoOsdBottom { padding: 150px 44px 20px !important; background: ${shade('0deg', 0.95)} !important; }
${desk} .osdHeader { padding-bottom: 70px; background: ${shade('180deg', 0.76)} !important; }
${on}.transparentDocument .dialogBackdrop { opacity: 0.12 !important; }
/* The lines get brighter towards the point, which is a small bar */
${desk} .videoOsdBottom .mdl-slider-background-flex.mdl-slider-background-flex.mdl-slider-background-flex.mdl-slider-background-flex {
    height: 2px !important;
    margin-top: -1px !important;
    background: rgba(206, 222, 238, 0.2) !important;
}
${desk} .videoOsdBottom .mdl-slider-background-lower { background: linear-gradient(90deg, rgba(214, 228, 242, 0.5), #f6fafd) !important; }
${desk} .videoOsdBottom .mdl-slider-background-upper { background: rgba(214, 228, 242, 0.14) !important; }
${desk} .videoOsdBottom :is(.osdPositionSlider, .osdVolumeSlider).mdl-slider.mdl-slider.mdl-slider::-webkit-slider-thumb {
    width: 12px !important;
    height: 14px !important;
    border: solid transparent !important;
    border-width: 0 4.5px !important;
    border-radius: 6px / 2px !important;
    background: #fff padding-box !important;
    box-shadow: none !important;
    opacity: 1;
}
${desk} .videoOsdBottom .osdVolumeSlider.mdl-slider.mdl-slider.mdl-slider::-webkit-slider-thumb { height: 10px !important; }
/* Chapters: a small pill each */
${desk} .videoOsdBottom .sliderContainer.sliderContainer.sliderContainer .sliderMarker.sliderMarker.sliderMarker {
    width: 7px !important;
    height: 3px !important;
    margin-left: -3.5px !important;
    border-radius: 2px !important;
    background: #c3d3e2 !important;
    transform: translateY(-1.5px) !important;
}
/* A button is only light, and pause always has some */
${desk} .videoOsdBottom .paper-icon-button-light, ${desk} .osdHeader .headerButton { border-radius: 99px; }
${desk} .videoOsdBottom .paper-icon-button-light:hover, ${desk} .osdHeader .headerButton:hover { background: var(--lens-over) !important; }
${desk} .videoOsdBottom .btnPause.btnPause { width: 58px; margin-inline: 6px; background: var(--lens-light), var(--lens-gleam) !important; }
${desk} .videoOsdBottom .btnPause.btnPause:hover { background: var(--lens-first) !important; }
/* The time under the pointer */
${desk} .videoOsdBottom .sliderBubble.sliderBubble.sliderBubble.sliderBubble { background: var(--lens-light), rgba(9, 13, 18, 0.88) !important; box-shadow: none; }
${desk} .videoOsdBottom .sliderBubble.sliderBubble.sliderBubble.sliderBubble:not(:has(.chapterThumbWrapper)) { border-radius: 99px !important; padding: 4px 13px; }

/* The next episode, and the button that skips an intro: dark enough to be read on any film, and light only at the edges */
${on} .upNextContainer.upNextContainer { border: 0; border-radius: 8px; background: var(--lens-light), radial-gradient(90% 120% at 100% 100%, rgba(12, 17, 24, 0.94), rgba(9, 13, 18, 0.8)); }
${on} .upNextContainer .upNextDialog-title { font-weight: 400; }
${on} .upNextContainer .btnStartNow.btnStartNow.btnStartNow.btnStartNow { background: var(--lens-first) !important; color: #fff !important; }
${on} .skip-button.skip-button { border: 0; background: var(--lens-light), rgba(9, 13, 18, 0.82); }
${on} .skip-button.skip-button:is(:hover, :focus-visible) { background: var(--lens-over), rgba(9, 13, 18, 0.88); }

/* The start, the greeting, and signing in */
${on} .proteusWelcome { background: var(--lens-grain), radial-gradient(60vmax 44vmax at 50% 46%, #121b25, #0b1016 56%, #070a0e); }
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
${on} .proteusWelcome button[type=submit] { background: var(--lens-first); }
${on} #loginPage :is(.raised, .button-submit) + .raised, ${on} #loginPage .btnQuick { margin-top: 14px; }
${on} body:has(> #container > .logo) { background: var(--lens-grain), radial-gradient(70vmax 52vmax at 50% 42%, #0c1218, #090d12 58%, #070a0e) fixed; }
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
    ${on} :is(.proteusStage, .proteusStage *) { animation: none !important; transition: none !important; }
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
        window.proteusSpread?.(sheet);
        return sheet;
    };

    const enter = page => {
        if (!isOn()) return;
        place();
        if (page?.matches('.homePage')) lookHome(page);
        else clearInterval(looking);
        follow();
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
    document.addEventListener('viewbeforeshow', e => { if (isOn() && e.target.matches?.('.itemDetailPage')) fit(e.target); });
    document.addEventListener('viewshow', e => {
        clearTimeout(isBetween);
        isBetween = 0;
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
