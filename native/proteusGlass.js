// The blade as a small piece of glass with a light behind it, as on the login page. The light follows
// the pointer while that is near.
//
// The glass and the light were worked out before (see proteus/light.mjs). Here, four pictures are
// blended, and nothing is drawn while the pointer is somewhere else.
(() => {
    const W = 1.22;
    // Right side, from the middle line outwards. The same curves as in proteus/logo.py.
    const x = v => v * W;
    const outline = `M120 8C${120 + x(5)} 30 ${120 + x(36)} 118 ${120 + x(46)} 152C${120 + x(34)} 160 ${120 + x(14)} 170 120 214C${120 - x(14)} 170 ${120 - x(34)} 160 ${120 - x(46)} 152C${120 - x(36)} 118 ${120 - x(5)} 30 120 8Z`;
    const seams = [1, -1].map(side => `M${120 + side * x(46)} 152L${120 + side * x(18)} 146M120 48C${120 + side * x(3)} 64 ${120 + side * x(13)} 118 ${120 + side * x(18)} 146C${120 + side * x(13)} 152 ${120 + side * x(5)} 164 120 186`).join('');
    const REST = { x: -0.5, y: -0.25 };

    // The sheet of proteus/light.mjs: the places of the lamp from left to right and from top to bottom
    const COLUMNS = 5, ROWS = 7, CELL = 144;
    const WIDE = 2.16;      // One cell shows this much, compared with the drawing
    let sheet = null;
    const load = async () => {
        const picture = new Image();
        picture.src = window.proteusLight;
        await picture.decode();
        // Its brightness becomes the opacity of a silver white, so it can lie on everything
        const own = new OffscreenCanvas(picture.width, picture.height);
        const pen = own.getContext('2d');
        pen.drawImage(picture, 0, 0);
        const data = pen.getImageData(0, 0, own.width, own.height);
        const words = new Uint32Array(data.data.buffer);
        for (let i = 0; i < words.length; i++) words[i] = (words[i] & 255) << 24 | 0xfffaf4;
        pen.putImageData(data, 0, 0);
        sheet = await createImageBitmap(own);
        for (const glass of all) paint(glass);
    };

    const NEAR = 460;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const all = new Set();
    let pointer = null, frame = 0, before = 0;

    const paint = ({ pen, light }) => {
        if (!sheet) return;
        const { width } = pen.canvas;
        const across = (Math.max(-1, Math.min(1, light.x)) + 1) / 2 * (COLUMNS - 1);
        const down = (Math.max(-1, Math.min(1, light.y)) + 1) / 2 * (ROWS - 1);
        const column = Math.min(COLUMNS - 2, Math.floor(across)), row = Math.min(ROWS - 2, Math.floor(down));
        pen.globalCompositeOperation = 'copy';
        for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
            pen.globalAlpha = Math.abs(1 - i - across + column) * Math.abs(1 - j - down + row);
            pen.drawImage(sheet, (column + i) * CELL, (row + j) * CELL, CELL, CELL, 0, 0, width, width);
            pen.globalCompositeOperation = 'lighter';
        }
    };
    const step = now => {
        frame = 0;
        const passed = Math.min(0.05, (now - before) / 1000 || 0.016);
        before = now;
        let moves = false;
        for (const glass of all) {
            if (!glass.element.isConnected) {
                all.delete(glass);
                continue;
            }
            // A large one is never quite still: without a pointer, its light wanders
            let goal = glass.isLarge ? { x: 0.5 * Math.cos(now / 1100), y: 0.35 * Math.sin(now / 1430) } : REST;
            if (pointer) {
                const box = glass.element.getBoundingClientRect();
                const dx = pointer.x - box.left - box.width / 2, dy = pointer.y - box.top - box.height / 2;
                const far = Math.hypot(dx, dy);
                if (far < NEAR && box.width) {
                    const soft = d => d / (box.width * 1.2 + Math.abs(d));
                    const share = Math.min(1, (NEAR - far) / 160);
                    goal = { x: REST.x + (soft(dx) - REST.x) * share, y: REST.y + (soft(dy) - REST.y) * share };
                }
            }
            const way = Math.hypot(goal.x - glass.light.x, goal.y - glass.light.y);
            if (way < 0.004 && !glass.isLarge) continue;
            const follow = 1 - Math.exp(-passed * 7);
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
    if (!still.matches) document.addEventListener('pointermove', onMove, { passive: true });

    // A new blade. "place" is asked for again whenever the window changes its size.
    window.proteusGlass = (isLarge = false) => {
        const element = document.createElement('div');
        element.className = 'proteusGlass';
        element.setAttribute('aria-hidden', 'true');
        element.innerHTML = '<canvas></canvas><svg viewBox="8 -1 224 224" fill="none" stroke="#fff" stroke-linejoin="round">'
            + `<path d="${seams}" stroke-opacity="0.2" stroke-width="2"/><path d="${outline}" stroke-opacity="0.72" stroke-width="4"/></svg>`;
        const canvas = element.firstElementChild;
        canvas.style.cssText = `position:absolute;left:${50 - 50 * WIDE}%;top:${50 - 50 * WIDE}%;width:${100 * WIDE}%;height:${100 * WIDE}%`;
        // (thinner lines, as in the drawing of the logo)
        if (isLarge) for (const [i, line] of [...element.querySelectorAll('path')].entries()) line.setAttribute('stroke-width', i ? 2.4 : 1.1);
        const glass = { element, isLarge: isLarge && !still.matches, pen: canvas.getContext('2d'), light: { ...REST }, place: { x: 0, y: 0 } };
        all.add(glass);
        new ResizeObserver((_, watcher) => {
            if (!element.isConnected) return watcher.disconnect();
            const box = element.getBoundingClientRect();
            glass.place = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
            const size = Math.round(box.width * WIDE * Math.min(2, devicePixelRatio || 1));
            if (size && canvas.width !== size) canvas.width = canvas.height = size;
            paint(glass);
            if (glass.isLarge && !frame) frame = requestAnimationFrame(step);
        }).observe(element);
        if (all.size === 1 && !sheet) load().catch(e => console.warn('proteusGlass:', e));
        return element;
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
