// Tells the other scripts when the web app goes to another page.
//
// A click on a link changes the address with history.pushState(), and the browser reports that to nobody:
// "hashchange" and "popstate" only come for the way back, or when a script sets the address. Whatever
// has to happen as soon as somebody goes on listens to "proteusway" instead. It comes for each of these
// ways, once, before the web app starts to build the page.
(() => {
    if (window !== window.top) return;
    if (/^https?:$/.test(location.protocol)) console.warn('proteus:page');       // read by webview.qml: the server has answered
    let before = location.hash;
    const pageOf = hash => hash.replace(/^#[/]?/, '').split('?')[0];
    const idOf = hash => /[?&](?:id|topParentId|parentId)=([0-9a-f-]+)/i.exec(hash)?.[1];
    const tell = isLink => {
        const from = before, to = location.hash;
        if (from === to) return;
        before = to;
        // Sorting a list or typing into the search changes the address too, but the page stays
        const isNew = pageOf(from) !== pageOf(to) || idOf(from) !== idOf(to);
        window.dispatchEvent(new CustomEvent('proteusway', { detail: { from, to, isNew, isLink: isLink === true } }));
    };
    for (const name of ['pushState', 'replaceState']) {
        const change = history[name];
        history[name] = function () {
            const result = change.apply(this, arguments);
            tell(true);
            return result;
        };
    }
    for (const name of ['popstate', 'hashchange']) window.addEventListener(name, tell, true);

    // How far each page in the history was scrolled. The browser goes there by itself on the way back, but not if
    // the page comes a moment later, as with the quick copies.
    const spots = new Map();
    const here = () => window.navigation?.currentEntry?.key;
    window.addEventListener('scroll', () => {
        spots.delete(here());
        spots.set(here(), window.scrollY);
        if (spots.size > 60) spots.delete(spots.keys().next().value);
    }, { passive: true });
    window.proteusSpot = () => spots.get(here()) ?? 0;

    // To measure something in the middle of a change makes the browser work out the whole page on the spot, and
    // again after the next change. Right after a picture was drawn, all of it is known. So whatever can wait for
    // that is done there, once, however often it was asked for. Nothing is drawn while the window is hidden.
    const waiting = new Map();
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
        const all = [...waiting.values()];
        waiting.clear();
        for (const work of all) try { work(); } catch (e) { console.error(e); }
    };
    window.proteusCalm = (key, work) => {
        const isFirst = !waiting.size;
        waiting.set(key, work);
        if (!isFirst) return;
        let isSent = false;
        const send = () => {
            if (isSent) return;
            isSent = true;
            channel.port2.postMessage(0);
        };
        requestAnimationFrame(send);
        setTimeout(send, 250);
    };
})();
