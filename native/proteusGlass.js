// The blade as a small piece of cut glass: eight facets, and each one is as bright as its angle to
// the light makes it. The light follows the pointer while that is near.
//
// It is a plain drawing with eight colours. Nothing is drawn while the pointer is somewhere else.
(() => {
    const W = 1.22;
    // Right side, from the middle line outwards. The same curves as in proteus/logo.py.
    const x = v => v * W;
    const upper = side => `M120 8C${120 + side * x(5)} 30 ${120 + side * x(36)} 118 ${120 + side * x(46)} 152L${120 + side * x(18)} 146C${120 + side * x(13)} 118 ${120 + side * x(3)} 64 120 48Z`;
    const lower = side => `M${120 + side * x(46)} 152C${120 + side * x(34)} 160 ${120 + side * x(14)} 170 120 214L120 186C${120 + side * x(5)} 164 ${120 + side * x(13)} 152 ${120 + side * x(18)} 146Z`;
    const middleTop = side => `M120 48C${120 + side * x(3)} 64 ${120 + side * x(13)} 118 ${120 + side * x(18)} 146L120 140Z`;
    const middleLow = side => `M120 140L${120 + side * x(18)} 146C${120 + side * x(13)} 152 ${120 + side * x(5)} 164 120 186Z`;
    // How each facet leans to the right and down
    const facets = [1, -1].flatMap(side => [
        [upper(side), side * 0.60, -0.16], [lower(side), side * 0.34, 0.58],
        [middleTop(side), side * 0.27, -0.10], [middleLow(side), side * 0.16, 0.30]
    ]).map(([d, nx, ny]) => ({ d, n: [nx, ny, Math.sqrt(1 - nx * nx - ny * ny)] }));

    const outline = `M120 8C${120 + x(5)} 30 ${120 + x(36)} 118 ${120 + x(46)} 152C${120 + x(34)} 160 ${120 + x(14)} 170 120 214C${120 - x(14)} 170 ${120 - x(34)} 160 ${120 - x(46)} 152C${120 - x(36)} 118 ${120 - x(5)} 30 120 8Z`;
    const DARK = [70, 90, 114], BRIGHT = [255, 255, 255];
    const seams = `M120 8L120 214` + [1, -1].map(side => `M${120 + side * x(46)} 152L${120 + side * x(18)} 146L120 140M120 48C${120 + side * x(3)} 64 ${120 + side * x(13)} 118 ${120 + side * x(18)} 146C${120 + side * x(13)} 152 ${120 + side * x(5)} 164 120 186`).join('');
    let count = 0;
    const REST = { x: -0.42, y: -0.62 };

    const shade = (n, light) => {
        const far = Math.hypot(light.x, light.y, 0.85);
        const l = [light.x / far, light.y / far, 0.85 / far];
        const half = Math.hypot(l[0], l[1], l[2] + 1);
        const falls = Math.max(0, n[0] * l[0] + n[1] * l[1] + n[2] * l[2]);
        const mirrors = Math.max(0, (n[0] * l[0] + n[1] * l[1] + n[2] * (l[2] + 1)) / half) ** 34;
        return Math.min(1, 0.04 + 0.70 * falls + 0.55 * mirrors);
    };

    const NEAR = 460;
    const all = new Set();
    let pointer = null, frame = 0, before = 0;

    const paint = glass => {
        for (const [i, path] of glass.paths.entries()) {
            const v = shade(facets[i].n, glass.light);
            path.setAttribute('fill', `rgb(${DARK.map((c, k) => Math.round(c + (BRIGHT[k] - c) * v)).join()})`);
        }
        // Glass gathers light on the side away from the lamp
        glass.gather.setAttribute('cx', 120 - glass.light.x * 19);
        glass.gather.setAttribute('cy', 164 - glass.light.y * 29);
    };
    const step = now => {
        frame = 0;
        const passed = Math.min(0.05, (now - before) / 1000 || 0.016);
        before = now;
        let moves = false;
        for (const glass of all) {
            if (!glass.svg.isConnected) {
                all.delete(glass);
                continue;
            }
            let goal = REST;
            if (pointer) {
                const box = glass.svg.getBoundingClientRect();
                const dx = pointer.x - box.left - box.width / 2, dy = pointer.y - box.top - box.height / 2;
                const far = Math.hypot(dx, dy);
                if (far < NEAR && box.width) {
                    const soft = d => d / (box.width * 0.9 + Math.abs(d)) * 1.25;
                    const share = Math.min(1, (NEAR - far) / 160);
                    goal = { x: REST.x + (soft(dx) - REST.x) * share, y: REST.y + (soft(dy) - REST.y) * share };
                }
            }
            const way = Math.hypot(goal.x - glass.light.x, goal.y - glass.light.y);
            if (way < 0.004) continue;
            const follow = 1 - Math.exp(-passed * 11);
            glass.light.x += (goal.x - glass.light.x) * follow;
            glass.light.y += (goal.y - glass.light.y) * follow;
            paint(glass);
            moves = true;
        }
        if (moves) frame = requestAnimationFrame(step);
    };
    let wasNear = false;
    const onMove = e => {
        // Far away from every logo, not even a frame is asked for
        let near = false;
        for (const { place } of all) near ||= Math.abs(e.clientX - place.x) < NEAR && Math.abs(e.clientY - place.y) < NEAR;
        if (!near && !wasNear) return;
        wasNear = near;
        pointer = near ? { x: e.clientX, y: e.clientY } : null;
        if (!frame) {
            before = performance.now();
            frame = requestAnimationFrame(step);
        }
    };
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!still.matches) document.addEventListener('pointermove', onMove, { passive: true });

    // A new blade. "place" is asked for again whenever the window changes its size.
    window.proteusGlass = () => {
        const name = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(name, 'svg');
        svg.setAttribute('viewBox', '8 -1 224 224');
        svg.setAttribute('class', 'proteusGlass');
        svg.setAttribute('aria-hidden', 'true');
        const add = attributes => {
            const path = document.createElementNS(name, 'path');
            for (const [key, value] of Object.entries(attributes)) path.setAttribute(key, value);
            svg.append(path);
            return path;
        };
        const paths = facets.map(({ d }) => add({ d, 'stroke-linejoin': 'round' }));
        const id = `proteusGather${++count}`;
        const gather = document.createElementNS(name, 'radialGradient');
        for (const [key, value] of Object.entries({ id, gradientUnits: 'userSpaceOnUse', r: 46 })) gather.setAttribute(key, value);
        for (const [offset, opacity] of [[0, 0.62], [0.45, 0.2], [1, 0]]) {
            const stop = document.createElementNS(name, 'stop');
            stop.setAttribute('offset', offset);
            stop.setAttribute('stop-color', '#eef5fc');
            stop.setAttribute('stop-opacity', opacity);
            gather.append(stop);
        }
        svg.prepend(gather);
        add({ d: outline, fill: `url(#${id})` });
        add({ d: seams, fill: 'none', stroke: '#fff', 'stroke-opacity': 0.34, 'stroke-width': 1.4 });
        add({ d: outline, fill: 'none', stroke: '#fff', 'stroke-opacity': 0.88, 'stroke-width': 3, 'stroke-linejoin': 'round' });
        const glass = { svg, paths, gather, light: { ...REST }, place: { x: 0, y: 0 } };
        paint(glass);
        all.add(glass);
        new ResizeObserver((_, watcher) => {
            if (!svg.isConnected) return watcher.disconnect();
            const box = svg.getBoundingClientRect();
            glass.place = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
        }).observe(svg);
        return svg;
    };

    // The logo in the bar at the top. The picture of the web app stays below it and keeps the place.
    const isOn = () => window.jmpInfo.settings?.main?.glassLook !== false && document.documentElement.dataset.theme !== 'light';
    const dress = () => {
        for (const image of document.querySelectorAll('.MuiAppBar-root img[src*="icon-transparent"]')) {
            const own = image.parentElement.querySelector('.proteusGlass');
            if (isOn() && !own) image.parentElement.append(window.proteusGlass());
            else if (!isOn()) own?.remove();
        }
    };
    document.addEventListener('viewshow', () => {
        dress();
        setTimeout(dress, 300);
    });
    window.jmpInfo.settingsUpdate?.push(section => { if (section === 'main') dress(); });
})();
