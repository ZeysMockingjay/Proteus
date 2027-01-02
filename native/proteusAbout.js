// The card at the top of Client Settings: version, updates, bug report and support.
// The two icons have a light that follows the pointer, wherever in the window it is.
(() => {
    const ISSUES = 'https://github.com/ZeysMockingjay/Proteus/issues';
    const SUPPORT = 'https://buymeacoffee.com/MaximilianRosenbaum';

    const HEART = 'M10 6.6A3.4 3.4 0 1 0 4.126 8.933L10 15.168L15.874 8.933A3.4 3.4 0 1 0 10 6.6Z';
    const BODY = 'M12.664 9.408V11.184A2.664 2.664 0 0 1 7.336 11.184V9.408A2.664 2.664 0 0 1 12.664 9.408ZM11.924 5.264A1.924 1.924 0 1 1 8.076 5.264A1.924 1.924 0 1 1 11.924 5.264Z';
    const LEGS = 'M8.964 3.932L7.04 2.6M11.036 3.932L12.96 2.6M7.632 7.78H5.412L4.08 6.3M12.368 7.78H14.588L15.92 6.3M7.632 10H5.412L4.08 8.52M12.368 10H14.588L15.92 11.48M7.632 12.22H5.412L4.08 13.7M12.368 12.22H14.588L15.92 13.7';

    const gradient = (id, r, stops) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="10" cy="10" r="${r}">`
        + stops.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join('') + '</radialGradient>';
    const icon = content => `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${content}</svg>`;
    const bug = () => icon('<defs>' + gradient('proteusBugLight', 12.4, [[0.15, '#fff'], [0.5, '#c4ced8'], [1, '#5d6670']])
        + gradient('proteusBugInside', 14.8, [[0, '#c0cad4'], [0.45, '#a3aeb9'], [1, '#07090b']]) + '</defs>'
        + `<path d="${BODY}${LEGS}" stroke="url(#proteusBugLight)" stroke-width="1.63"/><path d="${BODY}" fill="url(#proteusBugInside)"/>`
        + `<path d="${BODY}${LEGS}" stroke="#fff" stroke-opacity=".9" stroke-width=".81"/>`);
    const heart = () => icon('<defs>' + gradient('proteusHeartLight', 16.3, [[0.15, '#ff1a6b'], [0.45, '#f50547'], [0.75, '#a60030'], [1, '#400012']])
        + gradient('proteusHeartInside', 13.6, [[0, '#c2043b'], [0.45, '#ad0230'], [1, '#7a0021']]) + '</defs>'
        + `<path d="${HEART}" stroke="url(#proteusHeartLight)" stroke-width="2.18" fill="url(#proteusHeartInside)"/>`);

    const turn = () => icon('<path d="M15.9 8.4A6.2 6.2 0 1 0 16.2 10.9M16.4 4.7V8.5H12.6" stroke="currentColor" stroke-width="1.4"/>');

    const css = `
.proteusAbout.proteusAbout { display: flex; flex-flow: row wrap; align-items: center; gap: 14px; margin: 0 auto 2.2em; padding: 14px 16px; border-radius: 12px; background: rgba(255, 255, 255, 0.028); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.075); }
.proteusAbout > .proteusGlass { flex: none; position: relative; width: 44px; height: 44px; margin: -2px -6px; cursor: pointer; }
.proteusAbout > div { flex: 1 1 130px; display: flex; flex-direction: column; gap: 3px; }
.proteusAbout strong { color: #f1f4f8; font-size: 112%; font-weight: 600; letter-spacing: -0.01em; }
.proteusAbout span.version { font-size: 86%; opacity: 0.6; }
.proteusAbout .turns svg { animation: proteusTurn 0.9s linear infinite; }
.proteusAbout button[hidden] { display: none; }
@keyframes proteusTurn { to { transform: rotate(1turn); } }
.proteusAbout > .restart { flex: 1 1 100%; margin: 0 !important; justify-content: center; text-align: center; }
.proteusAbout nav { flex: 0 1 auto; display: flex; flex-wrap: wrap; gap: 10px; }
.proteusAbout nav button { display: flex; align-items: center; justify-content: center; gap: 9px; margin: 0 !important; white-space: nowrap; }
.proteusAbout svg { flex: none; }
`;
    const button = (picture, label, address) => {
        const element = document.createElement('button');
        element.type = 'button';
        element.className = 'raised emby-button';
        element.innerHTML = picture;
        element.append(label);
        element.addEventListener('click', () => typeof address === 'string' ? window.api.system.openExternalUrl(address) : address());
        return element;
    };

    // What the update in the background is doing (see UpdateComponent.h)
    const showUpdates = async (card, line) => {
        const { update } = await window.apiPromise;
        if (!update) return;
        const plain = line.textContent;
        const NAME = 'Check for Updates';
        const look = button(turn(), NAME, () => { isAsked = true; update.check(); });
        let isAsked = false, calms = 0;
        card.querySelector('nav').prepend(look);
        const show = ({ state, version, percent }) => {
            const name = version.replace(/^v/, '');
            const says = {
                checking: 'Looking for updates',
                loading: `Getting ${name || 'the new version'}${percent > 0 ? `, ${percent} %` : ''}`,
                ready: `${name || 'A new version'} is ready`,
                failed: 'The update did not work'
            }[state];
            line.textContent = says ? `${plain} · ${says}` : plain;
            // The button tells how it went, for a moment
            clearTimeout(calms);
            const isBusy = state === 'checking' || state === 'loading';
            look.hidden = state === 'off' || state === 'ready';
            look.disabled = isBusy;
            look.classList.toggle('turns', isBusy);
            look.lastChild.data = isBusy ? 'Checking' : state === 'failed' ? 'Try Again' : isAsked ? 'Up to Date' : NAME;
            if (isAsked && !isBusy) {
                isAsked = false;
                if (state === 'current') calms = setTimeout(() => { look.lastChild.data = NAME; }, 4000);
            }
            card.querySelector('.restart')?.remove();
            if (state === 'ready') {
                const restart = Object.assign(document.createElement('button'), { type: 'button', className: 'raised button-submit emby-button restart', textContent: 'Restart Now' });
                restart.addEventListener('click', () => update.restart());
                card.append(restart);
            }
        };
        const listen = status => {
            if (card.isConnected) show(status);
            else update.statusChanged.disconnect(listen);
        };
        update.statusChanged.connect(listen);
        update.status(show);
    };

    // The settings of the user end with this card
    document.addEventListener('viewshow', e => {
        const page = e.target;
        if (page.id !== 'myPreferencesMenuPage') return;
        page.querySelector('.proteusAbout')?.remove();
        const place = page.querySelector('.readOnlyContent') || page.querySelector('.padded-left') || page;
        const card = window.proteusAbout();
        card.classList.remove('dialog-content-centered');
        place.append(card);
    });

    window.proteusAbout = () => {
        const card = document.createElement('div');
        card.className = 'proteusAbout dialog-content-centered';
        const style = document.createElement('style');
        style.textContent = css;
        const logo = window.proteusGlass();
        logo.title = 'Welcome Screen';
        logo.addEventListener('click', () => window.proteusWelcome?.show());
        const text = document.createElement('div');
        text.append(Object.assign(document.createElement('strong'), { textContent: 'Proteus' }),
            Object.assign(document.createElement('span'), { className: 'version', textContent: `Version ${window.jmpInfo.proteusVersion}` }));
        const buttons = document.createElement('nav');
        buttons.append(button(bug(), 'Report a Bug', ISSUES), button(heart(), 'Buy Me a Coffee', SUPPORT));
        card.append(style, logo, text, buttons);
        showUpdates(card, text.lastElementChild);

        // From far away the light stays at the edge of the icon, the inside moves less
        let next = null;
        const light = () => {
            const { clientX, clientY } = next;
            next = null;
            for (const svg of card.querySelectorAll('svg')) {
                const box = svg.getBoundingClientRect();
                const x = (clientX - box.left - box.width / 2) / 60, y = (clientY - box.top - box.height / 2) / 60;
                const far = Math.max(1, Math.abs(x), Math.abs(y)), length = Math.hypot(x, y) || 1;
                const inside = 5.4 * Math.min(1, Math.max(Math.abs(x), Math.abs(y)));
                const [edge, middle] = svg.querySelectorAll('radialGradient');
                if (!edge) continue;
                edge.setAttribute('cx', 10 + 10 * x / far);
                edge.setAttribute('cy', 10 + 10 * y / far);
                middle.setAttribute('cx', 10 + x / length * inside);
                middle.setAttribute('cy', 10 + y / length * inside);
            }
        };
        // In the whole window, not only over the card
        const onMove = e => {
            if (!card.isConnected) return document.removeEventListener('pointermove', onMove);
            if (!next) window.proteusCalm(card, light);
            next = e;
        };
        setTimeout(() => document.addEventListener('pointermove', onMove, { passive: true }));
        return card;
    };
})();
