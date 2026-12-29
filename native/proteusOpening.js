// The screen between "Play" and the first picture of a film.
//
// The web app keeps the page it came from and turns a wheel on top of it. Here the page makes way at once
// for the picture of the film, its title, and one fine line with a light that runs along it. When the first
// picture of the film is there, all of it fades away.
(() => {
    const isOn = () => window.jmpInfo.settings?.main?.glassLook !== false;
    const VIDEO = new Set(['Movie', 'Series', 'Season', 'Episode', 'Video', 'MusicVideo', 'Trailer', 'Recording', 'BoxSet', 'TvChannel', 'Program']);
    const TOO_LONG = 45000;     // then the web app shows whatever it has to say

    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`
.proteusOpening {
    position: fixed;
    inset: 0;
    z-index: 1050;
    overflow: hidden;
    background: #070a0e;
    color: #eef3f8;
    animation: proteusOpens 0.14s linear;
    transition: opacity 0.24s linear;
}
.proteusOpening.leaves { opacity: 0; pointer-events: none; }
.proteusOpening > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity 0.32s linear; }
.proteusOpening > img.there { opacity: 0.66; }
.proteusOpening::after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(0deg, rgba(7, 10, 14, 0.95), rgba(7, 10, 14, 0.74) 20%, rgba(7, 10, 14, 0.34) 46%, rgba(7, 10, 14, 0.12) 70%, rgba(7, 10, 14, 0.36));
}
.proteusOpening > div { position: absolute; left: 3.4vw; right: 3.4vw; bottom: 6.5vh; z-index: 1; }
.proteusOpening p { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.proteusOpening .title { max-width: 80vw; font-size: clamp(30px, 4vw, 70px); font-weight: 300; line-height: 1.16; letter-spacing: -0.018em; }
.proteusOpening .part { min-height: 24px; margin-top: 6px; font-size: 16px; line-height: 24px; color: rgba(224, 230, 236, 0.72); }
.proteusOpening .way { position: relative; height: 1.5px; margin-top: 24px; overflow: hidden; border-radius: 1px; background: rgba(224, 230, 236, 0.26); }
.proteusOpening .way::after {
    content: "";
    position: absolute;
    inset: 0 auto 0 0;
    width: 22%;
    background: linear-gradient(90deg, rgba(255, 255, 255, 0), #fff 50%, rgba(255, 255, 255, 0));
    animation: proteusOnTheWay 1.4s cubic-bezier(0.5, 0, 0.5, 1) infinite alternate;
}
.proteusOpening .below { display: flex; align-items: center; justify-content: space-between; height: 38px; margin-top: 16px; font-size: 14px; color: rgba(224, 230, 236, 0.6); }
.proteusOpening .below > span { opacity: 0; transition: opacity 0.3s linear; }
.proteusOpening.slow .below > span { opacity: 1; }
.proteusOpening button {
    height: 34px;
    margin: 0;
    padding: 0 17px;
    border: 0;
    border-radius: 99px;
    outline: 0;
    background: none;
    box-shadow: inset 0 0 0 1px rgba(224, 230, 236, 0.24);
    font: inherit;
    line-height: 1;
    color: rgba(224, 230, 236, 0.84);
    cursor: pointer;
}
.proteusOpening button:is(:hover, :focus-visible) { box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.72); color: #fff; }
@keyframes proteusOpens { from { opacity: 0; } }
@keyframes proteusOnTheWay { from { transform: translateX(-60%); } to { transform: translateX(415%); } }
html.proteusIsOpening :is(.docspinner, .mdlSpinner, .mdl-spinner) { visibility: hidden !important; }
html.proteusIsOpening :is(.MuiAppBar-root, .skinHeader):not(.osdHeader) { opacity: 0 !important; pointer-events: none !important; }
@media (prefers-reduced-motion: reduce) { .proteusOpening .way::after { animation-duration: 5s; } }
`);

    let box = null, turn = 0, settled = 0, shown = 0, stops = 0, timers = [];
    const hide = () => {
        timers.forEach(clearTimeout);
        timers = [];
        const old = box;
        if (!old) return;
        box = null;
        document.documentElement.classList.remove('proteusIsOpening');
        old.classList.add('leaves');
        setTimeout(() => old.remove(), 280);
    };
    const stop = () => {
        const playback = window.proteusPlayback, player = playback?._currentPlayer;
        // Without a player yet, it is ended as soon as it begins
        if (player && settled === turn) playback.stop(player);
        else stops = turn;
        hide();
    };
    const show = () => {
        shown = turn;
        if (box) return;
        if (!document.adoptedStyleSheets.includes(sheet)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
        box = document.createElement('section');
        box.className = 'proteusOpening';
        box.setAttribute('role', 'status');
        box.innerHTML = '<img alt=""><div><p class="title"></p><p class="part"></p><div class="way"></div><div class="below"><span>Still waiting for your server</span><button type="button">Cancel</button></div></div>';
        box.querySelector('button').addEventListener('click', stop);
        document.body.append(box);
        document.documentElement.classList.add('proteusIsOpening');
        const mine = box;
        timers = [setTimeout(() => mine.classList.add('slow'), 8000), setTimeout(hide, TOO_LONG)];
    };
    const tell = item => {
        if (!box) return;
        const at = item.IndexNumber != null ? `${item.ParentIndexNumber != null ? `S${item.ParentIndexNumber}:` : ''}E${item.IndexNumber}` : '';
        box.querySelector('.title').textContent = item.SeriesName || item.Name || '';
        box.querySelector('.part').textContent = item.SeriesName ? [at, item.Name].filter(Boolean).join('   ') : item.ProductionYear || '';
        // The same picture as on the page of the film, so it is often there already
        const address = window.proteusStage?.pictureOf?.(item);
        if (!address) return;
        const image = box.querySelector('img');
        image.fetchPriority = 'low';
        image.addEventListener('load', () => image.decode().catch(() => null).then(() => image.classList.add('there')), { once: true });
        image.src = address;
    };

    // The player tells when the film is there, or that it will not come
    let isConnected = false;
    const connect = () => {
        const player = window.api?.player;
        if (isConnected || !player?.playing) return;
        isConnected = true;
        player.playing.connect(() => {
            if (stops && stops === turn) {
                stops = 0;
                const playback = window.proteusPlayback;
                if (playback?._currentPlayer) playback.stop(playback._currentPlayer);
            }
            turn++;
            hide();
        });
        player.error.connect(hide);
        // (these can also belong to the film before)
        for (const name of ['stopped', 'canceled', 'finished']) player[name]?.connect(() => { if (settled === turn) hide(); });
    };

    const begin = options => {
        const player = window.proteusPlayback?._currentPlayer;
        const id = options?.items?.[0]?.Id ?? options?.ids?.[0];
        // (a film on another device doesn't open here)
        if (!isOn() || !id || player && !player.isLocalPlayer) return 0;
        connect();
        if (!isConnected) return 0;
        const mine = ++turn, given = options.items?.[0];
        const type = given?.Type ?? document.querySelector(`[data-id="${CSS.escape(id)}"][data-type]`)?.dataset.type;
        if (type && !VIDEO.has(type)) return 0;
        if (type) show();
        Promise.resolve(given?.Name ? given : ApiClient.getItem(ApiClient.getCurrentUserId(), id)).then(item => {
            if (mine !== turn) return;
            if (!VIDEO.has(item.Type)) return hide();
            if (shown !== mine) show();
            tell(item);
        }).catch(() => null);
        return mine;
    };
    const wrap = playback => {
        const { play } = playback;
        if (typeof play !== 'function' || play.isProteus) return;
        playback.play = function (options) {
            let mine = 0;
            try { mine = begin(options); } catch (e) { console.warn('proteusOpening:', e); }
            const result = play.apply(this, arguments);
            if (mine) Promise.resolve(result).then(() => { settled = mine; }, () => { if (mine === turn) hide(); });
            return result;
        };
        playback.play.isProteus = true;
    };

    // inputPlugin.js gets it from the web app
    let playback = window.proteusPlayback;
    if (playback) wrap(playback);
    Object.defineProperty(window, 'proteusPlayback', {
        configurable: true,
        get: () => playback,
        set: value => {
            playback = value;
            try { if (value) wrap(value); } catch (e) { console.warn('proteusOpening:', e); }
        }
    });
    // Back to another page before the film came
    document.addEventListener('viewshow', e => { if (box && settled === turn && e.target.id !== 'videoOsdPage') hide(); });
})();
