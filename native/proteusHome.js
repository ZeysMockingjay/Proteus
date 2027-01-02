// Shows the home page as it was left, right away, while the web app builds the new one behind it.
//
// The home page is built from nothing each time: after a start, and whenever somebody comes back to
// it. That takes a second or more, whatever is done about it. But what it will show is known: nearly
// always the same as before. So while nothing goes on, everything that can be seen of it is copied
// into a flat drawing of a few hundred simple pieces: pictures, boxes and lines of text, each at its
// place. The copy needs no style sheet of the page, so it can also be shown before there are any.
//
// It is only there until the real page has its pictures. A click on it does what it would do there.
// The copy for the next start lies in the storage of the page, in the profile of the user.
//
// The libraries get the same, each with a copy of its own.
(() => {
    const KEY = 'proteusHome';
    const OLDEST = 14 * 24 * 60 * 60 * 1000;
    const LONGEST = 9000;           // until the real page is shown in any case, in ms
    if (window.top !== window || !/^https?:$/.test(location.protocol) || window.jmpInfo.settings.main.fasterPages === false) return;

    const isHome = (hash = location.hash) => /^#?[/]?(home([?]tab=0)?)?$/.test(hash.replace(/^#[/]/, ''));
    // The name of a page that is copied: "home", or a library
    const nameOf = (hash = location.hash) => {
        if (isHome(hash)) return 'home';
        const [, kind, questions] = /^#?[/]?(movies|tv|boxsets|homevideos|list)[?](.*)$/.exec(hash) ?? [];
        const q = new URLSearchParams(questions), id = q.get('topParentId');
        return id && [...q.keys()].every(key => /^(topParentId|collectionType|tab|serverId)$/.test(key)) ? `${kind} ${id} ${q.get('tab') || 0}` : '';
    };
    const person = () => {
        try {
            const { Servers } = JSON.parse(localStorage.getItem('jellyfin_credentials'));
            const server = Servers.filter(s => s.AccessToken && s.UserId).sort((a, b) => (b.DateLastAccessed || 0) - (a.DateLastAccessed || 0))[0];
            return server && `${server.Id}/${server.UserId}`;
        } catch {
            return null;
        }
    };
    // The copy only fits a window of the same size and the same look
    const shape = () => [innerWidth, innerHeight, devicePixelRatio, window.jmpInfo.proteusVersion, window.jmpInfo.settings.main.glassLook !== false, window.jmpInfo.settings.main.theme].join();

    // ---- Making the copy ----

    const n = v => Math.round(v * 100) / 100;
    const safe = text => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
    const seen = colour => !!colour && colour !== 'transparent' && !/^rgba\([^)]*, 0\)$/.test(colour);

    // Goes through what can be seen of "root". Gives the browser a chance to do something else now and then.
    function* read(root, copy, opacity = 1) {
        // Each part that is drawn by itself starts at a whole pixel. The rows are in such parts, in
        // each other, so what is in them ends up to a pixel away from where it says it is: dx and dy
        const stack = [[root, opacity, 0, 0]];
        let dx = 0, dy = 0;
        const { pieces, links, styles } = copy;
        const place = (x, y, w, h) => `left:${n(x)}px;top:${n(y)}px;width:${n(w)}px;height:${n(h)}px`;
        const name = style => {
            if (!styles.has(style)) styles.set(style, `${copy.letter}${styles.size}`);
            return styles.get(style);
        };
        const add = ([x, y, ...size], style, inside = '', tag = 'i', more = '') => pieces.push(`<${tag} class="${name(style)}" style="${place(x + dx, y + dy, ...size)}"${more}>${inside}</${tag}>`);
        // The icons of Proteus come as drawings inside of the page. For each one that is a mask, the browser builds a page of
        // its own, 3 ms every time, and that at the start.
        const iconOf = mask => {
            const [, text = ''] = /^url\("data:image\/svg\+xml,([^"]+)"\)$/.exec(mask) ?? [];
            try {
                const drawing = decodeURIComponent(text), isOurs = /^<svg xmlns="[^"]+" viewBox="[^"]+" fill="none" stroke="#000"[^]*<\/svg>$/.test(drawing);
                const isPlain = !/<(?!\/?(svg|g|path|circle|ellipse|rect|line|polyline|polygon)\b)|\son|style|url/i.test(drawing);
                return isOurs && isPlain && !/(fill|stroke)="(?!none"|#000")/.test(drawing) ? drawing.replace(/#000\b/g, 'currentColor') : '';
            } catch { return ''; }
        };
        const paint = (c, box, dim) => {
            const fade = dim < 0.995 ? `;opacity:${n(dim)}` : '';
            const round = c.borderRadius !== '0px' ? `;border-radius:${c.borderRadius}` : '';
            // The lights on the edge of a button: a picture that is cut out by another one
            if (/gradient[(]/.test(c.maskImage)) {
                if (c.backgroundImage === 'none' && !seen(c.backgroundColor) && c.boxShadow === 'none') return;
                const same = ['background-color', 'background-image', 'background-size', 'background-position', 'background-repeat', 'background-origin', 'background-clip',
                    'mask-image', 'mask-size', 'mask-position', 'mask-repeat', 'mask-origin', 'mask-clip', 'mask-composite', 'padding', 'box-shadow'];
                add(box, `${same.map(name => `${name}:${c.getPropertyValue(name)}`).join(';')}${round}${fade}`);
                return;
            }
            if (c.maskImage && c.maskImage !== 'none') {
                if (!seen(c.backgroundColor)) return;
                const drawing = iconOf(c.maskImage);
                if (drawing) add(box, `color:${c.backgroundColor}${fade}`, drawing);
                else add(box, `background:${c.backgroundColor};mask:${c.maskImage} center/contain no-repeat${fade}`);
                return;
            }
            // (without the fine grain, which would be far larger than everything else)
            const picture = c.backgroundImage !== 'none' ? c.backgroundImage.replace(/^url\("data:[^"]{4000,}"\), /, '') : '';
            const shadow = c.boxShadow !== 'none' ? c.boxShadow : '';
            let lines = '';
            for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
                const wide = c[`border${side}Width`], colour = c[`border${side}Color`];
                if (wide !== '0px' && c[`border${side}Style`] !== 'none' && seen(colour)) lines += `border-${side.toLowerCase()}:${wide} solid ${colour};`;
            }
            if (!picture && !shadow && !lines && !seen(c.backgroundColor)) return;
            const own = /^url\(/.test(picture) && picture.length < 1000;
            add(box, `${seen(c.backgroundColor) ? `background-color:${c.backgroundColor};` : ''}${picture && !own ? `background-image:${picture};` : ''}${picture ? `background-size:${c.backgroundSize};background-position:${c.backgroundPosition};background-repeat:${c.backgroundRepeat};` : ''}${lines}${shadow ? `box-shadow:${shadow}` : ''}${round}${fade}`,
                '', 'i', own ? ` data-picture="${safe(picture.slice(4, -1).replace(/^"|"$/g, ''))}"` : '');
        };
        let count = 0;
        while (stack.length) {
            const [e, before, x, y] = stack.pop();
            [dx, dy] = [x, y];
            if (typeof e === 'function') {
                e();
                continue;
            }
            if (e.matches('.backdropImage:not(.displayingBackdropImage)')) continue;
            if (++count % 30 === 0) yield;
            const r = e.getBoundingClientRect();
            const out = r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth;
            if (out && r.width && e.matches('.card, .verticalSection, .emby-scroller, button, a')) continue;
            const c = getComputedStyle(e);
            if (c.display === 'none' || c.visibility !== 'visible') continue;
            const dim = before * c.opacity;
            if (dim < 0.02) continue;
            if (c.willChange === 'transform' || c.transform !== 'none' || /layout|paint|content|strict/.test(c.contain)) [dx, dy] = [Math.round(r.left + dx) - r.left, Math.round(r.top + dy) - r.top];
            const [sx, sy] = [dx, dy];

            if (!out && r.width && r.height) {
                if (e.matches('.card[data-id]')) {
                    const { id, serverid } = e.dataset;
                    links.push([r, e.querySelector('a[href*="#/"]')?.getAttribute('href') || `#/details?id=${id}&serverId=${serverid || ''}`, id]);
                    copy.cards++;
                } else if (e.matches('a[href*="#/"]') && !e.closest('.card')) links.push([r, e.getAttribute('href'), '']);
                const box = [r.left, r.top, r.width, r.height];
                if (e.dataset?.lens) {
                    add(box, dim < 0.995 ? `opacity:${n(dim)}` : '', '', 'canvas', ` data-lens="${safe(e.dataset.lens)}"`);
                    continue;
                }
                if (e.localName === 'canvas') {
                    // The light behind the small logo
                    if (e.width && e.width <= 160) add(box, dim < 0.995 ? `opacity:${n(dim)}` : '', '', 'img', ` alt="" src="${e.toDataURL()}"`);
                    continue;
                }
                if (e.localName === 'svg') {
                    if (c.maskImage !== 'none') paint(c, box, dim);
                    else if (e.outerHTML.length < 12000) add(box, `color:${c.color}${dim < 0.995 ? `;opacity:${n(dim)}` : ''}`, e.outerHTML.replace(/proteusGather/g, 'proteusHomeGather'));
                    continue;
                }
                if (e.localName === 'img') {
                    if (e.complete && e.naturalWidth) add(box, `object-fit:${c.objectFit};border-radius:${c.borderRadius}${dim < 0.995 ? `;opacity:${n(dim)}` : ''}`, '', 'img', ` alt="" data-picture="${safe(e.currentSrc)}"`);
                    continue;
                }
                paint(c, box, dim);
                if (e.localName === 'input' && e.placeholder && !e.value) {
                    const p = getComputedStyle(e, '::placeholder'), from = parseFloat(c.paddingLeft) || 0;
                    add([r.left + from, r.top, r.width - from, r.height], `font:${c.fontWeight} ${c.fontSize}/${n(r.height)}px ${c.fontFamily.replace(/"/g, "'")};color:${p.color};letter-spacing:${c.letterSpacing};white-space:nowrap;overflow:hidden;opacity:${n(dim * p.opacity)}`, safe(e.placeholder));
                }
                for (const which of ['::before', '::after']) {
                    const p = getComputedStyle(e, which);
                    if (p.content === 'none' || p.content === 'normal' || p.display === 'none') continue;
                    // A symbol out of the font of the web client
                    const sign = /material-icons/.test(e.className) && /^"(.)"$/u.exec(p.content);
                    if (sign) {
                        add(box, `font:${p.fontWeight} ${p.fontSize}/${n(r.height)}px ${p.fontFamily.replace(/"/g, "'")};color:${p.color};text-align:center;white-space:nowrap${dim < 0.995 ? `;opacity:${n(dim)}` : ''}`, sign[1]);
                        continue;
                    }
                    const w = parseFloat(p.width), h = parseFloat(p.height);
                    if (!w || !h) continue;
                    // A word that the style adds to a button, such as "Play"
                    const word = /^"(.{2,})"$/.exec(p.content);
                    if (word && p.position === 'static' && /flex/.test(c.display)) {
                        const from = which === '::after' ? r.right - (parseFloat(c.paddingRight) || 0) - w : r.left + (parseFloat(c.paddingLeft) || 0);
                        add([from, r.top + (r.height - h) / 2, w + 2, h], `font:${p.fontWeight} ${p.fontSize}/${n(h)}px ${p.fontFamily.replace(/"/g, "'")};color:${p.color};white-space:nowrap${dim < 0.995 ? `;opacity:${n(dim)}` : ''}`, safe(word[1]));
                        continue;
                    }
                    const at = p.position === 'absolute' ? [r.left + (parseFloat(p.left) || 0), r.top + (parseFloat(p.top) || 0)] : [r.left + (r.width - w) / 2, r.top + (r.height - h) / 2];
                    const spot = [...at, w, h], strength = dim * p.opacity;
                    if (which === '::before' && !(p.zIndex > 0)) paint(p, spot, strength);
                    else stack.push([() => paint(p, spot, strength), 1, dx, dy]);    // lies above the children
                }
                for (const node of e.childNodes) {
                    if (node.nodeType !== 3 || !node.data.trim() || /material-icons/.test(e.className)) continue;
                    const range = document.createRange();
                    range.selectNodeContents(node);
                    const lines = range.getClientRects();
                    if (!lines.length || lines[0].bottom <= 0 || lines[0].top >= innerHeight) continue;
                    const all = range.getBoundingClientRect();
                    const one = lines.length === 1;
                    const wide = Math.min(all.width, r.right - all.left) + (one && all.right <= r.right + 1 ? 2 : 0);
                    if (wide < 2) continue;
                    // The browser rounds the space above a line down, so the line has to start where it did
                    const high = parseFloat(c.lineHeight) || lines[0].height;
                    const above = Math.floor((high - lines[0].height) / 2);
                    add([all.left, all.top - above, wide, all.height + high - lines[0].height], `font:${c.fontStyle} ${c.fontVariantCaps} ${c.fontWeight} ${c.fontSize}/${n(high)}px ${c.fontFamily.replace(/"/g, "'")};color:${c.color};letter-spacing:${c.letterSpacing};text-transform:${c.textTransform}${c.textShadow !== 'none' ? `;text-shadow:${c.textShadow}` : ''};white-space:${one ? 'nowrap' : 'normal'};overflow:hidden;text-overflow:ellipsis${dim < 0.995 ? `;opacity:${n(dim)}` : ''}`, safe(node.data.trim()));
                }
            }
            // The last one ends up on top, as on the page
            // (the web app writes what stands on a poster before the poster)
            const signs = e.classList.contains('cardImageContainer') && e.querySelector(':scope > .indicators');
            if (signs) stack.push([signs, dim, sx, sy]);
            for (let i = e.children.length - 1; i >= 0; i--) if (e.children[i] !== signs) stack.push([e.children[i], dim, sx, sy]);
        }
    }
    const finish = (copy, inside = '.proteusHome') => {
        const { pieces, links, styles } = copy;
        const css = [...styles].map(([style, name]) => `${inside} .${name}{${style}}`).join('');
        const above = links.map(([r, go, id]) => `<a style="left:${n(r.left)}px;top:${n(r.top)}px;width:${n(r.width)}px;height:${n(r.height)}px" data-go="${safe(go)}"${id ? ` data-card="${id}"` : ''}></a>`);
        return `<style>${css}</style>${pieces.join('')}${above.join('')}`;
    };

    // Any other part of a page, for proteusQuick.js
    window.proteusFlat = (root, letter, inside) => {
        const copy = { letter, pieces: [], links: [], styles: new Map(), cards: 0 };
        for (const _ of read(root, copy));
        copy.links = [];
        return finish(copy, inside);
    };

    const page = () => nameOf() === 'home' ? [...document.querySelectorAll('.homePage')].find(p => !p.classList.contains('hide') && p.isConnected)
        : [...document.querySelectorAll('.page:not(.hide, .homePage, .itemDetailPage)')].filter(p => !p.parentElement?.closest('.hide')).pop();
    const bars = () => [...document.querySelectorAll('.MuiAppBar-root, .skinHeader')].filter(b => !b.closest('#kefin-home-category-rail') && b.getClientRects().length && getComputedStyle(b).opacity !== '0');
    const LINE = '.MuiAppBar-root>.MuiToolbar-root+.MuiToolbar-root';
    const settled = () => {
        const home = page();
        return home && nameOf() && !document.hidden && !layer && document.documentElement.classList.contains('layout-desktop')
            && !document.querySelector('.dialogContainer, .MuiModal-root:not(.MuiModal-hidden), #jellyfin-enhanced-panel, .proteusWelcome')
            && !(isHome() && document.querySelector('#kefin-home-category-rail[data-category]:not([data-category="none"])')) ? home : null;
    };

    // The pictures for the next start come with the copy, as small as they are shown. Out of the cache of the
    // browser, each one has to wait until the scripts of the web app let go of the page, which takes seconds on a
    // slow computer. Like this, the first thing that is drawn is complete.
    const pack = async (element, address) => {
        const [width, height] = [element.style.width, element.style.height].map(parseFloat), k = Math.min(devicePixelRatio, 1.5);
        const image = new Image();
        image.src = address;
        await image.decode();
        const size = Math.min(1, Math.max(width * k / image.naturalWidth, height * k / image.naturalHeight));
        return write(image, image.naturalWidth * size, image.naturalHeight * size, 0.8);
    };
    const write = async (picture, width, height, quality) => {
        const canvas = new OffscreenCanvas(Math.max(1, Math.round(width)), Math.max(1, Math.round(height))), pen = canvas.getContext('2d');
        pen.imageSmoothingQuality = 'high';
        pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
        const blob = await canvas.convertToBlob({ type: 'image/webp', quality });
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    };
    // (the grain on the buttons has an address that ends with this page)
    const lasting = text => text.replace(/url[(](?:&#34;|")blob:[^)]*[)]/g, 'none');
    const quiet = () => new Promise(resolve => requestIdleCallback(resolve, { timeout: 4000 }));
    let keeps = 0;
    const keep = async result => {
        const mine = ++keeps, images = {};
        let size = result.html.length + result.bar.length;
        const draft = build({ ...result, layer: null }, true);      // (only to go through it, it is never shown)
        for (const element of draft.querySelectorAll('canvas[data-lens], [data-picture]')) {
            const address = element.dataset.lens ?? element.dataset.picture;
            if (images[address] || /^data:/.test(address)) continue;
            await quiet();
            if (mine !== keeps || layer) return;
            const stage = element.localName === 'canvas' && document.querySelector('.proteusStage canvas:not(.leaves)');
            if (element.localName === 'canvas' && stage?.dataset.lens !== address) continue;
            const picture = await (stage ? write(stage, Math.min(1280, stage.width), stage.height * Math.min(1280, stage.width) / stage.width, 0.86) : pack(element, address)).catch(() => '');
            if (!picture || size + picture.length > 1400000) continue;
            size += picture.length;
            images[address] = picture;
        }
        await quiet();
        try { localStorage.setItem(KEY, JSON.stringify({ ...result, html: lasting(result.html), bar: lasting(result.bar), images })); } catch { /* full */ }
    };

    // What was copied for coming back, by the name of the page: its upper end, and the place where it was left
    const copies = new Map();
    const MOST = 7;
    const copyOf = (name, back) => {
        if (name !== 'home') readLists();
        const { top, last } = copies.get(name) ?? {}, at = back ? window.proteusSpot() : 0;
        const copy = at < 4 && top ? top : last && Math.abs(last.at - at) < 4 ? last : name === 'home' ? last ?? top : null;
        return copy && copy.shape === shape() && copy.person === person() ? copy : null;
    };
    // The libraries too are there again after a start. Their pictures come out of the cache of the browser.
    const LISTS = 'proteusShelves';
    const keepLists = () => requestIdleCallback(() => {
        readLists();
        const all = [...copies].filter(([name, { top }]) => name !== 'home' && top).slice(-4)
            .map(([name, { top: { layer, ...copy } }]) => [name, { time: Date.now(), ...copy, html: lasting(copy.html) }]);
        try { localStorage.setItem(LISTS, JSON.stringify(all)); } catch { /* full */ }
    });
    let isRead = false;
    const readLists = () => {
        if (isRead) return;
        isRead = true;
        let all = [];
        try { all = JSON.parse(localStorage.getItem(LISTS)) ?? []; } catch { /* not readable */ }
        for (const [name, copy] of all) {
            if (copies.has(name) || copy.shape !== shape() || copy.person !== person() || Date.now() - copy.time > OLDEST) continue;
            copies.set(name, { top: copy });
            requestIdleCallback(() => { if (copy.shape === shape()) copy.layer ??= build(copy); }, { timeout: 9000 });
        }
    };
    document.addEventListener('viewshow', () => setTimeout(() => requestIdleCallback(readLists, { timeout: 5000 }), 2500), { once: true });

    let work = 0, wait = 0;
    const stop = () => {
        cancelIdleCallback(work);
        clearTimeout(wait);
    };
    // Whether the picture of a card is there
    const hasPicture = (card, name) => {
        const box = card.querySelector('.cardImageContainer'), image = box?.querySelector('img');
        if (!box) return false;
        // In a library the picture is only put in when it is its turn, and then comes in from nothing.
        if (image) return image.complete && image.naturalWidth > 0 && image.style.opacity !== '0';
        // (the logos of film companies are masks, not pictures)
        return /url\(/.test(box.style.backgroundImage + box.style.maskImage) || (name === 'home' ? !box.matches('.lazy, [data-src]') : !!box.querySelector('.cardDefaultText, .cardImageIcon'));
    };
    const isSeen = r => r.width && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    // What stands where, or nothing while a picture is still missing
    const look = (home, name) => {
        if (name === 'home' && window.proteusStage?.isReady() === false) return '';
        const places = [document.querySelectorAll('.MuiAppBar-root :is(a, button, input)').length];
        for (const element of home.querySelectorAll('.card, .sectionTitle, h1, h2')) {
            const r = element.getBoundingClientRect();
            if (!isSeen(r)) continue;
            const isCard = element.classList.contains('card');
            if (isCard && !hasPicture(element, name)) return '';
            places.push(isCard ? element.dataset.id : element.textContent.trim(), Math.round(r.left), Math.round(r.top));
        }
        return places.join();
    };
    // A copy is only made of a page that is complete and has come to rest
    const PAUSE = 250, MOST_LOOKS = 60, STARTING = 20000;
    const copyLater = (time = 1200, looks = 0, seen = '') => {
        stop();
        wait = setTimeout(() => window.proteusCalm('copying', () => {
            const home = settled();
            if (!home) return;
            // (looking at every poster takes 11 ms, and nothing has come to rest while the page moves)
            if (performance.now() - scrolling < PAUSE) return copyLater(900, looks);
            const now = look(home, nameOf());
            if (!now || now !== seen) {
                if (looks < MOST_LOOKS) copyLater(PAUSE, looks + 1, now);
                return;
            }
            const at = window.scrollY, form = shape(), name = nameOf();
            const make = letter => ({ letter, pieces: [], links: [], styles: new Map(), cards: 0 });
            const content = make('h'), bar = make('b');
            // (a library that has not changed since keeps its copy)
            const signs = name !== 'home' && [form, document.querySelector(LINE)?.textContent, ...[...home.getElementsByClassName('card')].slice(0, 300).map(card =>
                card.dataset.id + (card.querySelector('.indicators, .cardIndicators')?.textContent ?? '') + card.querySelectorAll('.playedIndicator').length + (card.querySelector('.itemProgressBarForeground')?.style.width ?? ''))].join();
            const old = signs && copies.get(name), same = old && (at < 4 ? old.top : old.last);
            if (same && same.signs === signs && same.at === at) return;
            const line = name !== 'home' && document.documentElement.dataset.proteus === 'lens' && document.querySelector(LINE);
            const steps = (function* () {
                // The picture behind everything, and the dark layer on it
                for (const e of ['.backdropContainer', '.backgroundContainer', '.proteusStage'].flatMap(name => [...document.querySelectorAll(name)])) yield* read(e, content);
                yield* read(home, content);
                const rail = document.querySelector('#kefin-home-category-rail');
                if (rail && name === 'home' && !home.contains(rail)) yield* read(rail, content);
                if (at < 4 && name === 'home') for (const b of bars()) yield* read(b, bar);
                // The line with the name of the library. (in glass it lies above the copy, and the real one stays)
                if (line) yield* read(line, content);
            })();
            const go = idle => {
                if (settled() !== home || window.scrollY !== at || shape() !== form || nameOf() !== name) return;
                // (each time it starts, the browser may have to work out the page again, so not in tiny pieces)
                const until = performance.now() + Math.max(idle.timeRemaining() - 3, 24);
                do {
                    if (!steps.next().done) continue;
                    if (content.cards < 3) return;
                    // (something has come in meanwhile)
                    if (look(home, name) !== now) return copyLater(PAUSE, looks + 1);
                    const result = { name, signs, hasLine: !!line, shape: form, person: person(), at, cards: content.cards, back: getComputedStyle(document.body).getPropertyValue('--proteus-back') || getComputedStyle(document.documentElement).backgroundColor, html: finish(content) };
                    const last = { ...result, layer: null };
                    const { top } = copies.get(name) ?? {};
                    copies.delete(name);
                    copies.set(name, { last, top: at < 4 ? last : top });
                    if (copies.size > MOST) copies.delete([...copies.keys()].find(key => key !== 'home'));
                    // (it is also put together now, so it only has to be shown later)
                    requestIdleCallback(() => { if (shape() === form) last.layer ??= build(last); }, { timeout: 1000 });
                    if (at >= 4) return;
                    if (name !== 'home') return keepLists();
                    keep({ ...result, time: Date.now(), bar: finish(bar) });
                    // (right after the start, the add-ons of the server still bring buttons)
                    if (performance.now() < STARTING) copyLater(9000);
                    return;
                } while (performance.now() < until);
                work = requestIdleCallback(go, { timeout: 120 });
            };
            work = requestIdleCallback(go, { timeout: 600 });
        }), time);
    };

    // ---- Showing it ----

    let layer = null;       // on the screen
    let layerShape = '', layerName = '', isNext = () => true;
    let kept = null;        // for the start
    let since = 0;
    let check = 0;
    const sheet = '.proteusHome{position:fixed;inset:0;z-index:1000;overflow:hidden;contain:strict;cursor:default;user-select:none;font-family:Geist,"Noto Sans",sans-serif}'
        + '.proteusHome>*,.proteusHome .bar>*{position:absolute;display:block;box-sizing:border-box;margin:0;font-style:normal}'
        + '.proteusHome .bar{inset:0;pointer-events:none}.proteusHome style{display:none!important}.proteusHome a{cursor:pointer;pointer-events:auto}.proteusHome svg{display:block;width:100%;height:100%}'
        + 'body>:is(.docspinner,.mdlSpinner),.mdl-spinner{visibility:hidden!important}'
        // What the page before has in front of everything
        + 'html[data-proteus-copy] .alphaPicker-fixed-right{visibility:hidden!important}'
        + `html:is([data-proteus-copy=home],[data-proteus-copy=line]) ${LINE}{visibility:hidden}`
        + `html[data-proteus-copy=list] ${LINE}>:not(:last-child){opacity:0}`     // the name of the library before
        + '.proteusHome.leaves{opacity:0;pointer-events:none;transition:opacity .13s linear}';
    const build = (copy, isPlain) => {
        const element = document.createElement('div');
        element.className = 'proteusHome';
        element.setAttribute('aria-hidden', 'true');
        element.style.background = copy.back;
        element.innerHTML = `<style>${sheet}</style>${copy.html}${copy.bar ? `<div class="bar">${copy.bar}</div>` : ''}`;
        // Set here, so that the addresses do not have to survive being written into a style
        element.pictures = [];
        if (isPlain) return element;
        for (const e of element.querySelectorAll('[data-picture]')) {
            const address = copy.images?.[e.dataset.picture] ?? e.dataset.picture;
            if (e.localName === 'img') {
                e.decoding = 'sync';
                e.src = address;
            }
            else e.style.backgroundImage = `url("${address}")`;
            element.pictures.push(address);
        }
        element.stage = Promise.all([...element.querySelectorAll('canvas[data-lens]')].map(e => {
            const picture = copy.images?.[e.dataset.lens];
            if (!picture) return window.proteusStage?.paint(e, e.dataset.lens);
            e.style.background = `url("${picture}") 0 0/100% 100%`;
        })).catch(() => null);
        return element;
    };
    // For the styles: what is on the screen, at the root of the page. (":has()" would say it too, but then the
    // browser works out every element again after each change of the page, which takes ten times as long.)
    const mark = copy => {
        const { dataset } = document.documentElement;
        if (!copy) {
            delete dataset.proteusCopy;
            delete dataset.proteusCopyBar;
            return;
        }
        dataset.proteusCopy = (copy.name ?? 'home') === 'home' ? 'home' : copy.hasLine ? 'line' : 'list';
        if (copy.bar) dataset.proteusCopyBar = '';
    };
    const drop = (soft = true) => {
        clearInterval(check);
        const old = layer;
        layer = null;
        if (!old) return;
        old.style.opacity = '';
        mark();
        window.proteusBars?.();
        if (soft) kept = null;
        if (soft) {
            old.classList.add('leaves');
            setTimeout(() => old.remove(), 150);
        } else old.remove();
        copyLater(isHome() ? 2500 : 500);
    };
    // Whether the real page shows as many posters as the copy, with their pictures
    const isReady = ({ cards, name = 'home' }) => {
        const home = page();
        if (!home || home.getElementsByClassName('card').length < cards || name === 'home' && window.proteusStage?.isReady() === false) return false;
        let full = 0;
        for (const card of home.getElementsByClassName('card')) {
            // (the first ones in the page are not always the upper ones)
            if (!isSeen(card.getBoundingClientRect())) continue;
            if (!hasPicture(card, name)) return false;
            full++;
        }
        return full >= Math.min(cards, 6) * 0.7;
    };
    const show = (copy, back) => {
        if (layer) drop(false);
        stop();
        layer = copy.layer ?? build(copy);
        layerShape = copy.shape;
        layerName = copy.name ?? 'home';
        copy.layer = layer;
        layer.classList.remove('leaves');
        since = performance.now();
        document.documentElement.append(layer);
        mark(copy);
        let placed = !back || copy.at < 4;
        let full = 0;           // since when the page has all its posters, maybe still without pictures
        const isList = (copy.name ?? 'home') !== 'home', before = isList ? page() : null, old = before?.querySelector('.card')?.dataset.id;
        // (from one library to the next, the one before still stands there for a moment)
        // (unless it is the same one: somebody was quicker than the page in between)
        const card = isList && layer.querySelector('a[data-card]')?.dataset.card, isSame = !!card && !!before?.querySelector(`.card[data-id="${card}"]`);
        isNext = () => !isList || nameOf() === copy.name && (isSame || page() !== before || page()?.querySelector('.card')?.dataset.id !== old);
        clearInterval(check);
        const mine = layer;
        const look = () => {
            if (layer !== mine || mine.style.opacity) return;
            const late = performance.now() - since > (isList ? LONGEST / 2 : LONGEST);
            if (!placed && page()?.scrollHeight > copy.at + innerHeight * 0.6) {
                window.scrollTo(0, copy.at);
                placed = true;
                return;
            }
            if (placed && !full && isNext() && page()?.getElementsByClassName('card').length >= (isList ? 1 : copy.cards)) full = performance.now();
            if (!late && !(placed && isNext() && isReady(copy)) && !(full && performance.now() - full > 3000)) return;
            // What comes in above can move the page a little
            if (back && copy.at >= 4 && Math.abs(window.scrollY - copy.at) < 300) window.scrollTo(0, copy.at);
            // The browser doesn't draw what lies behind something solid. Like this it does, and the posters are
            // not only loaded but also unpacked when the copy goes.
            clearInterval(check);
            layer.style.opacity = 0.999;
            check = setTimeout(() => drop(), 260);
        };
        // (right after a picture, because asking while the page is being built makes it take a second longer)
        check = setInterval(() => window.proteusCalm('copy', look), 70);
        if (isList && copy.at >= 4) window.proteusBars?.(true);
        return layer;
    };

    // Whatever is clicked on the copy
    document.addEventListener('click', e => {
        const link = e.target.closest?.('.proteusHome a[data-go]');
        if (!link) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const go = link.dataset.go, hash = go.slice(go.indexOf('#')), name = nameOf(hash);
        const copy = name && name !== 'home' && name !== nameOf() && copyOf(name, false);
        if (copy) lead(copy, () => { location.hash = hash; });
        else location.hash = hash;
    }, true);
    // The page has moved on without it
    for (const name of ['wheel', 'keydown']) window.addEventListener(name, () => {
        if (layer && performance.now() - since > 250 && isNext() && page()?.getElementsByClassName('card').length > 6) drop();
    }, { passive: true, capture: true });

    // ---- Coming back ----

    let before = location.hash;
    // The place in the history. history.state has it only for some of the ways through the web app.
    const place = () => window.navigation?.currentEntry?.index ?? 0;
    let step = place();
    // The web app starts to build the page as soon as it hears of the way back, and nothing is drawn
    // until it is done. So it hears of it once the copy is on the screen.
    let held = [], waits = 0;
    const deliver = () => {
        clearTimeout(waits);
        const events = held;
        held = [];
        for (const e of events) window.dispatchEvent(new e.constructor(e.type, { state: history.state, oldURL: e.oldURL, newURL: e.newURL }));
    };
    const onWay = e => {
        if (!e.isTrusted) return;
        const now = location.hash, was = before;
        if (held.length) {
            if (now === was) {
                held.push(e);
                e.stopImmediatePropagation();
                return;
            }
            // Somebody is faster than that
            held = [];
        }
        const back = place() < step;
        if (now === was) return;
        before = now;
        step = place();
        const name = nameOf(now);
        if (!name || name !== layerName) {
            stop();
            drop(false);
        }
        if (!name || nameOf(was) === name || document.querySelector('.videoPlayerContainer')) return;
        const copy = copyOf(name, back);
        if (!copy || layer) return;
        show(copy, back);
        held.push(e);
        e.stopImmediatePropagation();
        waits = setTimeout(deliver, 120);
        requestAnimationFrame(() => setTimeout(deliver));
    };
    for (const name of ['popstate', 'hashchange']) window.addEventListener(name, onWay, true);
    document.addEventListener('viewshow', e => {
        before = location.hash;
        step = place();
        if (nameOf()) copyLater(isHome() ? 2500 : 500);
        if (layer && nameOf() !== layerName) drop(false);
        else if (layer && /login|selectserver|addserver/i.test(e.target.id)) drop(false);
    });
    let scrolling = 0;
    window.addEventListener('scroll', () => {
        if (!nameOf() || layer) return;
        const now = performance.now();
        if (now - scrolling > 200) copyLater(900);
        scrolling = now;
    }, { passive: true });
    window.addEventListener('resize', () => {
        // The window tells its size more than once during the start
        if (layer && layerShape === shape()) return;
        copies.clear();
        isRead = false;
        drop(false);
        copyLater(2500);
        if (kept) begin();
    });

    // A link to a library takes the web app there in the same moment, and the page stands still until it is built.
    // So the link only gets the click once the copy is on the screen.
    let passes = false, leads = 0;
    const lead = (copy, go) => {
        show(copy, false);
        let isSent = false;
        const send = () => {
            if (isSent) return;
            isSent = true;
            go();
            clearTimeout(leads);
            leads = setTimeout(() => { if (layer && nameOf() !== layerName) drop(false); }, 1200);
        };
        requestAnimationFrame(() => setTimeout(send));
        setTimeout(send, 150);
    };
    document.addEventListener('click', e => {
        if (passes || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        const link = e.target.closest?.('a[href*="topParentId="]');
        if (!link || link.target === '_blank' || link.closest('.proteusHome') || e.target.closest('button')) return;
        const name = nameOf(link.getAttribute('href').replace(/^[^#]*/, ''));
        const copy = name && name !== 'home' && name !== nameOf() && !layer && copyOf(name, false);
        if (!copy) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        lead(copy, () => {
            passes = true;
            try { link.click(); } finally { passes = false; }
        });
    }, true);

    // ---- After a start ----

    const first = () => {
        if (kept.shape !== shape() || layer) return false;
        const shown = show(kept, false);
        // The start picture goes once the posters are there. Those of a copy from an older version come out of
        // the cache of the browser. The picture behind the page may come later.
        const there = kept.images && Object.keys(kept.images).length > 2 ? Promise.resolve() : Promise.all([shown.stage, ...shown.pictures.filter(address => !/^data:|[/]Backdrop/.test(address)).map(address => new Promise(resolve => {
            const image = new Image();
            image.onload = image.onerror = resolve;
            image.src = address;
        }))]);
        Promise.race([there, new Promise(resolve => setTimeout(resolve, 300))]).then(() => requestAnimationFrame(() => {
            if (layer !== shown) return;
            performance.mark('proteusHome');            // for the benchmark
            document.dispatchEvent(new Event('proteushome'));
            // Drawing all of it takes the browser 0.2 s. If the logo went now, there would be nothing behind it. The first
            // half of the work happens right after this, in this thread, and the other half in the graphics chip. (The
            // browser can also tell when it is done, but that message waits behind the scripts of the web app.)
            const since = performance.now(), { port1, port2 } = new MessageChannel();
            port1.onmessage = () => {
                port1.close();
                console.warn(`proteus:shown ${Math.round(performance.now() - since)}`);      // read by webview.qml
            };
            port2.postMessage(0);
        }));
        return true;
    };
    // The window gets its size a moment after the page has started
    const begin = () => {
        try {
            kept = JSON.parse(localStorage.getItem(KEY));
        } catch { /* not readable */ }
        if (!kept || !isHome() || Date.now() - kept.time > OLDEST || kept.person !== person()) return;
        const until = performance.now() + 2500;
        const look = () => {
            if (layer || page() || !isHome() || performance.now() > until) return;
            if (!first()) setTimeout(look, 8);
        };
        look();
    };
    // As soon as there is anything to put it in: before the browser has read the page, and long before its scripts
    if (document.documentElement) begin();
    else new MutationObserver((_, watcher) => {
        if (!document.documentElement) return;
        watcher.disconnect();
        begin();
    }).observe(document, { childList: true });
})();
