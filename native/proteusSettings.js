// The look of the window "Client Settings", and the way to it while nobody is signed in.
//
// The window is built in nativeshell.js. It can also be opened on the page that asks for the address of
// the server, where there is no style sheet of the web app. So everything it needs is in here.
(() => {
    const isStartPage = !/^https?:$/.test(location.protocol);
    const isGlass = () => window.jmpInfo.settings?.main?.glassLook !== false;
    const LINE = 'rgba(224, 232, 240, 0.09)';

    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`
.proteusSettings.proteusSettings {
    position: fixed; inset: 0; z-index: 1300; display: flex; align-items: center; justify-content: center;
    background: rgba(3, 5, 8, 0.62) !important; animation: proteusDim 0.18s ease;
    font-family: Geist, "Noto Sans", sans-serif; font-size: 15px; color: #dfe7ef;
}
@keyframes proteusDim { from { background: rgba(3, 5, 8, 0); } }
.proteusSettings.proteusSettings:not(#a) > .dialog.dialog {
    position: relative; inset: auto; display: flex; flex-direction: column; box-sizing: border-box; overflow: hidden;
    width: min(860px, 92vw) !important; height: min(860px, 88vh) !important; max-width: none; max-height: none; margin: 0 !important;
    border: 0; border-radius: 18px !important; background: #0b1016 !important; backdrop-filter: none !important;
    box-shadow: 0 30px 90px rgba(0, 0, 0, 0.6), inset 0 0 0 1px rgba(224, 232, 240, 0.11) !important;
    animation: proteusRises 0.24s cubic-bezier(0.2, 0, 0, 1);
}
@keyframes proteusRises { from { opacity: 0; transform: translateY(10px) scale(0.988); } }
.proteusSettings .formDialogHeader.formDialogHeader { position: static; flex: none; display: flex; align-items: center; height: auto; margin: 0; padding: 20px 30px 16px !important; background: none !important; box-shadow: inset 0 -1px ${LINE} !important; }
.proteusSettings .formDialogHeaderTitle.formDialogHeaderTitle { margin: 0 !important; padding: 0 !important; font-size: 19px !important; font-weight: 500; letter-spacing: -0.01em; color: #f4f8fb; }
.proteusSettings .formDialogContent.formDialogContent { flex: 1 1 auto; min-height: 0; margin: 0 !important; padding: 22px 30px 0 !important; overflow: hidden auto; box-sizing: border-box; }

/* Each group is one panel, each setting one line in it: what it is at the left, and its choice at the right */
.proteusSettings fieldset {
    display: block; box-sizing: border-box; width: 100% !important; max-width: none !important; min-width: 0; margin: 0 0 18px !important; padding: 2px 22px 8px !important;
    border-radius: 14px; background: rgba(178, 204, 232, 0.034); box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.07);
}
.proteusSettings fieldset > legend { float: left; box-sizing: border-box; width: 100%; margin: 0; padding: 15px 0 11px; }
.proteusSettings fieldset > legend + * { clear: both; }
.proteusSettings fieldset h2 { margin: 0 !important; font-size: 16.5px !important; font-weight: 500 !important; letter-spacing: 0; color: #f4f8fb; }
.proteusSettings fieldset h4 { margin: 6px 0 0 !important; font-size: 13.5px !important; font-weight: 400 !important; line-height: 1.5; color: rgba(206, 220, 234, 0.6); }
.proteusSettings fieldset > label.inputContainer {
    display: flex !important; flex-wrap: wrap; align-items: center; gap: 10px 9px; box-sizing: border-box; min-height: 50px; margin: 0 !important; padding: 8px 0 !important;
    box-shadow: inset 0 1px ${LINE}; color: #dfe7ef; cursor: pointer;
}
.proteusSettings label.inputContainer > label.inputLabel { margin: 0 !important; padding: 0 !important; font-size: 15px !important; color: inherit !important; cursor: pointer; }
.proteusSettings label.inputContainer > :is(select, input, textarea) { order: 3; margin: 0 0 0 auto !important; }
.proteusSettings label.inputContainer > textarea { flex: 1 1 100%; }

.proteusSettings :is(select, input[type="text"], textarea) {
    appearance: none; box-sizing: border-box; min-height: 38px; border: 0 !important; outline: 0 !important; border-radius: 99px !important; cursor: pointer;
    background: rgba(9, 13, 18, 0.5) !important; box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.18) !important;
    font: 400 14.5px/1.3 Geist, "Noto Sans", sans-serif; color: #eef3f8; transition: box-shadow 0.18s ease;
}
.proteusSettings :is(select, input[type="text"]) { width: min(300px, 46%); height: 38px; padding: 0 16px !important; }
.proteusSettings.proteusSettings.proteusSettings label select {
    padding-right: 38px !important; text-overflow: ellipsis;
    background: rgba(9, 13, 18, 0.5) url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="%23c6d2de" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10l5 5 5-5"/></svg>') right 12px center / 18px no-repeat !important;
}
.proteusSettings select > option { background: #0b1016; color: #eef3f8; }
.proteusSettings textarea:not(#a) { width: 100%; padding: 11px 16px !important; border-radius: 14px !important; font: 400 13.5px/1.5 "Geist Mono", ui-monospace, monospace; cursor: text; }
.proteusSettings input[type="text"] { cursor: text; }
.proteusSettings :is(select, input[type="text"], textarea):hover { box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.36) !important; }
.proteusSettings :is(select, input[type="text"], textarea):focus { box-shadow: inset 0 0 0 1.2px rgba(255, 255, 255, 0.74) !important; }
.proteusSettings input[type="checkbox"] {
    appearance: none; flex: none; position: relative; width: 38px !important; height: 22px !important; border-radius: 99px; cursor: pointer;
    background: rgba(255, 255, 255, 0.05); box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.2); transition: background-color 0.18s ease;
}
.proteusSettings input[type="checkbox"]::after {
    content: ""; position: absolute; left: 4px; top: 4px; width: 14px; height: 14px; border-radius: 50%; background: rgba(224, 232, 240, 0.7);
    transition: translate 0.2s cubic-bezier(0.2, 0, 0, 1), background-color 0.18s ease;
}
.proteusSettings label.inputContainer:hover > input[type="checkbox"] { box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.44); }
.proteusSettings input[type="checkbox"]:checked { background: #dfe7ef; box-shadow: none; }
.proteusSettings input[type="checkbox"]:checked::after { translate: 16px; background: #0f151c; }
.proteusSettings input[type="checkbox"]:focus-visible { outline: 1.5px solid rgba(255, 255, 255, 0.8); outline-offset: 2px; }

/* What a setting does: next to its name, for as long as the pointer is on the sign */
.proteusSettings .tooltip { position: relative; display: inline-flex; order: 1; margin: 0; font-size: 0; cursor: help; }
.proteusSettings .tooltip > .material-icons {
    display: grid; place-items: center; width: 17px; height: 17px; border-radius: 50%; font: 500 0/1 Geist, sans-serif !important;
    box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.26); color: rgba(224, 232, 240, 0.62);
}
.proteusSettings .tooltip > .material-icons::before { content: "?" !important; display: block; width: auto; height: auto; background: none; mask: none; font-size: 11px; }
.proteusSettings .tooltip:hover > .material-icons { color: #fff; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.6); }
.proteusSettings .tooltip-text {
    position: absolute; left: 26px; top: 50%; z-index: 5; box-sizing: border-box; width: max-content; max-width: min(360px, 40vw); padding: 10px 14px; border-radius: 10px;
    background: #141b23; box-shadow: 0 12px 34px rgba(0, 0, 0, 0.5), inset 0 0 0 1px rgba(224, 232, 240, 0.13); color: #dfe7ef;
    font: 400 13px/1.5 Geist, "Noto Sans", sans-serif; text-align: left; opacity: 0; visibility: hidden; translate: -4px -50%; pointer-events: none;
    transition: opacity 0.14s ease, translate 0.18s cubic-bezier(0.2, 0, 0, 1), visibility 0s 0.14s;
}
.proteusSettings .tooltip:hover > .tooltip-text { opacity: 1; visibility: visible; translate: 0 -50%; transition-delay: 0s; }

.proteusSettings button {
    display: inline-flex; align-items: center; justify-content: center; gap: 9px; box-sizing: border-box; position: relative; width: auto; min-width: 0; height: 38px; margin: 0; padding: 0 19px !important;
    border: 0 !important; border-radius: 99px !important; outline: 0; font: 400 14.5px/1 Geist, "Noto Sans", sans-serif !important; color: #eef3f8; cursor: pointer; text-transform: none; white-space: nowrap;
}
.proteusSettings fieldset > button { clear: both; margin: 6px 0 12px !important; max-width: none !important; }
.proteusSettings:not(#a) .formDialogFooter.formDialogFooter {
    position: sticky; inset: auto 0 -1px; z-index: 3; display: flex; justify-content: flex-end; width: auto; margin: 0 -30px; padding: 14px 30px !important; background: #0b1016 !important; box-shadow: inset 0 1px ${LINE} !important;
}
.proteusSettings .formDialogFooter > button { min-width: 112px; margin: 0 !important; }

/* The card at the top */
.proteusSettings .proteusAbout.proteusAbout { width: 100%; max-width: none; margin: 0 0 18px; padding: 16px 20px; border-radius: 14px; background: rgba(178, 204, 232, 0.034); box-shadow: inset 0 0 0 1px rgba(224, 232, 240, 0.07); box-sizing: border-box; }

/* Without anybody signed in: two words at the lower edge */
.proteusFooter { position: fixed; left: 0; right: 0; bottom: 26px; z-index: 2; display: flex; justify-content: center; gap: 30px; }
.proteusFooter > button {
    position: relative; isolation: isolate; width: auto !important; min-height: 0 !important; margin: 0; padding: 8px 4px; border: 0; outline: 0; background: none !important; box-shadow: none !important;
    font: 400 14px/1 Geist, "Noto Sans", sans-serif; color: rgba(214, 226, 238, 0.6); cursor: pointer; white-space: nowrap;
    -webkit-text-stroke: 0.35px transparent; transition: color 0.24s ease, scale 0.3s cubic-bezier(0.2, 0, 0, 1), -webkit-text-stroke-color 0.24s ease;
}
.proteusFooter > button::before { content: ""; position: absolute; inset: -14px -30px; z-index: -1; background: radial-gradient(closest-side, rgba(232, 240, 248, 0.3), rgba(232, 240, 248, 0.1) 52%, transparent); opacity: 0; transition: opacity 0.3s ease; }
.proteusFooter > button:is(:hover, :focus-visible) { color: #fff; scale: 1.05; -webkit-text-stroke-color: currentColor; }
.proteusFooter > button:is(:hover, :focus-visible)::before { opacity: 1; }
.proteusFooter > button:disabled { cursor: default; }
@media (prefers-reduced-motion: reduce) { .proteusSettings, .proteusSettings *, .proteusFooter * { animation: none !important; transition: none !important; } }
`);
    const apply = () => {
        const others = document.adoptedStyleSheets.filter(s => s !== sheet);
        document.adoptedStyleSheets = isStartPage || isGlass() ? [...others, sheet] : others;
    };
    apply();
    window.jmpInfo.settingsUpdate?.push(section => { if (section === 'main') apply(); });

    // Settings, and looking for an update
    const LOOK = 'Check for Updates';
    window.proteusFooter = place => {
        if (place.querySelector('.proteusFooter')) return;
        const footer = document.createElement('footer');
        footer.className = 'proteusFooter';
        const button = (text, action) => {
            const one = Object.assign(document.createElement('button'), { type: 'button', textContent: text });
            one.addEventListener('click', action);
            footer.append(one);
            return one;
        };
        button('Settings', () => window.NativeShell.openClientSettings());
        place.append(footer);
        window.apiPromise.then(({ update }) => {
            if (!update || !footer.isConnected) return;
            let isAsked = false, isReady = false, calms = 0;
            const look = button(LOOK, () => {
                if (isReady) return update.restart();
                isAsked = true;
                update.check();
            });
            const show = ({ state, version, percent }) => {
                if (!footer.isConnected) return update.statusChanged.disconnect(show);
                clearTimeout(calms);
                const isBusy = state === 'checking' || state === 'loading';
                isReady = state === 'ready';
                look.hidden = state === 'off';
                look.disabled = isBusy;
                look.textContent = isReady ? `Restart for ${(version || 'the update').replace(/^v/, '')}` : state === 'loading' ? `Loading ${(version || '').replace(/^v/, '')}${percent > 0 ? ` ${percent} %` : ''}`
                    : isBusy ? 'Looking for updates' : state === 'failed' && isAsked ? 'The update did not work' : isAsked ? 'Up to date' : LOOK;
                if (isBusy || isReady || !isAsked) return;
                calms = setTimeout(() => { isAsked = false; look.textContent = LOOK; }, 4000);
            };
            update.statusChanged.connect(show);
            update.status(show);
        });
    };
    if (isStartPage) document.addEventListener('DOMContentLoaded', () => { if (document.getElementById('connect-form')) window.proteusFooter(document.body); });
    else document.addEventListener('viewshow', e => { if (isGlass() && e.target.matches?.('#loginPage, #selectServerPage')) window.proteusFooter(e.target); });
})();
