// Lets pages with many themes and add-ons react quickly. Nothing looks different.
//
// Rules like "html:has(#reactRoot main) .detailSection" hang on the root of the page. The
// browser can not tell which change matters to them, so each change, however small, makes it
// check every element again: 85 ms on a home page with 20,000 elements. Here such a rule asks
// for a mark on that element instead, and a watcher keeps the mark up to date before each
// picture. The rule keeps its place and its weight, so it still wins and loses as before.
//
// The same goes for rules that end in "> :nth-child(5)" or "> * + *" and fit any element there.
// Because of them, adding one poster or one row makes the browser check everything around it again.
(() => {
    if (window.jmpInfo.settings.main.fasterPages === false || !/^https?:$/.test(location.protocol)) return;

    // ---- Patient watchers ----

    // Add-ons watch the whole page, and many of them search all of it again after each change.
    // While a page is built, that happens thousands of times. The first change still reaches
    // them right away, so a menu gets its extra entries as it opens. After that they get the
    // changes in bundles, until the page has been quiet for a moment.
    const Watcher = window.MutationObserver;
    const AT_ONCE = 1, BUNDLE = 200, QUIET = 300;
    // This one goes through the page with 70 questions each time, all about fields of the settings.
    // Without a new field, there is nothing to find. The sleep timer only looks for the controls of a film.
    const ONLY = [[/\/JellyTweaks\//, 'input, select, textarea, .viewOrderList, .folderGroupList, .subtitleAppearanceSection'],
        [/\/Jellysleep_/, '.nowPlayingBar, .nowPlayingBarRight, .videoOsdBottom, .btnUserRating, .btnJellysleep']];
    // (what the JavaScript Injector brings has a name, but no address)
    const isAddOn = line => /https?:|JavaScriptInjector\//.test(line) && !/\/web\/[^\s:?]+\.js/.test(line);
    const shallow = new WeakMap();      // list -> the add-ons that only wait for new elements in it
    // For what is completed later than the add-ons expect, see proteusCards.js
    window.proteusAdded = element => {
        const parent = element.parentNode;
        for (const watcher of [...shallow.get(parent)?.keys() || []]) {
            try { watcher.tell(parent, element); } catch (error) { console.error(error); }
        }
    };
    window.MutationObserver = class MutationObserver extends Watcher {
        #callback = null;
        #watchesAll = false;
        #round = 0;
        #records = [];
        #timer = 0;
        #left = AT_ONCE;
        #seen = 0;
        #given = 0;
        #only = '';
        #page = '';

        constructor(callback) {
            const from = window.proteusCaller(MutationObserver);
            const addOn = typeof callback === 'function' && isAddOn(from);
            super(addOn ? records => this.#take(records) : callback);
            if (!addOn) return;
            this.#callback = callback;
            this.#only = ONLY.find(([script]) => script.test(from))?.[1];
        }
        observe(target, options) {
            super.observe(target, options);
            if (this.#callback && options?.childList && !options.subtree) {
                if (!shallow.has(target)) shallow.set(target, new Map());
                shallow.get(target).set(this, this.#round);
            }
            // (one page is nearly everything, too. An add-on looked for its place in the search after each poster, for half a second.)
            if (options?.subtree && (target === document || target === document.documentElement || target === document.body
                || target.matches?.('.page, .mainAnimatedPages, #reactRoot'))) this.#watchesAll = true;
        }
        // As if this element had just been added
        tell(parent, element) {
            if (shallow.get(parent)?.get(this) !== this.#round) return;
            this.#callback([{ type: 'childList', target: parent, addedNodes: [element], removedNodes: [], previousSibling: element.previousSibling, nextSibling: element.nextSibling, attributeName: null }], this);
        }
        disconnect() {
            super.disconnect();
            this.#round++;
            this.#watchesAll = false;
            this.takeRecords();
        }
        takeRecords() {
            const records = this.#records.concat(super.takeRecords());
            this.#records = [];
            clearTimeout(this.#timer);
            this.#timer = 0;
            return records;
        }
        #take(records) {
            if (!this.#watchesAll) return this.#callback(records, this);
            const only = this.#only;
            const matters = e => e.nodeType === 1 && (e.matches(only) || e.firstElementChild && e.querySelector(only));
            if (only && this.#page === location.hash && !records.some(r => [...r.addedNodes].some(matters) || [...r.removedNodes].some(matters))) return;
            this.#page = location.hash;
            const now = performance.now();
            if (now - this.#seen > QUIET) this.#left = AT_ONCE;
            this.#seen = now;
            this.#records = this.#records.length ? this.#records.concat(records) : records;
            if (this.#timer) return;
            if (this.#left > 0) {
                this.#left--;
                this.#give();
            } else this.#timer = setTimeout(() => this.#give(), Math.max(0, this.#given + BUNDLE - now));
        }
        #give() {
            this.#timer = 0;
            this.#given = performance.now();
            const records = this.#records;
            this.#records = [];
            if (records.length) this.#callback(records, this);
        }
    };

    // ---- The memory of the web app on the disk ----

    // After every answer of the server, it writes all of them to the disk again. The page stands
    // still while they are copied, up to 0.1 seconds. Now only the newest state is written, once
    // it is quiet.
    const SAVED = 'jellyfin-query-cache';
    const put = IDBObjectStore.prototype.put;
    let newest = null, saveTimer = 0;
    const save = () => {
        clearTimeout(saveTimer);
        saveTimer = 0;
        if (!newest) return;
        const { db, name, value } = newest;
        newest = null;
        try { put.call(db.transaction(name, 'readwrite').objectStore(name), value, SAVED); } catch { /* closed */ }
    };
    const saveLater = () => { saveTimer = setTimeout(() => requestIdleCallback(save, { timeout: 5000 }), 4000); };
    IDBObjectStore.prototype.put = function(value, key) {
        if (key !== SAVED || !this.transaction?.db) return put.apply(this, arguments);
        newest = { db: this.transaction.db, name: this.name, value };
        if (!saveTimer) saveLater();
        return null;            // the web app only waits for the transaction, which ends by itself
    };
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

    // ---- Reading selectors ----

    // The index after the bracket that opens at i
    const after = (text, i) => {
        let depth = 0, quote = '';
        for (; i < text.length; i++) {
            const c = text[i];
            if (c === '\\') i++;
            else if (quote) quote = c === quote ? '' : quote;
            else if (c === '"' || c === "'") quote = c;
            else if (c === '(' || c === '[') depth++;
            else if ((c === ')' || c === ']') && --depth === 0) return i + 1;
        }
        return -1;
    };

    // Cuts a selector at the characters in "at", outside of brackets. The cut parts keep their character.
    const cut = (text, at) => {
        const parts = [''];
        for (let i = 0; i < text.length; i++) {
            const c = text[i];
            if (c === '(' || c === '[') {
                const end = after(text, i);
                if (end < 0) return null;
                parts[parts.length - 1] += text.slice(i, end);
                i = end - 1;
            } else if (at.includes(c)) parts.push(c);
            else parts[parts.length - 1] += c;
        }
        return parts;
    };

    // Elements that exist once: the root, the body, and whatever has an id
    const anchorOf = compound => {
        const own = compound.replace(/\([^]*\)|\[[^]*\]/g, '');
        const id = /#([\w-]+)/.exec(own);
        if (id) return '#' + id[1];
        if (/(^|[\s>+~,])html(?![\w-])|:root|\.layout-(desktop|mobile|tv)(?![\w-])/.test(own)) return 'html';
        return /(^|[\s>+~,])body(?![\w-])/.test(own) ? 'body' : null;
    };
    const find = anchor => anchor === 'html' ? document.documentElement : anchor === 'body' ? document.body
        : document.getElementById(anchor.slice(1));

    // ---- Marks ----

    const marks = new Map();
    const places = new Map();
    const PLACE = 'data-proteus-place';
    const markFor = (anchor, inner) => {
        const key = anchor + ' ' + inner;
        if (!marks.has(key)) {
            const question = cut(inner, ',').map(s => `${anchor} ${s.replace(/^,/, '').trim()}`).join(',');
            document.createElement('i').matches(question);    // Throws if it can not be asked
            learn(question);
            marks.set(key, { anchor, question, name: 'data-proteus-has-' + marks.size, near: isNear(question), styles: /\[(style|hidden)/.test(question), hit: null, fresh: true });
            update();
        }
        return marks.get(key).name;
    };

    // What the rules ask for in classes and ids. While a page scrolls, add-ons change classes
    // with every picture, and most of these changes matter to none of the rules.
    const words = new Set(), tests = new Map();
    let asksForAll = false, asksForStyle = false;
    const learn = selector => {
        if (/\\[0-9a-f]/i.test(selector)) asksForAll = true;
        if (/\[(style|hidden)/.test(selector)) asksForStyle = true;
        for (const [, word] of selector.matchAll(/[.#]((?:[\w-]|\\.|[^\0-\x7f])+)/g)) words.add(word.replace(/\\/g, ''));
        for (const [test] of selector.matchAll(/\[(class|id)[^\]]*\]/g)) {
            const parts = /^\[(?:class|id)\s*(?:([~|^$*]?)=\s*(["']?)([^"'\]]*)\2\s*)?\]$/.exec(test);
            if (!parts) asksForAll = true;
            else if (parts[3] !== undefined) tests.set(test, {
                '': v => v === parts[3], '^': v => v.startsWith(parts[3]), '$': v => v.endsWith(parts[3]), '*': v => v.includes(parts[3]),
                '~': v => v.split(/\s+/).includes(parts[3]), '|': v => v === parts[3] || v.startsWith(parts[3] + '-')
            }[parts[1]]);
        }
    };
    const matters = (element, name, before) => {
        const now = element.getAttribute(name);
        if (now === before) return false;
        if (asksForAll || now === null || before === null) return true;
        const rest = new Set(now.split(/\s+/));
        for (const word of before.split(/\s+/)) if (!rest.delete(word) && words.has(word)) return true;
        for (const word of rest) if (words.has(word)) return true;
        for (const test of tests.values()) if (test(now) !== test(before)) return true;
        return false;
    };

    // Whether an element can only start to fit because of itself or something it is in
    const isNear = selector => !/[+~](?!=)|:(empty|first-|last-|only-|nth-)/.test(selector);

    // Elements that were added or changed since the last picture
    const added = new Set(), changed = new Set(), styled = new Set();
    let waiting = 0, tooMany = false, isNew = false;
    const search = (place, question) => place.matches(question) ? place : place.querySelector(question);
    const searchNew = ({ question, styles }) => {
        for (const list of styles ? [added, changed, styled] : [added, changed]) {
            for (const place of list) {
                const hit = place.isConnected && search(place, question);
                if (hit) return hit;
            }
        }
        return null;
    };
    const markPlace = element => { if (!element.hasAttribute(PLACE)) element.setAttribute(PLACE, ''); };
    // Everything inside of these has the mark already, and whatever is added there gets it at
    // once. So a change in a large part of the page does not mean going through all of it again.
    let full = new WeakSet();
    const isInFull = element => {
        for (let e = element; e; e = e.parentElement) if (full.has(e)) return true;
        return false;
    };
    const markInside = (parent, inside, again) => {
        if (!again && isInFull(parent)) return;
        for (const element of inside ? parent.querySelectorAll('*') : parent.children) markPlace(element);
        if (inside) full.add(parent);
    };
    const updatePlaces = many => {
        const newer = [], other = [];
        for (const element of added) {
            if (!element.isConnected) continue;
            if (!isInFull(element)) newer.push(element);
            else {
                markPlace(element);
                for (const e of element.querySelectorAll('*')) markPlace(e);
            }
        }
        for (const element of changed) if (element.isConnected && !isInFull(element)) other.push(element);
        for (const [parents, place] of places) {
            if (place.fresh || many || !place.near) {
                place.fresh = false;
                for (const parent of document.querySelectorAll(parents)) markInside(parent, place.inside);
                continue;
            }
            for (const element of newer) {
                const parent = place.inside ? element.parentElement?.closest(parents) : element.parentElement?.matches(parents);
                if (parent) markPlace(element);
                // What was not in the page for a while may have changed unseen
                if (parent && place.inside) markInside(element, true, true);
                else {
                    if (element.matches(parents)) markInside(element, place.inside, true);
                    for (const found of element.querySelectorAll(parents)) markInside(found, place.inside, true);
                }
            }
            for (const element of other) {
                if (element.matches(parents)) markInside(element, place.inside);
                for (const found of element.querySelectorAll(parents)) markInside(found, place.inside);
            }
        }
    };
    const update = () => {
        isNew = false;
        const many = tooMany || added.size + changed.size > 400;
        if (tooMany) full = new WeakSet();      // Some of what was added is not known
        tooMany = false;
        for (const mark of marks.values()) {
            const { anchor, question, name, near } = mark;
            // What fitted before mostly still does. If nothing did, only something new can.
            if (!mark.hit?.isConnected || !mark.hit.matches(question)) {
                mark.hit = mark.hit || mark.fresh || many || !near ? document.querySelector(question) : searchNew(mark);
                mark.fresh = false;
            }
            find(anchor)?.toggleAttribute(name, !!mark.hit);
        }
        if (places.size) updatePlaces(many);
        added.clear();
        changed.clear();
        styled.clear();
    };

    // The watcher notices elements, classes, ids and styles. Whatever else a rule asks for
    // (the pointer, the focus, other attributes) stays with the browser.
    const canWatch = inner => !/:has\(|&|::/.test(inner)
        && !/\[(?!(class|id|style|hidden)[\]~|^$*=])/.test(inner)
        && !/:(?!(not|is|where)\(|(first|last|only)-child|empty|nth-(last-)?child\()/.test(inner.replace(/\[[^\]]*\]/g, ''));

    // ":has(x)" becomes ":is(:where([mark]), x:not(*))". The first part answers the question,
    // the second one never applies and only gives the rule the weight it had.
    const replaceHas = (compound, anchor) => {
        let out = '', i = 0;
        while (i < compound.length) {
            if (compound.startsWith(':has(', i)) {
                const end = after(compound, i + 4);
                const inner = compound.slice(i + 5, end - 1);
                if (end < 0 || !canWatch(inner)) return null;
                const weight = cut(inner, ',').map(s => s.replace(/^[\s,>+~]+/, '').trim() + ':not(*)').join(',');
                out += `:is(:where([${markFor(anchor, inner)}]),${weight})`;
                i = end;
            } else if (/^:(not|is|where)\(/.test(compound.slice(i))) {
                const open = compound.indexOf('(', i), end = after(compound, open);
                if (end < 0) return null;
                const inner = compound.slice(open + 1, end - 1);
                // With another element in between, it is no longer about the anchor
                const parts = inner.includes(':has(') && cut(inner.trim(), ' >+~').length === 1 && replaceHas(inner, anchor);
                out += compound.slice(i, open + 1) + (parts || inner) + ')';
                i = end;
            } else if (compound[i] === '[') {
                const end = after(compound, i);
                out += compound.slice(i, end);
                i = end;
            } else out += compound[i++];
        }
        return out;
    };

    const rewrite = selector => {
        const parts = cut(selector, ' >+~,');
        return parts && parts.map(part => {
            if (!part.includes(':has(')) return part;
            const anchor = anchorOf(part);
            if (anchor) return replaceHas(part, anchor) ?? part;
            // ":where(#reactRoot:has(x))": the anchor is one level further in
            let out = '', i = 0;
            for (let found; (found = /:(not|is|where)\(/.exec(part.slice(i))); ) {
                const open = i + found.index + found[0].length, end = after(part, open - 1);
                if (end < 0) return part;
                out += part.slice(i, open) + (rewrite(part.slice(open, end - 1)) ?? part.slice(open, end - 1)) + ')';
                i = end;
            }
            return out + part.slice(i);
        }).join('');
    };

    // Without the brackets of the given pseudo classes, and what is in them
    const without = (text, names) => {
        for (let found; (found = names.exec(text)); ) {
            const end = after(text, found.index + found[0].length - 1);
            if (end < 0) return text;
            text = text.slice(0, found.index) + text.slice(end);
        }
        return text;
    };

    // "x > :last-child" becomes "x > :where([place]):last-child", and all children of x get
    // that mark. So the browser knows which elements it has to look at. "x > * + *" is the same.
    // A tag alone does not help: "div + div" fits most of the page.
    const isBare = compound => !/[.#[]/.test(without(compound, /:not\(/));
    const markPlaces = selector => cut(selector, ',')?.map(part => {
        if (part.includes('&') || !/:(nth|first|last|only)-|[+~]/.test(part)) return part;
        const steps = [];           // Each compound with the combinator before it
        let combinator = '';
        for (const piece of cut(part.replace(/^,/, '').trim(), ' >+~')) {
            const sign = /^[ >+~]/.test(piece) ? piece[0] : '';
            if (sign && (sign !== ' ' || !combinator)) combinator = sign;
            const compound = piece.slice(sign.length);
            if (!compound) continue;
            steps.push({ combinator, compound });
            combinator = '';
        }
        const last = steps.length - 1;
        const isSlow = /:(nth|first|last|only)-/.test(part)
            || steps.some((step, i) => /[+~]/.test(step.combinator) && isBare(steps[i - 1].compound));
        if (!isSlow || !isBare(steps[last].compound) || steps[last].compound.includes('|')) return part;
        let i = last;
        while (i > 0 && /[+~]/.test(steps[i].combinator)) i--;
        if (i === 0) return part;
        const write = list => list.map(s => (s.combinator.trim() ? ` ${s.combinator} ` : s.combinator) + s.compound).join('');
        // Marking a few more does no harm
        const parents = without(write(steps.slice(0, i)), /:(not|has)\(/).trim();
        if (!parents || /::|[>+~]$|[>+~]\s+[>+~]/.test(parents)) return part;
        document.createElement('i').querySelector(parents);
        learn(parents);
        const place = places.get(parents) || { inside: false, near: isNear(parents) };
        place.inside ||= steps[i].combinator === ' ';
        place.fresh = true;
        places.set(parents, place);
        // The browser would go by the tag if it saw one, so an unknown one stands in for its weight
        steps[last].compound = steps[last].compound.replace(/^(\*|[\w-]*)/, tag => /\w/.test(tag)
            ? `:is(:where(${tag}[${PLACE}]),proteus-none)` : `${tag}:where([${PLACE}])`);
        return (part.startsWith(',') ? ', ' : '') + write(steps);
    }).join('') ?? selector;

    // ---- Rules that are tried on every element ----

    const LIST = /:(is|where)\([^)]*,/;

    // The browser files a rule under the class, id, tag or attribute at its end, and only tries it on
    // elements that have it. It can not do that for "x :is(.a, .b)", and tries that on all of them. So this
    // becomes "x :is(.a), x :is(.b)", which means the same. A list counts as much as its heaviest entry,
    // so a lighter one gets the difference as conditions that are always true.
    const weigh = selector => {
        const sum = [0, 0, 0];
        let i = 0;
        while (i < selector.length) {
            const rest = selector.slice(i);
            let found;
            if (rest[0] === '\\') i += 2;
            else if (rest[0] === '[') {
                sum[1]++;
                i = after(selector, i);
            } else if ((found = /^::?([\w-]+)(\()?/.exec(rest))) {
                const end = found[2] ? after(selector, i + found[0].length - 1) : i + found[0].length;
                if (end < 0) return null;
                if (/^::/.test(rest) || /^(before|after|first-line|first-letter)$/.test(found[1])) sum[2]++;
                else if (/^(is|not|has)$/.test(found[1])) {
                    const all = cut(selector.slice(i + found[0].length, end - 1), ',').map(s => weigh(s.replace(/^,/, '')));
                    if (all.includes(null)) return null;
                    const most = all.reduce((a, b) => heavier(b, a) ? b : a);
                    most.forEach((n, k) => { sum[k] += n; });
                } else if (/^nth-(last-)?child$/.test(found[1]) && / of /.test(selector.slice(i, end))) return null;
                else if (found[1] !== 'where') sum[1]++;
                i = end;
            } else if ((found = /^([.#])(?:[\w-]|\\.|[^\0-\x7f])+/.exec(rest))) {
                sum[found[1] === '#' ? 0 : 1]++;
                i += found[0].length;
            } else if ((found = /^(?:[a-z_]|[^\0-\x7f])(?:[\w-]|\\.|[^\0-\x7f])*/i.exec(rest))) {
                sum[2]++;
                i += found[0].length;
            } else i++;
        }
        return sum;
    };
    const heavier = (a, b) => a[0] !== b[0] ? a[0] > b[0] : a[1] !== b[1] ? a[1] > b[1] : a[2] > b[2];
    const ALWAYS = [':not(#proteus-none)', ':not(.proteus-none)', ':not(proteus-none)'];
    const fill = (from, to) => {
        // More of a lower kind can not be taken away, so only the simple cases
        const more = to.map((n, k) => n - from[k]);
        return more.every(n => n >= 0) ? more.map((n, k) => ALWAYS[k].repeat(n)).join('') : null;
    };
    const spread = selector => {
        const parts = cut(selector, ',');
        if (!parts) return selector;
        let changed = false;
        const all = parts.map(part => {
            part = part.replace(/^,/, '').trim();
            const steps = cut(part, ' >+~');
            const last = steps?.at(-1);
            const found = last && /:(is|where)\(/.exec(last);
            if (!found || part.includes('&')) return part;
            const open = found.index + found[0].length - 1, end = after(last, open);
            if (end < 0) return part;
            const rest = last.slice(0, found.index) + last.slice(end);
            // It can already be filed under something else, or belongs to a part of an element
            if (/[.#[\w*|]/.test(rest.replace(/^[ >+~]+/, '').replace(/::?[\w-]+(\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))?/g, ''))) return part;
            const entries = cut(last.slice(open + 1, end - 1), ',')?.map(s => s.replace(/^,/, '').trim());
            if (!entries || entries.length < 2) return part;
            const weights = found[1] === 'where' ? null : entries.map(weigh);
            if (weights?.includes(null)) return part;
            const most = weights?.reduce((a, b) => heavier(b, a) ? b : a);
            const lead = part.slice(0, part.length - last.length);
            const out = entries.map((entry, i) => {
                const more = weights ? fill(weights[i], most) : '';
                return more === null ? null : `${lead}${last.slice(0, open + 1)}${entry})${more}${last.slice(end)}`;
            });
            if (out.includes(null)) return part;
            changed = true;
            return out.join(', ');
        });
        return changed ? all.join(', ') : selector;
    };

    // The style sheets of Proteus itself, which are not in the list of the page
    window.proteusSpread = sheet => {
        const go = rules => {
            for (const rule of rules) {
                if (rule.selectorText && LIST.test(rule.selectorText)) {
                    const text = spread(rule.selectorText);
                    if (text !== rule.selectorText) rule.selectorText = text;
                }
                if (rule.cssRules?.length) go(rule.cssRules);
            }
        };
        go(sheet.cssRules);
    };

    // ---- Style sheets ----

    // Jellyfin marks the body when the pointer rests. Only TVs have rules for every link and
    // button then, but without a TV too the browser would go through all of them.
    const isTv = () => document.documentElement.classList.contains('layout-tv');
    const tvRules = [];
    const leaveOutTv = rule => {
        const text = rule.selectorText;
        const parts = cut(text, ',');
        const rest = parts?.map(s => s.replace(/^,/, '').trim()).filter(s => !/^\.layout-tv\s.*\.mouseIdle/.test(s));
        if (!rest?.length || rest.length === parts.length) return;
        tvRules.push({ rule, text, rest: rest.join(',') });
        if (!isTv()) rule.selectorText = rest.join(',');
    };

    // ---- The blue of Jellyfin ----

    // Add-ons and server themes bring Jellyfin's blue along, each in its own windows. In the looks of Proteus it
    // becomes silver: a surface only a hint of it, so that white words on it can still be read.
    const BLUE = /rgba?\(0, 164, 220(?:, ([\d.]+))?\)|#00a4dc/gi;
    const tinted = [];
    const isSilver = () => window.jmpInfo.settings.main.glassLook !== false;
    const tint = rule => {
        if (!/0, 164, 220|#00a4dc/i.test(rule.cssText)) return;
        touched = true;
        const wide = ['background', 'border', 'border-color', 'box-shadow', 'outline'].filter(name => rule.style.getPropertyValue(name));
        for (const name of new Set([...rule.style, ...wide])) {
            const old = rule.style.getPropertyValue(name), how = rule.style.getPropertyPriority(name);
            BLUE.lastIndex = 0;
            if (!BLUE.test(old)) continue;
            const isSurface = /background/.test(name);
            const silver = old.replace(BLUE, (all, clear = 1) => isSurface ? `rgba(206, 220, 234, ${+(clear * 0.2).toFixed(3)})` : `rgba(216, 228, 240, ${clear})`);
            tinted.push({ rule, name, old, silver, how });
            if (isSilver()) rule.style.setProperty(name, silver, how);
        }
        if (tinted.length > 4000) tinted.splice(0, 1000);
    };
    window.jmpInfo.settingsUpdate?.push(section => {
        if (section === 'main') for (const { rule, name, old, silver, how } of tinted) rule.style.setProperty(name, isSilver() ? silver : old, how);
    });

    // The large files of the web app and of the add-ons have thousands of rules, and only a few of them change.
    // Which ones is the same at every start, as long as the file is: their names have a version in them. So they
    // are written down, and the next start goes straight to them.
    const NOTES = 'proteusRules';
    let notes = null, isNoting = 0;
    const noteOf = (sheet, count) => {
        if (!sheet.href || count < 300 || !/[.?&=/-][0-9a-f.]{8,}/i.test(sheet.href.split('/').pop())) return null;
        try { notes ??= JSON.parse(localStorage.getItem(NOTES)) ?? {}; } catch { notes = {}; }
        if (notes.for !== window.jmpInfo.proteusVersion) notes = { for: window.jmpInfo.proteusVersion, files: {} };
        const key = `${sheet.href.replace(/^https?:[/][/][^/]+/, '')} ${count}`;
        return { known: notes.files[key], keep: list => {
            const names = Object.keys(notes.files);
            if (names.length > 30) delete notes.files[names[0]];
            notes.files[key] = list;
            clearTimeout(isNoting);
            isNoting = setTimeout(() => requestIdleCallback(() => { try { localStorage.setItem(NOTES, JSON.stringify(notes)); } catch { /* full */ } }), 3000);
        } };
    };
    const readSheet = (sheet, rules) => {
        const note = noteOf(sheet, rules.length);
        if (note?.known) {
            for (const i of note.known) readRules([rules[i]]);
            return;
        }
        const list = [];
        for (let i = 0; i < rules.length; i++) {
            touched = false;
            readRules([rules[i]]);
            if (touched) list.push(i);
        }
        note?.keep(list);
    };
    let touched = false;        // whether a rule was one of those

    const readRules = rules => {
        for (const rule of rules) {
            if (rule.style) tint(rule);
            if (rule.selectorText) {
                const old = rule.selectorText;
                let text = old.includes(':has(') && rewrite(old) || old;
                if (/:(nth|first|last|only)-|[+~]/.test(text)) text = markPlaces(text);
                if (LIST.test(text)) text = spread(text);
                if (text !== old) {
                    touched = true;
                    rule.selectorText = text;
                }
                if (old.includes('.mouseIdle')) {
                    touched = true;
                    // The window hides the pointer itself, see nativeshell.js. As a style, it is handed down to
                    // everything: the whole page was worked out again each time the pointer moved or came to rest.
                    if (rule.style?.length === 1 && rule.style.cursor === 'none') rule.selectorText = 'proteus-none';
                    else leaveOutTv(rule);
                }
            }
            if (rule.cssRules?.length) readRules(rule.cssRules);
        }
    };

    // Themes and add-ons often come from other sites, where scripts may not read them. A copy
    // of the same file takes their place. Without an answer, everything stays as it is.
    const SLOW = /:has\(|:(nth|first|last|only)-|[+~]\s*[*:]|:(is|where)\([^)]*,/;
    const copies = new Map();
    const removeCopies = owner => {
        copies.get(owner)?.forEach(copy => copy.remove());
        copies.delete(owner);
    };
    const fetchText = async href => {
        const answer = await fetch(href, { cache: 'force-cache', credentials: 'omit' });
        if (!answer.ok) throw new Error(answer.status);
        const place = u => /^(["']?)(data:|#)/.test(u) ? u : `"${new URL(u.replace(/^["']|["']$/g, ''), answer.url).href}"`;
        return (await answer.text())
            .replace(/@import\s+(["'])(.*?)\1/g, (m, q, u) => `@import url(${place(u)})`)
            .replace(/url\(\s*((["']?)[^]*?\2)\s*\)/g, (m, u) => `url(${place(u)})`);
    };
    const putCopies = (owner, texts, put) => {
        removeCopies(owner);
        const made = texts.map(text => {
            const copy = document.createElement('style');
            copy.dataset.proteusCopy = '';
            copy.textContent = text;
            put(copy);
            return copy;
        });
        copies.set(owner, made);
        made.forEach(copy => read(copy.sheet));
    };
    const readImports = async (sheet, imports) => {
        const owner = sheet.ownerNode;
        if (!owner || imports.some(r => r.media.length || r.layerName != null || r.supportsText)) return;
        const texts = await Promise.all(imports.map(r => fetchText(new URL(r.href, owner.baseURI).href)));
        if (!owner.isConnected || owner.sheet !== sheet || !texts.some(t => SLOW.test(t))) return;
        imports.forEach(() => sheet.deleteRule(0));
        putCopies(owner, texts, copy => owner.before(copy));
    };
    const readLink = async (sheet, link) => {
        if (link.media && link.media !== 'all') return;
        const text = await fetchText(link.href);
        if (!link.isConnected || link.sheet !== sheet || sheet.disabled || !SLOW.test(text)) return;
        const before = marks.size + places.size;
        const test = new CSSStyleSheet();
        test.replaceSync(text.replace(/@import[^;]+;/g, ''));
        readRules(test.cssRules);
        if (marks.size + places.size === before) return;    // Nothing in it is slow
        sheet.disabled = true;
        putCopies(link, [text], copy => link.after(copy));
    };

    const seen = new WeakSet();
    const growing = new Map();
    const readNew = () => {
        for (const [sheet, count] of growing) {
            if (!sheet.ownerNode?.isConnected) growing.delete(sheet);
            else if (sheet.cssRules.length !== count) {
                growing.set(sheet, sheet.cssRules.length);
                readRules([...sheet.cssRules].slice(sheet.cssRules.length > count ? count : 0));
            }
        }
    };
    const read = sheet => {
        if (!sheet || seen.has(sheet)) return;
        const owner = sheet.ownerNode;
        const text = owner?.nodeName === 'STYLE' ? owner.textContent : null;
        let rules;
        try { rules = sheet.cssRules; } catch { rules = null; }
        if (text === '' && rules) {         // Filled by a script, rule by rule
            growing.set(sheet, growing.get(sheet) ?? 0);
            return;
        }
        seen.add(sheet);
        if (!rules) {
            if (owner?.nodeName === 'LINK') readLink(sheet, owner).catch(() => {});
            return;
        }
        const imports = [];
        for (const rule of rules) {
            if (!(rule instanceof CSSImportRule)) break;
            imports.push(rule);
        }
        if (imports.length) readImports(sheet, imports).catch(() => {});
        if (text === null || SLOW.test(text) || text.includes('.mouseIdle') || /00a4dc|0,\s*164,\s*220/i.test(text)) readSheet(sheet, rules);
    };
    const readAll = () => {
        for (const sheet of document.styleSheets) {
            try { read(sheet); } catch (e) { console.warn('Faster pages: a style sheet stays as it is', e); }
        }
        for (const owner of copies.keys()) if (!owner.isConnected) removeCopies(owner);
    };

    // ---- Keeping up with the page ----

    const isStyle = node => node.nodeName === 'STYLE' || node.nodeName === 'LINK';
    const bare = style => style?.replace(/--(?:lens-|proteus-|near\b|x\b)[\w-]*:[^;]*;?\s*/g, '').trim() ?? '';
    new Watcher(records => {
        let styles = false;
        for (const { type, target, attributeName, oldValue, addedNodes, removedNodes } of records) {
            if (type === 'childList') {
                isNew = true;
                for (const node of addedNodes) if (node.nodeType === 1) added.add(node);
            } else if (attributeName === 'class' || attributeName === 'id') {
                if (matters(target, attributeName, oldValue)) {
                    isNew = true;
                    changed.add(target);
                }
            } else if (asksForStyle) {
                // (the light writes its values there, and no rule asks for those)
                if (attributeName === 'style' && bare(oldValue) === bare(target.getAttribute('style'))) continue;
                isNew = true;
                styled.add(target);
            }
            if (type === 'childList' && (target.nodeName === 'STYLE' || [...addedNodes].some(isStyle) || [...removedNodes].some(isStyle))) styles = true;
            if (type === 'attributes' && target === document.documentElement) tvRules.forEach(r => {
                const want = isTv() ? r.text : r.rest;
                if (r.shown !== want) r.rule.selectorText = r.shown = want;
            });
        }
        if (added.size + changed.size + styled.size > 2000) {   // No pictures are drawn while the window is hidden
            tooMany = true;
            added.clear();
            changed.clear();
            styled.clear();
        }
        if (styles) readAll();
        if (!waiting) waiting = requestAnimationFrame(() => {
            waiting = 0;
            readNew();
            if (isNew) update();
        });
    }).observe(document, { childList: true, subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['class', 'id', 'style', 'hidden'] });
    document.addEventListener('load', e => { if (e.target.nodeName === 'LINK') readAll(); }, true);

    // ---- Rows that can be scrolled ----

    // The page of a film has up to thirteen of them. Each one measures itself as soon as it is in the page, and again
    // for its two buttons, and changes them right after. So the browser worked out the whole page more than
    // twenty times, which took a third of a second on a computer that saves power. The first measuring isn't needed:
    // a row does it again once it has its size. For the buttons, all rows are measured first and then all are changed.
    const rows = new Set();
    const pixels = (element, ...names) => {
        const style = getComputedStyle(element);
        return names.reduce((sum, name) => sum + (parseInt(style[name], 10) || 0), 0);
    };
    const SIDES = ['paddingLeft', 'paddingRight'];
    const updateRows = () => {
        const all = [...rows].map(buttons => {
            const { scroller, scrollButtonsLeft: left, scrollButtonsRight: right } = buttons;
            const slider = left && right && scroller?.isConnected && scroller.getScrollSlider?.();
            const size = slider ? scroller.getScrollSize() : 0;
            if (!size) return null;             // (it tells once it has one)
            const at = scroller.getScrollPosition() * (getComputedStyle(scroller).direction === 'rtl' ? -1 : 1);
            return { left, right, at, size, wide: scroller.offsetWidth - pixels(scroller, ...SIDES) - pixels(slider, ...SIDES) };
        });
        rows.clear();
        for (const row of all) {
            if (!row) continue;
            const { left, right, at, size, wide } = row;
            for (const button of [left, right]) button.classList.toggle('hide', size <= wide + 20);
            left.disabled = !(at > 0);
            right.disabled = at + wide >= size;
        }
    };
    const MEASURES = ['clientWidth', 'offsetWidth', 'scrollWidth'];
    const wraps = {
        'emby-scroller': attached => function () {
            const slider = this.querySelector('.scrollSlider');
            if (!slider || this.getAttribute('data-horizontal') === 'false') return attached.call(this);
            for (const name of MEASURES) Object.defineProperty(slider, name, { configurable: true, value: 0 });
            try { return attached.call(this); } finally { for (const name of MEASURES) delete slider[name]; }
        },
        'emby-scrollbuttons': attached => function () {
            const row = this.nextSibling, listen = row?.addScrollEventListener;
            if (!listen || !row.getScrollSlider) return attached.call(this);
            const update = () => {
                rows.add(this);
                window.proteusCalm('rows', updateRows);
            };
            const ask = window.requestAnimationFrame;
            row.addScrollEventListener = (_, options) => listen.call(row, update, options);
            window.requestAnimationFrame = () => 0;     // the first measuring
            try { attached.call(this); } finally {
                window.requestAnimationFrame = ask;
                delete row.addScrollEventListener;
            }
            this.scrollHandler = update;
            update();
        }
    };
    // The web app brings its own way to make such elements, right before it uses it
    const wrapRows = () => {
        const register = document.registerElement;
        if (!register || register.isProteus) return;
        document.registerElement = function (name, options) {
            const prototype = options?.prototype, wrap = wraps[name];
            if (wrap && typeof prototype?.attachedCallback === 'function') prototype.attachedCallback = wrap(prototype.attachedCallback);
            return register.apply(this, arguments);
        };
        document.registerElement.isProteus = true;
    };
    document.addEventListener('load', e => { if (e.target.nodeName === 'SCRIPT') wrapRows(); }, true);

    // ---- Measuring in the middle of a picture ----

    // "Jellyfin Enhanced" measures the buttons at the top before each picture of the window in which something
    // happened there, so also in the first one of every new page. That page was worked out twice then, for up to
    // 0.14 s. Right after the picture, the same answer costs next to nothing.
    const draws = window.requestAnimationFrame, patient = new WeakMap();
    const canWait = work => {
        if (work?.name !== 'update') return false;
        if (!patient.has(work)) patient.set(work, Function.prototype.toString.call(work).includes('attachTray('));
        return patient.get(work);
    };
    window.requestAnimationFrame = function (work) {
        if (!canWait(work)) return draws.call(window, work);
        window.proteusCalm('tray', () => work(performance.now()));
        return draws.call(window, () => {});
    };

    // ---- The button that has the focus on a new page ----

    // Before a page is announced, the web app looks for its first button that can be seen, or for the one that had
    // the focus when the page was left. To answer that, the browser works out the whole page, which is half empty
    // at that moment and changes right after: up to 0.28 s on a computer that saves power. So it finds a mark
    // that says "not needed", and the button gets the focus once the page has been drawn.
    const FOCUS = [...['input:not([type="range"]):not([type="file"])', 'textarea', 'select', 'button', 'a'].map(name => `${name}:not([tabindex="-1"]):not(:disabled)`), '.focusable'].join();
    let focusOf = null;
    const unmark = () => {
        const { mark, page, had } = focusOf ?? {};
        if (mark) {
            mark.removeAttribute('autofocus');
            delete mark.focus;
        }
        if (page && !page.activeElement) page.activeElement = had;
        focusOf = null;
    };
    document.addEventListener('viewbeforeshow', e => {
        unmark();
        const page = e.target, mark = page.firstElementChild;
        if (!mark || !document.documentElement.classList.contains('layout-desktop') || page.querySelector('[autofocus]')) return;
        focusOf = { page, mark, had: page.activeElement };
        page.activeElement = null;
        mark.setAttribute('autofocus', '');
        mark.focus = () => {};
    });
    document.addEventListener('viewshow', e => {
        const { page, had } = focusOf ?? {};
        unmark();
        if (!page || e.target !== page) return;
        window.proteusCalm('focus', () => {
            const now = document.activeElement;
            if (!page.isConnected || page.classList.contains('hide') || now && now !== document.body && now.isConnected && now.offsetParent) return;
            const isFree = element => element.offsetParent && !element.disabled && element.getAttribute('tabindex') !== '-1';
            const next = had?.isConnected && page.contains(had) && isFree(had) ? had : [...page.querySelectorAll(FOCUS)].find(element => !element.classList.contains('noautofocus') && isFree(element));
            next?.focus({ preventScroll: true });
        });
    }, true);

    // ---- Drawing ----

    // The background picture changes every ten seconds, mostly covered by a dark layer. Ten steps look the same as
    // fifty, but each one is a picture of the whole window.
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`
.backdropImageFadeIn { animation-timing-function: steps(10, end) !important; }

/* ---- Posters ----
   A poster is drawn as one simple piece. The web app cuts and fences off up to four boxes in each
   other, and the browser goes through all of them whenever anything on the page changes: with 176
   posters, that took 18 ms, and now 2. The picture itself has the round corners instead. */
.card :is(.cardBox, .cardScalable, .cardPadder, .cardContent, .cardImageContainer) { contain: none !important; }
.card :is(.cardPadder, .cardContent, .cardImageContainer):not(:has(> .innerCardFooter)) { overflow: visible !important; }
.card .cardImageContainer > div:not([class*="ndicator"]), .card .cardImageContainer > div > img { border-radius: inherit; }
/* Each fade makes a layer of its own out of the poster and of everything on it, and some of these
   layers stay behind when the fade is over */
.card :is(img, .cardImageContainer, .blurhash-canvas) { transition: none !important; animation: none !important; }

/* The buttons on a poster are there while the pointer rests or the focus is on it. Five of them, invisible
   but with all their shapes, were more than half of the work for each poster. Whoever uses the keys
   can go through all of them as always. */
html:not(.layout-tv, .proteusKeys) .card:is([data-proteus-press], :not([data-proteus-rest], :focus-within)) .cardOverlayContainer { display: none; }
.card .cardOverlayContainer { transition: opacity 0.12s ease, display 0.12s allow-discrete; }
@starting-style { .card:is([data-proteus-rest], :focus-within) .cardOverlayContainer { opacity: 0; } }
/* The web app lets a menu fade in for a third of a second */
:is(.MuiMenu-paper, .MuiPopover-paper) { transition-duration: 110ms, 90ms !important; }
/* While a menu of the bar is open, it takes the scrollbar away and pads the page by as much. Everything that fills the
   window gets wider then, and the whole page is laid out again. The bar stays, and the menu holds the wheel (below). */
body[style*="padding-right"][style*="overflow: hidden"] { overflow: hidden auto !important; padding-right: 0 !important; }
.mui-fixed[style*="padding-right"] { padding-right: 0 !important; }
/* They fade together with what they are in. Each one that fades by itself was a layer of its own, for all of its
   0.2 seconds: five for each poster that the pointer passes. */
html:not(.layout-tv, .proteusKeys) .card .cardOverlayContainer .cardOverlayButton-hover { opacity: 1; transition-property: color, background-color, transform !important; }
`);
    document.adoptedStyleSheets.push(sheet);
    document.addEventListener('keydown', e => {
        if (/^(Tab|Arrow)/.test(e.key)) document.documentElement.classList.add('proteusKeys');
    }, { capture: true, passive: true });

    // The page behind an open menu or window stays where it is. Its backdrop covers everything, so the pointer is always
    // on it before the wheel can be, and the listener goes away together with what it is on.
    // (KefinTweaks later replaces this function with one that lets no listener stop the wheel.)
    const held = new WeakSet(), listen = EventTarget.prototype.addEventListener;
    const hold = e => {
        for (let n = e.target; n && n !== e.currentTarget; n = n.parentElement) {
            if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)
                && (e.deltaY < 0 ? n.scrollTop > 0 : n.scrollTop + n.clientHeight < n.scrollHeight - 1)) return;
        }
        if (!e.ctrlKey) e.preventDefault();
    };
    document.addEventListener('pointerover', e => {
        if (document.body.style.overflow !== 'hidden') return;
        const open = e.target.closest?.('.MuiModal-root');
        if (!open || held.has(open)) return;
        held.add(open);
        listen.call(open, 'wheel', hold, { passive: false });
    }, { passive: true });

    // While a poster loads, a blurred preview of 20 or 32 pixels stands in for it. The browser gives
    // each one a layer on the graphics chip, and everything above it too: 200 layers for a library.
    // A canvas that is said to be read often stays a simple picture.
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function (type, options) {
        if (type === '2d' && this.width <= 64 && this.height <= 64) options = { ...options, willReadFrequently: true };
        return getContext.call(this, type, options);
    };

    // ---- Scrolling ----

    // A script that is passed around for Jellyfin marks the body while a page scrolls, to turn
    // off hover effects. That alone stops the page for half a second each time, and the browser
    // holds back hover effects while scrolling anyway.
    document.addEventListener('DOMContentLoaded', () => {
        const list = window.proteusBodyClasses = document.body.classList;
        for (const name of ['add', 'remove']) {
            const change = list[name];
            list[name] = (...names) => {
                names = names.filter(name => name !== 'is-scrolling');
                // Without any names, the browser would still report a change of the whole page
                if (names.length) change.apply(list, names);
            };
        }
    });
})();
