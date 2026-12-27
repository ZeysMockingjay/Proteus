// Lists of choices for the Proteus glass look.
//
// The browser draws the open list of a <select> in a window of its own, which no style sheet
// can reach. This shows the same choices as a pane of glass that comes out of the field. The
// <select> itself stays in charge: it keeps the focus and its value, and tells the page about
// a new choice in the usual way.
//
// (Browsers can also do this with "appearance: base-select". In Qt WebEngine 6.11, opening one
// such list makes all drawing on the page about 15 times slower, until the app is restarted.)
//
// The layout for TVs brings its own lists. Those, and lists with several choices, stay as they are.
(() => {
    let open = null;    // { select, pane, rows, at }

    const isOn = () => window.jmpInfo.settings?.main?.glassLook !== false
        && document.documentElement.dataset.theme !== 'light'
        && !document.documentElement.classList.contains('layout-tv');
    const ours = target => {
        const select = target?.closest?.('select');
        return select && !select.multiple && select.size < 2 && !select.disabled ? select : null;
    };

    const close = () => {
        if (!open) return;
        const { select, pane } = open;
        open = null;
        select.removeAttribute('aria-expanded');
        select.removeAttribute('aria-activedescendant');
        select.classList.remove('proteusOpen');
        pane.classList.add('leaving');
        setTimeout(() => pane.remove(), 140);
    };

    const mark = (at, scroll = true) => {
        if (!open || !open.rows[at]) return;
        open.rows[open.at]?.row.classList.remove('marked');
        open.at = at;
        const { row } = open.rows[at];
        row.classList.add('marked');
        open.select.setAttribute('aria-activedescendant', row.id);
        if (scroll) row.scrollIntoView({ block: 'nearest' });
    };

    const choose = at => {
        const { select, rows } = open;
        const { option } = rows[at] ?? {};
        close();
        if (!option || option.index === select.selectedIndex) return;
        select.selectedIndex = option.index;
        select.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
        select.dispatchEvent(new Event('change', { bubbles: true }));
    };

    const show = select => {
        close();
        const pane = document.createElement('div');
        pane.className = 'proteusList';
        pane.setAttribute('role', 'listbox');
        pane.dir = getComputedStyle(select).direction;
        const rows = [];
        let group = null;
        for (const option of select.options) {
            const parent = option.parentElement;
            if (option.hidden || getComputedStyle(option).display === 'none') continue;
            if (parent !== select && parent !== group) {
                group = parent;
                const title = document.createElement('div');
                title.className = 'proteusListTitle';
                title.textContent = parent.label;
                pane.append(title);
            }
            const row = document.createElement('div');
            row.id = `proteusRow${rows.length}`;
            row.className = 'proteusListRow';
            row.setAttribute('role', 'option');
            row.setAttribute('aria-selected', option.selected);
            row.textContent = option.label || '\u00a0';
            if (option.disabled || parent.disabled) {
                row.setAttribute('aria-disabled', 'true');
            } else {
                row.dataset.at = rows.length;
                rows.push({ row, option });
            }
            pane.append(row);
        }
        if (!rows.length) return;

        // Below the field if there is room, otherwise above it
        const field = select.getBoundingClientRect();
        const gap = 8, edge = 12;
        const below = innerHeight - field.bottom - gap - edge, above = field.top - gap - edge;
        const width = Math.min(Math.max(field.width, 180), innerWidth - 2 * edge);
        pane.style.width = `${width}px`;
        pane.style.left = `${Math.max(edge, Math.min(field.left, innerWidth - width - edge))}px`;
        pane.style.visibility = 'hidden';
        document.body.append(pane);
        const high = Math.min(pane.scrollHeight, 460);
        const up = below < high && above > below;
        pane.style.maxHeight = `${Math.min(460, Math.max(120, up ? above : below))}px`;
        if (up) pane.style.bottom = `${innerHeight - field.top + gap}px`;
        else pane.style.top = `${field.bottom + gap}px`;
        pane.classList.toggle('up', up);
        pane.style.visibility = '';

        open = { select, pane, rows, at: -1 };
        select.classList.add('proteusOpen');
        select.setAttribute('aria-expanded', 'true');
        pane.addEventListener('pointermove', e => {
            const at = e.target.closest('.proteusListRow')?.dataset.at;
            if (open && at !== undefined && +at !== open.at) mark(+at, false);
        });
        // The field keeps the focus
        pane.addEventListener('mousedown', e => e.preventDefault());
        pane.addEventListener('click', e => {
            e.stopPropagation();
            const at = e.target.closest('.proteusListRow')?.dataset.at;
            if (open && at !== undefined) choose(+at);
        });
        const now = rows.findIndex(r => r.option.selected);
        mark(Math.max(0, now), false);
        rows[Math.max(0, now)].row.scrollIntoView({ block: 'center' });
    };

    let typed = '';
    let typedAt = 0;
    const onKey = e => {
        if (!open) {
            const select = ours(e.target);
            const opens = e.key === ' ' || e.key === 'Enter' || e.key === 'F4' || e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp');
            if (!select || !opens || e.ctrlKey || e.metaKey || !isOn()) return;
            show(select);
        } else {
            const last = open.rows.length - 1;
            const go = {
                ArrowDown: Math.min(last, open.at + 1), ArrowUp: Math.max(0, open.at - 1),
                PageDown: Math.min(last, open.at + 8), PageUp: Math.max(0, open.at - 8), Home: 0, End: last
            }[e.key];
            if (go !== undefined && !e.altKey) mark(go);
            else if (e.key === 'Enter' || e.key === 'Tab' || e.key === ' ' && !typed) choose(open.at);
            else if (e.key === 'Escape' || e.key === 'F4' || e.altKey) close();
            else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
                // Typing jumps to the choice that starts with it
                if (e.timeStamp - typedAt > 900) typed = '';
                typedAt = e.timeStamp;
                typed += e.key.toLowerCase();
                const from = typed.length > 1 ? open.at : open.at + 1;
                const n = open.rows.length;
                for (let i = 0; i < n; i++) {
                    const at = (from + i) % n;
                    if (open.rows[at].row.textContent.trim().toLowerCase().startsWith(typed)) {
                        mark(at);
                        break;
                    }
                }
            } else return;
            if (!open) typed = '';
            if (e.key === 'Tab') return;
        }
        // Otherwise Escape would also leave the page, and arrows would move its focus
        e.preventDefault();
        e.stopImmediatePropagation();
    };

    window.addEventListener('keydown', onKey, true);
    window.addEventListener('mousedown', e => {
        if (open?.pane.contains(e.target)) return;
        const select = e.button === 0 ? ours(e.target) : null;
        const same = select && select === open?.select;
        close();
        if (!select || !isOn()) return;
        e.preventDefault();
        select.focus({ preventScroll: true });
        if (!same) show(select);
    }, true);
    window.addEventListener('scroll', e => open && !open.pane.contains(e.target) && close(), { capture: true, passive: true });
    for (const name of ['resize', 'blur', 'hashchange', 'popstate']) window.addEventListener(name, close);
    document.addEventListener('viewbeforehide', close);
    document.addEventListener('focusout', e => open?.select === e.target && close());
})();
