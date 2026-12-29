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
(() => {
    const KEY = 'proteusHome';
    const OLDEST = 14 * 24 * 60 * 60 * 1000;
    const LONGEST = 9000;           // until the real page is shown in any case, in ms
    if (window.top !== window || !/^https?:$/.test(location.protocol) || window.jmpInfo.settings.main.fasterPages === false) return;

    const isHome = (hash = location.hash) => /^#?[/]?(home([?]tab=0)?)?$/.test(hash.replace(/^#[/]/, ''));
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
        const stack = [[root, opacity, 0, 0, '']];
        let dx = 0, dy = 0, through = '';     // through: the filter that is on everything in a part
        const { pieces, links, styles } = copy;
        const place = (x, y, w, h) => `left:${n(x)}px;top:${n(y)}px;width:${n(w)}px;height:${n(h)}px`;
        const name = style => {
            if (!styles.has(style)) styles.set(style, `${copy.letter}${styles.size}`);
            return styles.get(style);
        };
        const add = ([x, y, ...size], style, inside = '', tag = 'i', more = '') => pieces.push(`<${tag} class="${name(through ? `${style};filter:${through}` : style)}" style="${place(x + dx, y + dy, ...size)}"${more}>${inside}</${tag}>`);
        const paint = (c, box, dim) => {
            const fade = dim < 0.995 ? `;opacity:${n(dim)}` : '';
            const round = c.borderRadius !== '0px' ? `;border-radius:${c.borderRadius}` : '';
            if (c.maskComposite === 'exclude, add' || c.maskComposite === 'exclude') {
                // Only the edge of it can be seen: the rings of the theme "Proteus Lens"
                if (document.documentElement.dataset.proteus && c.backgroundImage !== 'none') add(box, `padding:${c.paddingTop};background:${c.backgroundImage};mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)${round}${fade}`);
                return;
            }
            if (c.maskImage && c.maskImage !== 'none') {
                if (seen(c.backgroundColor)) add(box, `background:${c.backgroundColor};mask:${c.maskImage} center/contain no-repeat${fade}`);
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
            const [e, before, x, y, filter] = stack.pop();
            [dx, dy, through] = [x, y, filter];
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
            if (c.filter !== 'none' && document.documentElement.dataset.proteus) through = c.filter;
            const [sx, sy, sf] = [dx, dy, through];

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
                if (e.localName === 'svg') {
                    if (c.maskImage !== 'none') paint(c, box, dim);
                    else if (e.outerHTML.length < 24000) add(box, `color:${c.color}${dim < 0.995 ? `;opacity:${n(dim)}` : ''}`, e.outerHTML.replace(/proteus(Gather|Arc|Here|Bar)/g, 'proteusHome$1').replace(/^(<svg[^>]*?) style="transform:[^"]*"/, '$1'));
                    continue;
                }
                if (e.localName === 'img') {
                    if (e.complete && e.naturalWidth) add(box, `object-fit:${c.objectFit};border-radius:${c.borderRadius}${dim < 0.995 ? `;opacity:${n(dim)}` : ''}`, '', 'img', ` alt="" data-picture="${safe(e.currentSrc)}"`);
                    continue;
                }
                paint(c, box, dim);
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
                    const at = p.position === 'absolute' ? [r.left + (parseFloat(p.left) || 0), r.top + (parseFloat(p.top) || 0)] : [r.left + (r.width - w) / 2, r.top + (r.height - h) / 2];
                    const spot = [...at, w, h], strength = dim * p.opacity;
                    if (which === '::before' && !(p.zIndex > 0)) paint(p, spot, strength);
                    else stack.push([() => paint(p, spot, strength), 1, dx, dy, through]);    // lies above the children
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
            for (let i = e.children.length - 1; i >= 0; i--) stack.push([e.children[i], dim, sx, sy, sf]);
        }
    }
    const finish = copy => {
        const { pieces, links, styles } = copy;
        const css = [...styles].map(([style, name]) => `.proteusHome .${name}{${style}}`).join('');
        const above = links.map(([r, go, id]) => `<a style="left:${n(r.left)}px;top:${n(r.top)}px;width:${n(r.width)}px;height:${n(r.height)}px" data-go="${safe(go)}"${id ? ` data-card="${id}"` : ''}></a>`);
        return `<style>${css}</style>${pieces.join('')}${above.join('')}`;
    };

    const page = () => [...document.querySelectorAll('.homePage')].find(p => !p.classList.contains('hide') && p.isConnected);
    const bars = () => [...document.querySelectorAll('.MuiAppBar-root, .skinHeader')].filter(b => !b.closest('#kefin-home-category-rail') && b.getClientRects().length && getComputedStyle(b).opacity !== '0');
    const settled = () => {
        const home = page();
        return home && isHome() && !document.hidden && !layer && document.documentElement.classList.contains('layout-desktop')
            && !document.querySelector('.dialogContainer, .MuiModal-root:not(.MuiModal-hidden), #jellyfin-enhanced-panel, .proteusWelcome')
            && !document.querySelector('#kefin-home-category-rail[data-category]:not([data-category="none"])') ? home : null;
    };

    // What was copied for coming back: the upper end of the page, and the place where it was left
    let top = null, last = null;
    let work = 0, wait = 0;
    const stop = () => {
        cancelIdleCallback(work);
        clearTimeout(wait);
    };
    const copyLater = (time = 1200) => {
        stop();
        wait = setTimeout(() => {
            const home = settled();
            if (!home) return;
            const at = window.scrollY, form = shape();
            const make = letter => ({ letter, pieces: [], links: [], styles: new Map(), cards: 0 });
            const content = make('h'), bar = make('b');
            const steps = (function* () {
                // The picture behind everything, and the dark layer on it
                for (const e of ['.backdropContainer', '.backgroundContainer', '.proteusStage'].flatMap(name => [...document.querySelectorAll(name)])) yield* read(e, content);
                yield* read(home, content);
                const rail = document.querySelector('#kefin-home-category-rail');
                if (rail && !home.contains(rail)) yield* read(rail, content);
                if (at < 4) for (const b of bars()) yield* read(b, bar);
            })();
            const go = idle => {
                if (settled() !== home || window.scrollY !== at || shape() !== form) return;
                do {
                    if (!steps.next().done) continue;
                    if (content.cards < 3) return;
                    const result = { shape: form, person: person(), at, cards: content.cards, back: getComputedStyle(document.body).getPropertyValue('--proteus-back') || getComputedStyle(document.documentElement).backgroundColor, html: finish(content) };
                    last = { ...result, layer: null };
                    if (at >= 4) return;
                    top = last;
                    const kept = JSON.stringify({ ...result, time: Date.now(), bar: finish(bar) });
                    if (kept.length < 900000) requestIdleCallback(() => { try { localStorage.setItem(KEY, kept); } catch { /* full */ } });
                    return;
                } while (idle.timeRemaining() > 3);
                work = requestIdleCallback(go);
            };
            work = requestIdleCallback(go);
        }, time);
    };

    // ---- Showing it ----

    let layer = null;       // on the screen
    let layerShape = '';
    let kept = null;        // for the start
    let since = 0;
    let check = 0;
    const sheet = '.proteusHome{position:fixed;inset:0;z-index:1000;overflow:hidden;contain:strict;cursor:default;user-select:none;font-family:Geist,"Noto Sans",sans-serif}'
        + '.proteusHome>*,.proteusHome .bar>*{position:absolute;display:block;box-sizing:border-box;margin:0;font-style:normal}'
        + '.proteusHome .bar{inset:0;pointer-events:none}.proteusHome style{display:none!important}.proteusHome a{cursor:pointer;pointer-events:auto}.proteusHome svg{display:block;width:100%;height:100%}'
        + 'body>:is(.docspinner,.mdlSpinner),.mdl-spinner{visibility:hidden!important}'
        + '.proteusHome.leaves{opacity:0;pointer-events:none;transition:opacity .13s linear}';
    const build = copy => {
        const element = document.createElement('div');
        element.className = 'proteusHome';
        element.setAttribute('aria-hidden', 'true');
        element.style.background = copy.back;
        element.innerHTML = `<style>${sheet}</style>${copy.html}${copy.bar ? `<div class="bar">${copy.bar}</div>` : ''}`;
        // Set here, so that the addresses do not have to survive being written into a style
        element.pictures = [];
        for (const e of element.querySelectorAll('[data-picture]')) {
            const address = e.dataset.picture;
            if (e.localName === 'img') {
                e.decoding = 'sync';
                e.src = address;
            }
            else e.style.backgroundImage = `url("${address}")`;
            element.pictures.push(address);
        }
        element.stage = Promise.all([...element.querySelectorAll('canvas[data-lens]')].map(e => window.proteusStage?.paint(e, e.dataset.lens))).catch(() => null);
        return element;
    };
    const drop = (soft = true) => {
        clearInterval(check);
        const old = layer;
        layer = null;
        if (!old) return;
        if (soft) kept = null;
        if (soft) {
            old.classList.add('leaves');
            setTimeout(() => old.remove(), 150);
        } else old.remove();
        copyLater(2500);
    };
    // Whether the real page shows as many posters as the copy, with their pictures
    const isReady = cards => {
        const home = page();
        if (!home || home.getElementsByClassName('card').length < cards || window.proteusStage?.isReady() === false) return false;
        let full = 0;
        for (const card of home.getElementsByClassName('card')) {
            const r = card.getBoundingClientRect();
            if (r.top >= innerHeight) break;
            if (r.bottom <= 0 || r.left >= innerWidth || r.right <= 0) continue;
            const box = card.querySelector('.cardImageContainer');
            const image = box?.querySelector('img');
            // (the logos of film companies are masks, not pictures)
            const has = image ? image.complete && image.naturalWidth : box && (/url\(/.test(box.style.backgroundImage + box.style.maskImage) || !box.matches('.lazy, [data-src]'));
            if (!has) return false;
            full++;
        }
        return full >= Math.min(cards, 6) * 0.7;
    };
    const show = (copy, back) => {
        if (layer) drop(false);
        stop();
        layer = copy.layer ?? build(copy);
        layerShape = copy.shape;
        copy.layer = layer;
        layer.classList.remove('leaves');
        since = performance.now();
        document.documentElement.append(layer);
        let placed = !back || copy.at < 4;
        let full = 0;           // since when the page has all its posters, maybe still without pictures
        clearInterval(check);
        check = setInterval(() => {
            const late = performance.now() - since > LONGEST;
            if (!placed && page()?.scrollHeight > copy.at + innerHeight * 0.6) {
                window.scrollTo(0, copy.at);
                placed = true;
                return;
            }
            if (placed && !full && page()?.getElementsByClassName('card').length >= copy.cards) full = performance.now();
            if (!late && !(placed && isReady(copy.cards)) && !(full && performance.now() - full > 3000)) return;
            // What comes in above can move the page a little
            if (back && copy.at >= 4 && Math.abs(window.scrollY - copy.at) < 300) window.scrollTo(0, copy.at);
            drop();
        }, 70);
        return layer;
    };

    // Whatever is clicked on the copy
    document.addEventListener('click', e => {
        const link = e.target.closest?.('.proteusHome a[data-go]');
        if (!link) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const go = link.dataset.go;
        location.hash = go.slice(go.indexOf('#'));
    }, true);
    // The page has moved on without it
    window.addEventListener('wheel', () => {
        if (layer && performance.now() - since > 250 && page()?.getElementsByClassName('card').length > 6) drop();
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
        if (!isHome(now)) {
            stop();
            drop(false);
            return;
        }
        if (isHome(was) || document.querySelector('.videoPlayerContainer')) return;
        const copy = back && last ? last : top;
        if (!copy || copy.shape !== shape() || copy.person !== person()) return;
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
        if (e.target.classList?.contains('homePage')) copyLater(2500);
        else if (layer && !isHome()) drop(false);
        else if (layer && /login|selectserver|addserver/i.test(e.target.id)) drop(false);
    });
    let scrolling = 0;
    window.addEventListener('scroll', () => {
        if (!isHome() || layer) return;
        const now = performance.now();
        if (now - scrolling > 200) copyLater(900);
        scrolling = now;
    }, { passive: true });
    window.addEventListener('resize', () => {
        // The window tells its size more than once during the start
        if (layer && layerShape === shape()) return;
        top = last = null;
        drop(false);
        copyLater(2500);
        if (kept) begin();
    });

    // ---- After a start ----

    const first = () => {
        if (kept.shape !== shape() || layer) return false;
        const shown = show(kept, false);
        // The start picture goes once the posters are there. They come out of the cache. The picture
        // behind the page may come later.
        const there = Promise.all([shown.stage, ...shown.pictures.filter(address => !/[/]Backdrop/.test(address)).map(address => new Promise(resolve => {
            const image = new Image();
            image.onload = image.onerror = resolve;
            image.src = address;
        }))]);
        Promise.race([there, new Promise(resolve => setTimeout(resolve, 300))]).then(() => requestAnimationFrame(() => {
            if (layer !== shown) return;
            performance.mark('proteusHome');            // for the benchmark
            document.dispatchEvent(new Event('proteushome'));
            console.warn('proteus:shown');      // read by webview.qml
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
    if (document.documentElement) begin();
    else document.addEventListener('readystatechange', begin, { once: true });
})();
