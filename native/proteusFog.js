// Light in fog behind the logo of the login screens.
//
// The light sits behind the blade and leans towards the pointer, so its rays swing around
// the edges. It is made to cost little: the picture is drawn small and stretched, at most
// 30 times a second, and only while something moves. A few seconds after the pointer stops,
// the fog comes to rest and nothing is drawn any more.
//
// proteusFog(image, host) adds it to `host`, behind `image`, which has to show
// proteus/login.svg. It returns a function that removes it again.
(() => {
    // The outline of the blade, written by proteus/logo.py
    const outline = 'M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z';
    // Where the outline is in its own drawing, and how proteus/login.svg places it
    const blade = { x: 63.88, y: 8, width: 112.24, height: 206 };
    const inImage = { x: x => (x + 80) / 400, y: y => (y + 8) / 330 };
    const MARGIN = 0.25;
    const HEIGHT = 270;
    const FRAME = 1000 / 30;
    const REST_AFTER = 5000;

    const VERTEX = `
attribute vec2 corner;
varying vec2 at;
uniform vec2 size;
void main() {
    at = vec2(corner.x * 0.5 + 0.5, 0.5 - corner.y * 0.5) * size;
    gl_Position = vec4(corner, 0.0, 1.0);
}`;

    // All lengths are in heights of the window
    const FRAGMENT = `
precision highp float;
varying vec2 at;
uniform sampler2D sign;
uniform sampler2D mist;
uniform vec4 box;
uniform vec2 light;
uniform float time;
uniform float power;

const int STEPS = 26;

float fog(vec2 p) {
    float wide = texture2D(mist, p * 0.42 + vec2(time * 0.006, -time * 0.004)).r;
    float fine = texture2D(mist, p * 1.05 + vec2(-time * 0.011, time * 0.005)).r;
    return wide * 0.65 + fine * 0.35;
}

void main() {
    vec2 away = at - light;
    float far = length(away);
    float reach = box.w * 0.3;

    // Walk from here to the light and collect what the blade lets through
    vec3 rays = vec3(0.0);
    float left = 1.0;
    float all = 0.0;
    vec2 stride = -away / float(STEPS) * 0.96;
    vec2 p = at;
    for (int i = 0; i < STEPS; i++) {
        p += stride;
        float open = 1.0 - texture2D(sign, (p - box.xy) / box.zw).r;
        float d = length(p - light) / reach;
        // Red, green and blue fade at slightly different distances, like in a real lens
        rays += open * exp(-d * d * vec3(1.18, 1.0, 0.86)) * left;
        all += left;
        left *= 0.985;
    }
    rays /= all;

    // Uneven shafts that turn slowly
    float turn = atan(away.y, away.x) * 0.159155;
    float shaft = texture2D(mist, vec2(turn * 2.0 + time * 0.0025, 0.31)).r * 0.6
                + texture2D(mist, vec2(turn * 5.0 - time * 0.004, 0.77)).r * 0.4;
    shaft = smoothstep(0.25, 0.8, shaft);

    float thin = 1.0 / (1.0 + far * far * 3.2);
    vec3 colour = rays * (0.45 + 1.5 * shaft) * (0.35 + 1.3 * fog(at)) * thin * 3.1;
    // A soft haze close to the light
    colour += vec3(0.60, 0.72, 0.88) * exp(-far * far * 16.0) * (0.12 + 0.20 * fog(at * 1.7));
    colour *= vec3(0.86, 0.93, 1.0) * power;
    colour = 1.0 - exp(-colour * 1.15);

    // Hides steps in the dark parts
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    colour = max(colour + grain / 200.0, 0.0);
    gl_FragColor = vec4(colour, max(colour.r, max(colour.g, colour.b)));
}`;

    const compile = (gl, type, source) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        return shader;
    };

    // Smooth noise that repeats without a seam
    const drawMist = () => {
        const n = 128;
        const data = new Uint8Array(n * n);
        const value = new Float32Array(n * n);
        let sum = 0;
        for (const cells of [4, 8, 16, 32]) {
            const weight = 1 / cells;
            const grid = Float32Array.from({ length: cells * cells }, Math.random);
            const cell = (x, y) => grid[(y % cells) * cells + (x % cells)];
            const ease = t => t * t * (3 - 2 * t);
            sum += weight;
            for (let y = 0; y < n; y++) {
                for (let x = 0; x < n; x++) {
                    const gx = x / n * cells, gy = y / n * cells;
                    const ix = gx | 0, iy = gy | 0, fx = ease(gx - ix), fy = ease(gy - iy);
                    const top = cell(ix, iy) * (1 - fx) + cell(ix + 1, iy) * fx;
                    const low = cell(ix, iy + 1) * (1 - fx) + cell(ix + 1, iy + 1) * fx;
                    value[y * n + x] += weight * (top * (1 - fy) + low * fy);
                }
            }
        }
        for (let i = 0; i < data.length; i++) data[i] = value[i] / sum * 255;
        return { n, data };
    };

    // White where the blade is, with soft edges and an empty border
    const drawSign = () => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 128;
        const context = canvas.getContext('2d');
        const scale = 1 / (1 + 2 * MARGIN);
        context.fillStyle = '#000';
        context.fillRect(0, 0, 128, 128);
        context.filter = 'blur(1.5px)';
        context.scale(128 * scale / blade.width, 128 * scale / blade.height);
        context.translate(MARGIN * blade.width - blade.x, MARGIN * blade.height - blade.y);
        context.fillStyle = '#fff';
        context.fill(new Path2D(outline));
        return canvas;
    };

    const start = (image, host) => {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl', {
            alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power'
        });
        if (!gl) return () => {};

        const program = gl.createProgram();
        gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
        gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            console.warn('proteusFog:', gl.getProgramInfoLog(program));
            return () => {};
        }
        gl.useProgram(program);
        const at = Object.fromEntries(['size', 'sign', 'mist', 'box', 'light', 'time', 'power']
            .map(name => [name, gl.getUniformLocation(program, name)]));

        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(gl.getAttribLocation(program, 'corner'), 2, gl.FLOAT, false, 0, 0);

        const texture = (unit, wrap, fill) => {
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
            fill();
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
        };
        texture(0, gl.CLAMP_TO_EDGE, () =>
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, drawSign()));
        texture(1, gl.REPEAT, () => {
            const { n, data } = drawMist();
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, n, n, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, data);
        });
        gl.uniform1i(at.sign, 0);
        gl.uniform1i(at.mist, 1);

        canvas.className = 'proteusFog';
        canvas.setAttribute('aria-hidden', 'true');
        host.prepend(canvas);

        const still = window.matchMedia('(prefers-reduced-motion: reduce)');
        let box;                    // of the blade, in pixels
        let goal = { x: 0, y: 0 };  // where the light leans to, from -1 to 1
        const lean = { x: 0, y: -0.35 };
        let time = Math.random() * 400;
        let speed = 1;
        let power = 0;
        let lastDraw = 0;
        let lastMove = performance.now();
        let frame = 0;

        const measure = () => {
            const r = image.getBoundingClientRect();
            const width = window.innerWidth, height = window.innerHeight;
            if (!r.width || !height) return false;
            const left = r.left + inImage.x(blade.x) * r.width;
            const top = r.top + inImage.y(blade.y) * r.height;
            box = {
                left, top,
                width: r.left + inImage.x(blade.x + blade.width) * r.width - left,
                height: r.top + inImage.y(blade.y + blade.height) * r.height - top
            };
            const w = Math.min(640, Math.round(HEIGHT * width / height));
            if (canvas.width !== w || canvas.height !== HEIGHT) {
                canvas.width = w;
                canvas.height = HEIGHT;
                gl.viewport(0, 0, w, HEIGHT);
            }
            gl.uniform2f(at.size, width / height, 1);
            gl.uniform4f(at.box,
                (left - MARGIN * box.width) / height, (top - MARGIN * box.height) / height,
                box.width * (1 + 2 * MARGIN) / height, box.height * (1 + 2 * MARGIN) / height);
            return true;
        };

        const draw = () => {
            gl.uniform2f(at.light,
                (box.left + box.width * (0.5 + 0.75 * lean.x)) / window.innerHeight,
                (box.top + box.height * (0.31 + 0.32 * lean.y)) / window.innerHeight);
            gl.uniform1f(at.time, time);
            gl.uniform1f(at.power, power);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        };

        const step = now => {
            frame = 0;
            if (now - lastDraw < FRAME - 2) {
                frame = requestAnimationFrame(step);
                return;
            }
            const passed = Math.min(0.1, (now - lastDraw) / 1000);
            lastDraw = now;
            // Every time, as the page may still move things while it loads
            if (!measure()) {
                frame = requestAnimationFrame(step);
                return;
            }
            const follow = 1 - Math.exp(-passed * 5);
            lean.x += (goal.x - lean.x) * follow;
            lean.y += (goal.y - lean.y) * follow;
            power += (1 - power) * (1 - Math.exp(-passed * 2.5));
            const resting = now - lastMove > REST_AFTER;
            speed += ((resting ? 0 : 1) - speed) * (1 - Math.exp(-passed * 1.5));
            time += passed * speed * 4;
            draw();
            if (!resting || speed > 0.01) frame = requestAnimationFrame(step);
        };
        const wake = () => {
            lastMove = performance.now();
            if (!frame && !still.matches) frame = requestAnimationFrame(step);
        };

        const onMove = event => {
            if (!box) return;
            // The light leans quickly near the logo and ever less further away
            const soft = d => d / (1 + Math.abs(d));
            const reach = box.height * 1.6;
            goal = {
                x: soft((event.clientX - box.left - box.width / 2) / reach),
                y: soft((event.clientY - box.top - box.height / 2) / reach)
            };
            wake();
        };
        const onResize = () => {
            if (!measure()) return;
            if (still.matches) {
                power = 1;
                draw();
            }
            wake();
        };
        const sizes = new ResizeObserver(onResize);
        sizes.observe(image);
        sizes.observe(host);
        window.addEventListener('resize', onResize);
        window.addEventListener('scroll', onResize, { capture: true, passive: true });
        document.addEventListener('pointermove', onMove, { passive: true });

        const stop = () => {
            cancelAnimationFrame(frame);
            frame = -1;
            sizes.disconnect();
            window.removeEventListener('resize', onResize);
            window.removeEventListener('scroll', onResize, { capture: true });
            document.removeEventListener('pointermove', onMove);
            canvas.remove();
            gl.getExtension('WEBGL_lose_context')?.loseContext();
        };
        canvas.addEventListener('webglcontextlost', stop, { once: true });
        return stop;
    };

    window.proteusFog = (image, host) => {
        try {
            return start(image, host);
        } catch (e) {
            // The login has to work, with or without the light
            console.warn('proteusFog:', e);
            return () => {};
        }
    };
})();
