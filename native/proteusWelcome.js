// The welcome screen: after signing in, a short greeting that fits the time of day.
//
// The start picture of the app goes away as soon as the page is there, and the first posters
// come about a second later. The greeting fills that second, so nobody waits for it: the page
// is already in use below it. Only transform and opacity move, which the graphics chip does
// alone while the page is busy loading.
//
// The first time, it asks for a name. This and the switch are in Client Settings.
(() => {
    const GREETED = 'proteusGreeted';
    const HOLD = 1050;                   // until the message leaves, in ms
    const AWAY = 3 * 60 * 60 * 1000;     // after this long asleep, it greets again
    // Written by proteus/logo.py
    const sign = '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="-24 -33 288 288" fill="none" stroke-linecap="round" stroke-linejoin="round"><defs><linearGradient id="body" gradientUnits="userSpaceOnUse" x1="120" y1="16" x2="120" y2="214"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#d6e0ea"/><stop offset=".62" stop-color="#93a5b8"/><stop offset="1" stop-color="#d3dee9"/></linearGradient><linearGradient id="rim" gradientUnits="userSpaceOnUse" x1="120" y1="16" x2="120" y2="214"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#eef4fa" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity=".9"/></linearGradient><linearGradient id="sheen" gradientUnits="userSpaceOnUse" x1="120" y1="40" x2="120" y2="130"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><radialGradient id="flare"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".18" stop-color="#eef6ff" stop-opacity=".5"/><stop offset=".5" stop-color="#bcd6f5" stop-opacity=".12"/><stop offset="1" stop-color="#9fc0e8" stop-opacity="0"/></radialGradient><filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="11"/></filter></defs><g filter="url(#glow)" opacity=".38"><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#body)" stroke="url(#rim)" stroke-width="2.8"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#sheen)"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="#0b1118" fill-opacity=".2"/><path d="M120.00 48 C123.66 64 135.86 118 141.96 146 C135.86 152 126.10 164 120.00 186 C113.90 164 104.14 152 98.04 146 C104.14 118 116.34 64 120.00 48 Z" fill="url(#body)" stroke="url(#rim)" stroke-width="2.8"/><path d="M120.00 48 C123.66 64 135.86 118 141.96 146 C135.86 152 126.10 164 120.00 186 C113.90 164 104.14 152 98.04 146 C104.14 118 116.34 64 120.00 48 Z" fill="url(#sheen)"/></g><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#body)" stroke="url(#rim)" stroke-width="2.8"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#sheen)"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="#0b1118" fill-opacity=".2"/><path d="M120.00 48 C123.66 64 135.86 118 141.96 146 C135.86 152 126.10 164 120.00 186 C113.90 164 104.14 152 98.04 146 C104.14 118 116.34 64 120.00 48 Z" fill="url(#body)" stroke="url(#rim)" stroke-width="2.8"/><path d="M120.00 48 C123.66 64 135.86 118 141.96 146 C135.86 152 126.10 164 120.00 186 C113.90 164 104.14 152 98.04 146 C104.14 118 116.34 64 120.00 48 Z" fill="url(#sheen)"/><circle cx="120" cy="20" r="40" fill="url(#flare)"/></svg>';

    // From this hour on
    const GREETINGS = [
        [0, 'One more for tonight{, }?'],
        [1, 'Still awake{, }?'],
        [5, 'Good morning{, }'],
        [11, 'Time for a break{, }?'],
        [14, 'Good afternoon{, }'],
        [18, 'Good evening{, }'],
        [22, 'One more for tonight{, }?']
    ];
    const greeting = (name, hour = new Date().getHours()) =>
        GREETINGS.findLast(([from]) => hour >= from)[1].replace('{, }', name ? `, ${name}` : '');

    const settings = () => window.jmpInfo.settings?.main ?? {};
    const isWanted = () => settings().welcome !== false;
    const isHome = () => /^#?\/?(home|$)/.test(location.hash.replace(/^#\//, ''));
    const isSignedIn = () => {
        try {
            return JSON.parse(localStorage.getItem('jellyfin_credentials')).Servers.some(s => s.AccessToken);
        } catch {
            return false;
        }
    };

    const css = `
.proteusWelcome {
    position: fixed; inset: 0; z-index: 2147480000;
    background: radial-gradient(58vmax 36vmax at 50% 50%, rgba(190, 208, 226, 0.075), transparent) #0b0c0f;
    color: #e8eef4; font-family: Geist, "Noto Sans", sans-serif; text-align: center;
    transition: opacity 0.42s ease-in; pointer-events: none; user-select: none;
}
.proteusWelcome.asks { pointer-events: auto; }
.proteusWelcome.leaves { opacity: 0; }
/* The same place and size as in the start picture, so that only the word below it changes */
.proteusWelcome > img { position: absolute; left: 50%; top: 50%; height: 171.5px; margin: -108.4px 0 0 -85.75px; transition: transform 0.42s cubic-bezier(0.5, 0, 0.75, 0); }
.proteusWelcome.leaves > img { transform: translateY(-34px); }
.proteusWelcome > :is(p, form) { position: absolute; left: 0; right: 0; top: calc(50% + 74px); width: auto; max-width: none; margin: 0; will-change: transform, opacity; }
.proteusWelcome > p {
    padding: 0 24px 0.14em; font-size: clamp(30px, 3.1vw, 54px); font-weight: 500; letter-spacing: -0.022em; line-height: 1.15;
    background: linear-gradient(180deg, #fff 18%, #b9c7d6 92%); background-clip: text; color: transparent;
    animation: proteusRise 0.46s 0.08s cubic-bezier(0.16, 1, 0.3, 1) both;
}
.proteusWelcome.leaves > :is(p, form) { animation: proteusFly 0.4s cubic-bezier(0.5, 0, 0.75, 0) both; }
.proteusWelcome > form { display: flex; flex-direction: column; align-items: center; gap: 18px; animation: proteusRise 0.5s 0.12s cubic-bezier(0.16, 1, 0.3, 1) both; }
.proteusWelcome label { font-size: 22px; font-weight: 500; letter-spacing: -0.012em; }
.proteusWelcome input {
    box-sizing: border-box; width: min(340px, 80vw); height: 46px; padding: 0 20px; border: 0; border-radius: 99px; outline: 0;
    background: rgba(255, 255, 255, 0.07); color: #fff; font: 500 17px Geist, "Noto Sans", sans-serif; text-align: center;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.1), inset 1px 1px 1px -0.4px rgba(255, 255, 255, 0.45), inset -1px -1px 1px -0.4px rgba(255, 255, 255, 0.22);
}
.proteusWelcome input:focus { background: rgba(255, 255, 255, 0.1); box-shadow: inset 0 0 0 1.5px rgba(214, 228, 242, 0.6), 0 0 0 4px rgba(200, 216, 232, 0.12); }
.proteusWelcome input::selection { background: rgba(200, 216, 232, 0.35); }
.proteusWelcome div { display: flex; gap: 10px; }
.proteusWelcome button {
    height: 40px; padding: 0 22px; border: 0; border-radius: 99px; cursor: pointer; font: 500 15px Geist, "Noto Sans", sans-serif;
    background: rgba(255, 255, 255, 0.07); color: #dfe7ef; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.16);
}
.proteusWelcome button:is(:hover, :focus-visible) { background: rgba(255, 255, 255, 0.14); outline: 0; }
.proteusWelcome button[type=submit] { background: linear-gradient(180deg, #f6f9fc, #ccd7e2 60%, #bac8d6); color: #11151a; }
.proteusWelcome button[type=submit]:is(:hover, :focus-visible) { filter: brightness(1.08); }
.proteusWelcome small { font-size: 13px; opacity: 0.5; }
@keyframes proteusRise { from { opacity: 0; transform: translateY(44px) scale(0.985); } }
@keyframes proteusFly { to { opacity: 0; transform: translateY(-84px) scale(0.99); } }
@media (prefers-reduced-motion: reduce) {
    .proteusWelcome > :is(p, form), .proteusWelcome.leaves > :is(p, form) { animation-name: none; }
    .proteusWelcome.leaves > img { transform: none; }
}
`;

    let screen = null;
    const open = () => {
        if (screen) return screen;
        const style = document.createElement('style');
        style.textContent = css;
        screen = document.createElement('div');
        screen.className = 'proteusWelcome';
        const image = new Image();
        image.src = window.proteusSign;
        image.alt = '';
        screen.append(style, image);
        // Outside of the body, which the web app and its add-ons watch and change
        document.documentElement.append(screen);
        return screen;
    };
    const close = (after = 0) => {
        const old = screen;
        screen = null;
        old?.classList.add('leaves');
        setTimeout(() => old?.remove(), after);
    };

    const greet = name => {
        const shown = open();
        shown.classList.remove('asks');
        shown.querySelector('form')?.remove();
        const message = document.createElement('p');
        message.setAttribute('role', 'status');
        message.textContent = greeting(name);
        shown.append(message);
        setTimeout(() => close(460), HOLD);
    };

    const ask = async () => {
        const shown = open();
        const form = document.createElement('form');
        form.innerHTML = '<label for="proteusName">What should Proteus call you?</label>'
            + '<input id="proteusName" maxlength="40" autocomplete="off" spellcheck="false">'
            + '<div><button type="button">Skip</button><button type="submit">Continue</button></div>'
            + '<small>You can change this in Client Settings</small>';
        const field = form.querySelector('input');
        const done = name => {
            settings().welcomeAsked = true;
            if (name) settings().welcomeName = name;
            greet(name);
        };
        form.addEventListener('submit', e => { e.preventDefault(); done(field.value.trim()); });
        form.querySelector('button').addEventListener('click', () => done(''));
        // The shortcuts of the web app must not see what is typed here
        for (const name of ['keydown', 'keyup', 'keypress']) shown.addEventListener(name, e => {
            e.stopPropagation();
            if (name === 'keydown' && e.key === 'Escape') done('');
        });
        shown.classList.add('asks');
        shown.append(form);
        field.focus();
        // The name of the account is a good first guess
        const user = await window.ApiClient?.getCurrentUser?.().catch(() => null);
        if (user?.Name && !field.value && form.isConnected) {
            field.value = user.Name;
            field.select();
        }
    };

    const start = async () => {
        sessionStorage.setItem(GREETED, '1');
        const { welcomeName: name, welcomeAsked: asked } = settings();
        if (name || asked || document.documentElement.classList.contains('layout-tv')) {
            greet(name);
        } else {
            open();
            await window.apiPromise;    // the answer has to be saved
            ask();
        }
    };

    window.proteusSign = 'data:image/svg+xml,' + encodeURIComponent(sign);
    if (!/^https?:$/.test(location.protocol) || window.top !== window) return;

    if (isWanted() && !sessionStorage.getItem(GREETED)) {
        // Lies ready below the start picture
        if (isSignedIn()) {
            if (document.documentElement) open();
            else document.addEventListener('readystatechange', () => { if (!sessionStorage.getItem(GREETED)) open(); }, { once: true });
        }
        const onPage = () => {
            if (isHome()) {
                document.removeEventListener('viewshow', onPage);
                start();
            } else {
                close();    // has to sign in first
            }
        };
        document.addEventListener('viewshow', onPage);
    }

    let hiddenSince = 0;
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) hiddenSince = Date.now();
        else if (hiddenSince && Date.now() - hiddenSince > AWAY && isWanted() && isHome() && isSignedIn() && !screen) start();
    });

    window.proteusWelcome = { greeting, start };
})();
