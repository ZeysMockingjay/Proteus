// The welcome screen: after signing in, a short greeting that fits the time of day.
//
// After a start, the window itself shows it, while the page is still loading (webview.qml). So it
// takes no time from anybody. Here it is for everything else: right after signing in, and when
// Proteus wakes up after hours. Only transform and opacity move, which the graphics chip does alone.
//
// The first time, it asks for a name. This and the switch are in Client Settings. The menu of the
// user opens the same screen at any time. Then it stays until a click or a key.
(() => {
    const GREETED = 'proteusGreeted';
    const READ = 650;                    // the message stays at least this long, in ms,
    const LONGEST = 6000;                // and otherwise until the home page is behind it
    const AWAY = 3 * 60 * 60 * 1000;     // after this long asleep, it greets again
    // Written by proteus/logo.py
    const sign = '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="-24 -33 288 288" fill="none" stroke-linecap="round" stroke-linejoin="round"><defs><linearGradient id="sheen" gradientUnits="userSpaceOnUse" x1="120" y1="40" x2="120" y2="130"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><radialGradient id="gather" gradientUnits="userSpaceOnUse" cx="128" cy="182" r="46"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset=".45" stop-color="#e6f0fb" stop-opacity=".22"/><stop offset="1" stop-color="#dbe8f6" stop-opacity="0"/></radialGradient><filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="11"/></filter></defs><g filter="url(#glow)" opacity=".3"><path d="M120.00 8C126.10 30 163.92 118 176.12 152L141.96 146C135.86 118 123.66 64 120.00 48Z" fill="#8895a4"/><path d="M176.12 152C161.48 160 137.08 170 120.00 214L120.00 186C126.10 164 135.86 152 141.96 146Z" fill="#5c6e83"/><path d="M120.00 48C123.66 64 135.86 118 141.96 146L120.00 140Z" fill="#a6afbb"/><path d="M120.00 140L141.96 146C135.86 152 126.10 164 120.00 186Z" fill="#8c98a7"/><path d="M120.00 8C113.90 30 76.08 118 63.88 152L98.04 146C104.14 118 116.34 64 120.00 48Z" fill="#c4cbd2"/><path d="M63.88 152C78.52 160 102.92 170 120.00 214L120.00 186C113.90 164 104.14 152 98.04 146Z" fill="#7d8b9c"/><path d="M120.00 48C116.34 64 104.14 118 98.04 146L120.00 140Z" fill="#eff1f3"/><path d="M120.00 140L98.04 146C104.14 152 113.90 164 120.00 186Z" fill="#9ba6b3"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#gather)"/><path d="M120.00 8L120.00 48M176.12 152L141.96 146L120.00 140M120.00 48C123.66 64 135.86 118 141.96 146C135.86 152 126.10 164 120.00 186M120.00 8L120.00 48M63.88 152L98.04 146L120.00 140M120.00 48C116.34 64 104.14 118 98.04 146C104.14 152 113.90 164 120.00 186M120.00 48L120.00 186L120.00 214" stroke="#fff" stroke-opacity=".34" stroke-width="1.1"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#sheen)"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" stroke="#fff" stroke-opacity=".9" stroke-width="2.4"/></g><path d="M120.00 8C126.10 30 163.92 118 176.12 152L141.96 146C135.86 118 123.66 64 120.00 48Z" fill="#8895a4"/><path d="M176.12 152C161.48 160 137.08 170 120.00 214L120.00 186C126.10 164 135.86 152 141.96 146Z" fill="#5c6e83"/><path d="M120.00 48C123.66 64 135.86 118 141.96 146L120.00 140Z" fill="#a6afbb"/><path d="M120.00 140L141.96 146C135.86 152 126.10 164 120.00 186Z" fill="#8c98a7"/><path d="M120.00 8C113.90 30 76.08 118 63.88 152L98.04 146C104.14 118 116.34 64 120.00 48Z" fill="#c4cbd2"/><path d="M63.88 152C78.52 160 102.92 170 120.00 214L120.00 186C113.90 164 104.14 152 98.04 146Z" fill="#7d8b9c"/><path d="M120.00 48C116.34 64 104.14 118 98.04 146L120.00 140Z" fill="#eff1f3"/><path d="M120.00 140L98.04 146C104.14 152 113.90 164 120.00 186Z" fill="#9ba6b3"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#gather)"/><path d="M120.00 8L120.00 48M176.12 152L141.96 146L120.00 140M120.00 48C123.66 64 135.86 118 141.96 146C135.86 152 126.10 164 120.00 186M120.00 8L120.00 48M63.88 152L98.04 146L120.00 140M120.00 48C116.34 64 104.14 118 98.04 146C104.14 152 113.90 164 120.00 186M120.00 48L120.00 186L120.00 214" stroke="#fff" stroke-opacity=".34" stroke-width="1.1"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#sheen)"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" stroke="#fff" stroke-opacity=".9" stroke-width="2.4"/></svg>';

    const greeting = window.proteusGreeting;
    const settings = () => window.jmpInfo.settings?.main ?? {};
    // After an update, Proteus goes straight back to where it was (proteusUpdate.js)
    const isWanted = () => settings().welcome !== false && !window.proteusReturns;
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
.proteusWelcome:is(.asks, .stays) { pointer-events: auto; }
.proteusWelcome.stays { animation: proteusAppear 0.24s ease-out; }
html:has(> .proteusWelcome.stays)::-webkit-scrollbar-thumb { background: transparent !important; }
.proteusWelcome.leaves { opacity: 0; }
/* The same place and size as in the start picture, so that only the word below it changes */
.proteusWelcome > span { position: absolute; left: 50%; top: 50%; width: 238.2px; height: 206px; margin: -103px 0 0 -119.1px; transition: transform 0.42s cubic-bezier(0.5, 0, 0.75, 0); }
.proteusWelcome > span > img { display: block; width: 100%; height: 100%; }
.proteusWelcome.leaves > span { transform: translateY(-34px); }
.proteusWelcome > :is(p, form) { position: absolute; left: 0; right: 0; top: calc(50% + 74px); width: auto; max-width: none; margin: 0; will-change: transform, opacity; }
.proteusWelcome > p {
    padding: 0 24px 0.14em; font-size: clamp(30px, 3.1vw, 54px); font-weight: 500; letter-spacing: -0.022em; line-height: 1.15;
    color: #f1f4f8;
    animation: proteusRise 0.46s 0.08s cubic-bezier(0.16, 1, 0.3, 1) both;
}
.proteusWelcome.leaves > :is(p, form) { animation: proteusFly 0.4s cubic-bezier(0.5, 0, 0.75, 0) both; }
.proteusWelcome > form { display: flex; flex-direction: column; align-items: center; gap: 18px; animation: proteusRise 0.5s 0.12s cubic-bezier(0.16, 1, 0.3, 1) both; }
.proteusWelcome label { font-size: 22px; font-weight: 500; letter-spacing: -0.012em; }
.proteusWelcome input {
    box-sizing: border-box; width: min(340px, 80vw); height: 46px; padding: 0 20px; border: 0; border-radius: 8px; outline: 0;
    background: rgba(255, 255, 255, 0.035); color: #fff; font: 500 17px Geist, "Noto Sans", sans-serif; text-align: center;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.12);
}
.proteusWelcome input:focus { box-shadow: inset 0 0 0 1px rgba(214, 226, 238, 0.7), 0 0 0 3px rgba(200, 214, 228, 0.14); }
.proteusWelcome input::selection { background: rgba(200, 216, 232, 0.35); }
.proteusWelcome div { display: flex; gap: 10px; }
.proteusWelcome button {
    height: 40px; padding: 0 22px; border: 0; border-radius: 8px; cursor: pointer; font: 500 15px Geist, "Noto Sans", sans-serif;
    background: rgba(255, 255, 255, 0.06); color: #f1f4f8; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.075);
}
.proteusWelcome button:is(:hover, :focus-visible) { background: rgba(255, 255, 255, 0.14); outline: 0; }
.proteusWelcome button[type=submit] { background: #e9eef3; color: #11151a; }
.proteusWelcome button[type=submit]:is(:hover, :focus-visible) { background: #fff; }
.proteusWelcome small { font-size: 13px; opacity: 0.5; }
@keyframes proteusAppear { from { opacity: 0; } }
@keyframes proteusRise { from { opacity: 0; transform: translateY(44px) scale(0.985); } }
@keyframes proteusFly { to { opacity: 0; transform: translateY(-84px) scale(0.99); } }
@media (prefers-reduced-motion: reduce) {
    .proteusWelcome > :is(p, form), .proteusWelcome.leaves > :is(p, form) { animation-name: none; }
    .proteusWelcome.leaves > span { transform: none; }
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
        image.src = 'data:image/svg+xml,' + encodeURIComponent(sign.replace('viewBox="-24 -33 288 288"', 'viewBox="-80 -24 400 346"').replace(/ (width|height)="512"/g, ''));
        image.alt = '';
        const logo = document.createElement('span');
        logo.append(image);
        screen.append(style, logo);
        // Outside of the body, which the web app and its add-ons watch and change
        document.documentElement.append(screen);
        return screen;
    };
    // The light of the login page. Preparing it takes a moment, so the message starts to move first.
    let removeLight = null;
    const lightUp = () => setTimeout(() => {
        const logo = screen?.querySelector('span');
        if (logo && !removeLight) removeLight = window.proteusFog(logo);
    }, 120);
    const close = (after = 0) => {
        const old = screen;
        screen = null;
        const remove = removeLight;
        removeLight = null;
        setTimeout(() => remove?.(), after);
        old?.classList.add('leaves');
        setTimeout(() => old?.remove(), after);
    };

    const say = name => {
        const shown = open();
        shown.classList.remove('asks');
        shown.querySelector('form')?.remove();
        const message = document.createElement('p');
        message.setAttribute('role', 'status');
        message.textContent = greeting(name);
        shown.append(message);
        lightUp();
        return shown;
    };
    const greet = name => {
        say(name);
        const since = performance.now();
        const look = () => {
            const passed = performance.now() - since;
            if (passed < LONGEST && (passed < READ || isHome() && !document.querySelector('.proteusHome, .page:not(.hide) .verticalSection .card'))) setTimeout(look, 50);
            else close(460);
        };
        look();
    };
    // Whoever asks for the screen may look at it for as long as they like
    const show = () => {
        if (screen) return;
        const shown = say(settings().welcomeName);
        shown.classList.add('stays');
        const leave = e => {
            // Taking a picture of the window is no reason to go
            if (e.type === 'keydown' && /^(Control|Shift|Alt|Meta|PrintScreen|F11)$/.test(e.key)) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            removeEventListener('keydown', leave, true);
            shown.removeEventListener('click', leave);
            close(460);
        };
        addEventListener('keydown', leave, true);
        shown.addEventListener('click', leave);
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
        lightUp();
        // The name of the account is a good first guess
        const user = await window.ApiClient?.getCurrentUser?.().catch(() => null);
        if (user?.Name && !field.value && form.isConnected) {
            field.value = user.Name;
            field.select();
        }
    };

    // Straight to the program: this early, the settings of the page are not connected to it yet
    const windowGreets = yes => {
        if (!!settings().greetsAtStart !== yes) window.apiPromise.then(api => api.settings.setValue('main', 'greetsAtStart', yes));
    };

    const start = async () => {
        sessionStorage.setItem(GREETED, '1');
        const { welcomeName: name, welcomeAsked: asked } = settings();
        // The next time, the window can greet. It does not know by itself whether somebody is signed in.
        windowGreets(true);
        if (name || asked || document.documentElement.classList.contains('layout-tv')) {
            greet(name);
        } else {
            open();
            await window.apiPromise;    // the answer has to be saved
            ask();
        }
    };

    if (!/^https?:$/.test(location.protocol) || window.top !== window) return;

    if (isWanted() && !sessionStorage.getItem(GREETED) && settings().greetsAtStart && isSignedIn()) {
        sessionStorage.setItem(GREETED, '1');       // the window has done it
    } else if (isWanted() && !sessionStorage.getItem(GREETED)) {
        // Lies ready below the start picture
        if (isSignedIn()) {
            if (document.documentElement) open();
            else document.addEventListener('readystatechange', () => { if (!sessionStorage.getItem(GREETED)) open(); }, { once: true });
        }
        const onPage = () => {
            if (isHome()) {
                for (const name of ['viewshow', 'proteushome']) document.removeEventListener(name, onPage);
                start();
            } else {
                close();    // has to sign in first
                if (!isSignedIn()) windowGreets(false);
            }
        };
        // The second one: the copy of the home page is there already (see proteusHome.js)
        for (const name of ['viewshow', 'proteushome']) document.addEventListener(name, onPage);
    }

    let hiddenSince = 0;
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) hiddenSince = Date.now();
        else if (hiddenSince && Date.now() - hiddenSince > AWAY && isWanted() && isHome() && isSignedIn() && !screen) start();
    });

    // In the menu of the user, below the settings of this app
    const addEntry = (tries = 20) => {
        const list = document.querySelector('#app-user-menu .MuiMenu-list');
        const above = list?.querySelector('[data-testid="AppSettingsAltIcon"]')?.closest('[role="menuitem"]');
        if (!above) return tries && requestAnimationFrame(() => addEntry(tries - 1));
        if (list.querySelector('.proteusEntry')) return;
        const entry = above.cloneNode(true);
        entry.classList.add('proteusEntry');
        entry.classList.remove('Mui-focusVisible');
        entry.tabIndex = -1;
        entry.querySelector('svg').innerHTML = '<path d="M12 3c.5 2.2 3.6 9.5 4.6 12.3C15.4 16 13.4 17 12 21c-1.4-4-3.4-5-4.6-5.7C8.4 12.5 11.5 5.2 12 3zM7.4 15.3l3-.5L12 7l1.6 7.8 3 .5M10.4 14.8 12 18.5l1.6-3.7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>';
        entry.querySelector('svg').removeAttribute('data-testid');
        entry.querySelector('.MuiListItemText-primary').textContent = 'Welcome Screen';
        entry.addEventListener('click', () => {
            document.querySelector('#app-user-menu .MuiBackdrop-root')?.click();
            show();
        });
        entry.addEventListener('keydown', e => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            e.stopPropagation();
            entry.click();
        });
        above.after(entry);
    };
    document.addEventListener('click', e => { if (e.target.closest?.('[aria-controls="app-user-menu"]')) addEntry(); });

    window.proteusWelcome = { greeting, start, show };
})();
