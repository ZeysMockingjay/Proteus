// Gives memory back while nobody uses the page.
//
// Building a page leaves a lot of garbage behind. The browser cleans up when it needs the room,
// which can take very long, so about 45 MB stay in use for nothing. This asks for a clean-up a
// few seconds after a page was shown, once the pointer and the keys are at rest: it takes a
// tenth of a second. (The browser can also be told to always use little memory. Then it has to
// clean up while pages are built, which makes them appear 40 % later.)
//
// The function for it exists because of "--js-flags=--expose-gc" in main.cpp. Without
// "Save Memory" in Client Settings, it isn't there and nothing happens.
(() => {
    const collect = window.gc;
    if (collect) window.gc = undefined;
    if (typeof collect !== 'function' || window !== window.top) return;

    const QUIET = 5000;         // this long without any input
    const BETWEEN = 60000;      // at least this long between two clean-ups
    let used = 0;
    let last = -BETWEEN;
    let timer = 0;

    const tidy = () => {
        const wait = Math.max(used + QUIET, last + BETWEEN) - performance.now();
        timer = wait > 0 ? setTimeout(tidy, wait) : 0;
        if (timer) return;
        requestIdleCallback(() => {
            last = performance.now();
            collect({ type: 'major', execution: 'async', flavor: 'last-resort' });
        }, { timeout: 5000 });
    };

    const onUse = () => { used = performance.now(); };
    for (const name of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'scroll']) {
        window.addEventListener(name, onUse, { capture: true, passive: true });
    }
    document.addEventListener('viewshow', () => {
        onUse();
        timer ||= setTimeout(tidy, QUIET);
    });
})();
