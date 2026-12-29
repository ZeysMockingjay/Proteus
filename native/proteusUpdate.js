// A small message when a new version is ready. Its button restarts Proteus, and brings back the
// film at the same place, or the page that was open. (UpdateComponent finds and loads the version.)
(() => {
    const KEY = 'proteusReturn';
    const SHOWN = 9000;
    const AGAIN = 6 * 60 * 60 * 1000;
    const wait = ms => new Promise(done => setTimeout(done, ms));

    // ---- The message ----

    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`
.proteusNews {
    position: fixed; top: 84px; right: 26px; z-index: 1400; display: flex; align-items: center; gap: 20px; overflow: hidden;
    padding: 11px 12px 12px 20px; border-radius: 10px; background: rgba(11, 15, 20, 0.92); box-shadow: inset 0 0 0 1px rgba(214, 228, 242, 0.12);
    color: #eef3f8; font-family: Geist, "Noto Sans", sans-serif; font-size: 15px; opacity: 0; transform: translateY(-10px);
    transition: opacity 0.25s ease, transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.proteusNews.shown { opacity: 1; transform: none; }
.proteusNews button { margin: 0 !important; padding: 0.5em 1.2em; font-size: 14px; cursor: pointer; }
.proteusNews i { position: absolute; left: 0; right: 0; bottom: 0; height: 1.5px; background: rgba(214, 230, 246, 0.6); transform-origin: left; animation: proteusNews ${SHOWN}ms linear forwards; }
.proteusNews:is(:hover, :focus-within) i { animation-play-state: paused; }
@keyframes proteusNews { to { transform: scaleX(0); } }`);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

    let news = null;
    const hide = () => {
        const old = news;
        news = null;
        old?.classList.remove('shown');
        setTimeout(() => old?.remove(), 350);
    };
    const tell = (update, version) => {
        hide();
        news = document.createElement('div');
        news.className = 'proteusNews';
        news.setAttribute('role', 'status');
        const text = document.createElement('span');
        text.textContent = version ? `Proteus ${version.replace(/^v/, '')} is ready` : 'A new version is ready';
        const button = Object.assign(document.createElement('button'), { type: 'button', className: 'raised emby-button', textContent: 'Restart' });
        button.addEventListener('click', () => { button.disabled = true; restart(update); });
        const line = document.createElement('i');
        line.addEventListener('animationend', hide);
        news.append(text, button, line);
        // Not a click on the film behind it, which would pause
        for (const type of ['click', 'dblclick', 'pointerdown', 'mousedown']) news.addEventListener(type, e => e.stopPropagation());
        document.body.append(news);
        requestAnimationFrame(() => requestAnimationFrame(() => news?.classList.add('shown')));
    };

    // ---- Leaving and coming back ----

    const place = () => {
        const here = { time: Date.now(), page: location.hash };
        const playback = window.proteusPlayback;
        const player = playback?._currentPlayer;
        if (player && playback.isPlaying(player)) {
            const { NowPlayingItem: item, PlayState: state } = playback.getPlayerState(player);
            if (item?.Id) {
                const queue = (playback._playQueueManager?.getPlaylist() || []).map(x => x.Id).filter(Boolean);
                here.film = {
                    id: item.Id, server: item.ServerId, ticks: Math.max(0, Math.round(state.PositionTicks || 0)), paused: !!state.IsPaused,
                    source: state.MediaSourceId, audio: state.AudioStreamIndex, subtitle: state.SubtitleStreamIndex,
                    // Jellyfin finds the next episodes by itself
                    queue: item.Type === 'Episode' || queue.length > 200 ? [] : queue
                };
            }
        }
        return here;
    };
    const restart = async update => {
        const here = place();
        localStorage.setItem(KEY, JSON.stringify(here));
        // The server gets the position before everything closes
        if (here.film) {
            try { await Promise.race([window.proteusPlayback.stop(window.proteusPlayback._currentPlayer), wait(600)]); } catch { /* restart anyway */ }
            await wait(250);
        }
        update.restart();
    };
    window.proteusRestart = restart;

    const kept = (() => {
        try {
            const here = JSON.parse(localStorage.getItem(KEY));
            localStorage.removeItem(KEY);
            return here && Date.now() - here.time < 10 * 60 * 1000 ? here : null;
        } catch { return null; }
    })();
    // The greeting would only be in the way
    window.proteusReturns = !!kept;

    const comeBack = async ({ film, page }) => {
        const ready = () => window.proteusPlayback && window.Emby?.Page && window.ApiClient?.getCurrentUserId?.() && window.ApiClient.accessToken?.();
        for (let i = 0; i < 600 && !ready(); i++) await wait(50);
        if (!ready()) return;
        if (!film) {
            if (page && !/^#\/?(home|login|selectserver|$)/i.test(page)) window.Emby.Page.show(page.slice(1));
            return;
        }
        const playback = window.proteusPlayback;
        const options = {
            serverId: film.server, fullscreen: true, startPositionTicks: film.ticks,
            mediaSourceId: film.source, audioStreamIndex: film.audio, subtitleStreamIndex: film.subtitle
        };
        if (film.queue.length > 1) {
            const { Items: found } = await window.ApiClient.getItems(window.ApiClient.getCurrentUserId(), { Ids: film.queue.join(','), Fields: 'Chapters,Trickplay' });
            const items = film.queue.map(id => found.find(x => x.Id === id)).filter(Boolean);
            await playback.play({ ...options, items, startIndex: Math.max(0, items.findIndex(x => x.Id === film.id)) });
        } else await playback.play({ ...options, ids: [film.id] });
        if (film.paused) {
            // Only once the picture is there: a film that is paused earlier stays at its beginning
            const at = () => playback.isPlaying() ? playback.getPlayerState().PlayState.PositionTicks || 0 : 0;
            for (let i = 0; i < 600 && at() <= Math.max(0, film.ticks - 5e7); i++) await wait(50);
            const first = at();
            for (let i = 0; i < 40 && at() === first; i++) await wait(50);
            playback.pause();
        }
    };
    if (kept) comeBack(kept).catch(error => console.warn('Could not go back to the place before the restart', error));

    // ---- Is there a new version? ----

    // A film that is paused, or music, doesn't count
    const isWatching = () => {
        const playback = window.proteusPlayback;
        const player = playback?._currentPlayer;
        return !!player && !!playback.isPlayingVideo(player) && !playback.paused(player);
    };

    window.apiPromise?.then(({ update }) => {
        if (!update) return;
        let timer = 0;
        let later = 0;
        const look = ({ state, version }) => {
            clearInterval(timer);
            clearTimeout(later);
            if (state !== 'ready') return;
            const show = () => {
                clearTimeout(later);
                if (window.jmpInfo?.settings?.main?.quietFilms !== false && isWatching()) later = setTimeout(show, 1500);
                else if (document.visibilityState === 'visible') tell(update, version);
                else document.addEventListener('visibilitychange', show, { once: true });
            };
            show();
            timer = setInterval(show, AGAIN);
        };
        update.statusChanged.connect(look);
        update.status(look);
    });
})();
