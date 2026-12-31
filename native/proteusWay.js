// Tells the other scripts when the web app goes to another page.
//
// A click on a link changes the address with history.pushState(), and the browser reports that to nobody:
// "hashchange" and "popstate" only come for the way back, or when a script sets the address. Whatever
// has to happen as soon as somebody goes on listens to "proteusway" instead. It comes for each of these
// ways, once, before the web app starts to build the page.
(() => {
    if (window !== window.top) return;
    let before = location.hash;
    const pageOf = hash => hash.replace(/^#[/]?/, '').split('?')[0];
    const idOf = hash => /[?&](?:id|topParentId|parentId)=([0-9a-f-]+)/i.exec(hash)?.[1];
    const tell = () => {
        const from = before, to = location.hash;
        if (from === to) return;
        before = to;
        // Sorting a list or typing into the search changes the address too, but the page stays
        const isNew = pageOf(from) !== pageOf(to) || idOf(from) !== idOf(to);
        window.dispatchEvent(new CustomEvent('proteusway', { detail: { from, to, isNew } }));
    };
    for (const name of ['pushState', 'replaceState']) {
        const change = history[name];
        history[name] = function () {
            const result = change.apply(this, arguments);
            tell();
            return result;
        };
    }
    for (const name of ['popstate', 'hashchange']) window.addEventListener(name, tell, true);
})();
