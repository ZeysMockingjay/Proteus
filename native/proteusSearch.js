// The search field in the middle of the bar, on every page.
//
// Typing opens the search page of the web app, and passes the words on to the field there, which does
// the searching. So its add-ons keep working. While the one in the bar is there, that field is hidden.
(() => {
    if (window.top !== window || !/^https?:$/.test(location.protocol)) return;
    const isOn = () => window.jmpInfo.settings?.main?.glassLook !== false && document.documentElement.classList.contains('layout-desktop');
    const WIDEST = 420, NARROWEST = 190, GAP = 26;
    const isSearch = () => /^#?[/]?search([?]|$)/.test(location.hash.replace(/^#[/]/, ''));

    const sheet = new CSSStyleSheet();
    const on = 'html[data-proteus-search]';
    sheet.replaceSync(`
.proteusSearch { position: absolute; top: 50%; z-index: 2; display: flex; align-items: center; height: 36px; margin-top: -18px; border-radius: 99px; color: #eef3f8; }
.proteusSearch[hidden] { display: none; }
.proteusSearch::before {
    content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
    background: rgba(9, 13, 18, 0.34); box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.17);
    transition: box-shadow 0.22s ease, background-color 0.22s ease;
}
/* The light behind it, as with the words of the bar */
.proteusSearch::after {
    content: ""; position: absolute; inset: -16px -30px; z-index: -1; border-radius: 99px; pointer-events: none; opacity: 0;
    background: radial-gradient(closest-side, rgba(232, 240, 248, 0.2), rgba(232, 240, 248, 0.07) 58%, transparent);
    transition: opacity 0.3s ease;
}
.proteusSearch:hover::before { box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.36); }
.proteusSearch:focus-within::before { background: rgba(9, 13, 18, 0.62); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.62); }
.proteusSearch:is(:hover, :focus-within)::after { opacity: 1; }
.proteusSearch > svg { position: relative; flex: none; width: 18px; height: 18px; margin: 0 9px 0 14px; opacity: 0.66; transition: opacity 0.2s ease; }
.proteusSearch:focus-within > svg { opacity: 1; }
.proteusSearch > input {
    position: relative; flex: 1; min-width: 0; height: 100%; margin: 0; padding: 0; border: 0; outline: 0; background: none; box-shadow: none;
    font: 400 14.5px/1 Geist, "Noto Sans", sans-serif; color: inherit; appearance: none;
}
.proteusSearch > input::placeholder { color: rgba(214, 226, 238, 0.56); opacity: 1; }
.proteusSearch > input::-webkit-search-cancel-button { display: none; }
.proteusSearch > button { position: relative; flex: none; width: 34px; height: 34px; margin: 0; padding: 0; border: 0; outline: 0; background: none; color: inherit; opacity: 0.6; cursor: pointer; }
.proteusSearch > button:is(:hover, :focus-visible) { opacity: 1; }
.proteusSearch > button > svg { width: 16px; height: 16px; vertical-align: -3px; }
.proteusSearch:not(.filled) > button { display: none; }
${on} .MuiAppBar-root a[href="#/search"] { display: none !important; }
${on} .searchFields :is(.input-wrapper, .searchFieldsInner > .searchfields-icon, .inputContainer:not(:has(.smart-search-buttons))) { display: none !important; }
${on} .searchFields { padding-top: 0.6em !important; }
`);

    let field = null, input = null, waits = '';
    const build = () => {
        field = document.createElement('form');
        field.className = 'proteusSearch';
        field.setAttribute('role', 'search');
        const lens = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4.5 10.8a6.3 6.3 0 1 0 12.6 0a6.3 6.3 0 1 0-12.6 0M19.8 19.8l-4.5-4.5"/></svg>';
        field.innerHTML = `${lens}<input type="search" placeholder="Search" aria-label="Search" autocomplete="off" spellcheck="false">`
            + '<button type="button" aria-label="Clear" tabindex="-1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
        input = field.querySelector('input');
        input.addEventListener('input', () => { mark(); search(); });
        field.addEventListener('submit', e => { e.preventDefault(); search(true); });
        field.querySelector('button').addEventListener('click', () => { input.value = ''; mark(); if (isSearch()) pass(); input.focus(); });
        field.addEventListener('pointerdown', e => { if (!e.target.closest('input, button')) { e.preventDefault(); input.focus(); } });
        // The shortcuts of the web app and its add-ons must not see what is typed here
        for (const name of ['keydown', 'keyup', 'keypress']) field.addEventListener(name, e => {
            e.stopPropagation();
            if (name !== 'keydown' || e.key !== 'Escape') return;
            if (input.value && isSearch()) { input.value = ''; mark(); pass(); } else input.blur();
        });
    };
    const mark = () => field.classList.toggle('filled', !!input.value);

    // Writes into the field of the page as if somebody typed there
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    const theirs = () => document.querySelector('.page:not(.hide) .searchFields input, #searchTextInput');
    const pass = () => {
        const other = theirs();
        if (!other || other.value === input.value) return !!other;
        setValue.call(other, input.value);
        other.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
    };
    const search = now => {
        if (isSearch()) return pass();
        if (!now && !input.value.trim()) return;
        if (waits) return;          // on its way there, and it takes the newest words along
        waits = 'yes';
        const query = input.value.trim();
        if (window.Emby?.Page) window.Emby.Page.show(`/search${query ? `?query=${encodeURIComponent(query)}` : ''}`);
        else location.hash = `#/search${query ? `?query=${encodeURIComponent(query)}` : ''}`;
        const since = performance.now();
        const look = () => {
            const other = isSearch() && theirs();
            if (other) {
                waits = '';
                place();
                // The page takes the focus for its own field
                if (document.activeElement !== input && (document.activeElement === other || document.activeElement === document.body)) input.focus({ preventScroll: true });
                pass();
                other.addEventListener('focus', () => { if (document.documentElement.hasAttribute('data-proteus-search')) input.focus({ preventScroll: true }); });
            } else if (performance.now() - since < 6000) setTimeout(look, 40);
            else waits = '';
        };
        look();
    };

    // In the middle of the bar, if its neighbours leave enough room there. Otherwise the symbol stays.
    const place = () => {
        const bar = isOn() && [...document.querySelectorAll('.MuiAppBar-root:not(.osdHeader) > .MuiToolbar-root')].find(b => b.getClientRects().length);
        if (!bar) {
            if (!isOn()) document.documentElement.removeAttribute('data-proteus-search');
            return;
        }
        if (!field) build();
        if (field.parentElement !== bar) {
            const had = document.activeElement === input;
            bar.append(field);
            sizes.disconnect();
            sizes.observe(bar);
            for (const part of bar.children) if (part !== field) sizes.observe(part);
            if (had) input.focus({ preventScroll: true });
        }
        const box = bar.getBoundingClientRect();
        // What is shown at each side: the links, and the first symbol
        const ends = [...bar.querySelectorAll('a, button')].filter(e => !field.contains(e) && e.getAttribute('href') !== '#/search').map(e => e.getBoundingClientRect()).filter(b => b.width);
        const middle = box.left + box.width / 2;
        const left = Math.max(box.left, ...ends.filter(b => b.left + b.width / 2 < middle).map(b => b.right)) + GAP;
        const right = Math.min(box.right, ...ends.filter(b => b.left + b.width / 2 >= middle).map(b => b.left)) - GAP;
        const wide = Math.min(WIDEST, right - left);
        const fits = wide >= NARROWEST;
        field.hidden = !fits;
        document.documentElement.toggleAttribute('data-proteus-search', fits);
        if (!fits) return;
        // Exactly in the middle, or as close to it as it goes
        const at = Math.min(right - wide, Math.max(left, middle - wide / 2));
        field.style.left = `${Math.round(at - box.left)}px`;
        field.style.width = `${Math.round(wide)}px`;
    };
    let asked = 0;
    const later = () => { asked ||= requestAnimationFrame(() => { asked = 0; place(); }); };
    const sizes = new ResizeObserver(later);

    document.addEventListener('viewshow', () => {
        place();
        for (const ms of [120, 700, 2000]) setTimeout(later, ms);     // add-ons put their buttons there later
        if (!input) return;
        // The words belong to the search page, and leave with it
        const query = /[?&]query=([^&]*)/.exec(location.hash)?.[1];
        if (isSearch() && !waits && document.activeElement !== input) input.value = query ? decodeURIComponent(query.replace(/\+/g, ' ')) : theirs()?.value ?? '';
        else if (!isSearch() && !waits) { input.value = ''; if (document.activeElement === input) input.blur(); }
        mark();
    });
    window.addEventListener('resize', later);
    document.addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'f' && field && !field.hidden && field.isConnected) {
            e.preventDefault();
            input.focus();
            input.select();
        }
    });
    const apply = () => {
        const others = document.adoptedStyleSheets.filter(s => s !== sheet);
        document.adoptedStyleSheets = isOn() || !document.body ? [...others, sheet] : others;
        if (!isOn() && document.body) { field?.remove(); document.documentElement.removeAttribute('data-proteus-search'); } else later();
    };
    apply();
    document.addEventListener('DOMContentLoaded', apply);
    window.jmpInfo.settingsUpdate?.push(section => { if (section === 'main') apply(); });
})();
