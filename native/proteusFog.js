// Light behind the logo of the login screens, and what glass does with it.
//
// The light stays behind the blade and leans a little towards the pointer. Around the blade
// it makes short rays in fog. Inside, every facet bends it and splits its colours, and
// caustics (the bright lines that glass throws) wander over it.
//
// It is made to cost little. The fog is worked out on a small picture first. Only the area
// around the logo is drawn, at most 30 times a second, and only while something moves. A few
// seconds after the pointer stops, all of it comes to rest and nothing is drawn any more.
//
// proteusFog(logo) adds it on top of `logo`, an element that holds just the picture
// proteus/login.svg. It returns a function that removes it again.
(() => {
    // The outlines of the blade and of its raised middle, written by proteus/logo.py
    const outline = 'M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z';
    const ridge = 'M120.00 48 C123.66 64 135.86 118 141.96 146 C135.86 152 126.10 164 120.00 186 C113.90 164 104.14 152 98.04 146 C104.14 118 116.34 64 120.00 48 Z';
    // In their own drawing the blade is 206 high, and its middle is at 120, 111.
    // proteus/login.svg is 400 x 346 and shows that point at 200, 135.
    const UNIT = 206;
    const REACH = 1.7;          // from the middle of the blade to the edge of the light, in blades
    const FOG = 176;            // size of the small picture
    const FRAME = 1000 / 30;
    const REST_AFTER = 4000;

    const VERTEX = `
attribute vec2 corner;
varying vec2 at;
varying vec2 uv;
void main() {
    uv = corner * 0.5 + 0.5;
    at = vec2(corner.x, -corner.y) * ${REACH.toFixed(2)};
    gl_Position = vec4(corner, 0.0, 1.0);
}`;

    // Lengths are in blades. The middle of the blade is 0, 0, and y points down.
    const COMMON = `
precision highp float;
varying vec2 at;
varying vec2 uv;
uniform sampler2D shape;    // red: inside, green: edges
uniform sampler2D mist;
uniform vec2 light;
uniform float time;
vec2 onShape(vec2 p) { return vec2(p.x / 0.75 + 0.5, p.y / 1.5 + 0.5); }
`;

    const FOG_SHADER = COMMON + `
const int STEPS = 18;
void main() {
    vec2 away = at - light;
    float far = length(away);

    // Walk from here to the light and collect what gets past the blade
    vec2 stride = -away / float(STEPS) * 0.97;
    vec2 p = at;
    float rays = 0.0;
    for (int i = 0; i < STEPS; i++) {
        p += stride;
        float open = 1.0 - 0.94 * texture2D(shape, onShape(p)).r;
        vec2 d = p - light;
        rays += open * exp(-dot(d, d) * 5.0);
    }
    rays /= float(STEPS);

    float turn = atan(away.y, away.x) * 0.159155;
    float shaft = texture2D(mist, vec2(turn * 2.0 + time * 0.0025, 0.31)).r * 0.6
                + texture2D(mist, vec2(turn * 5.0 - time * 0.004, 0.77)).r * 0.4;
    shaft = smoothstep(0.28, 0.78, shaft);
    float fog = texture2D(mist, at * 0.32 + vec2(time * 0.006, -time * 0.004)).r;

    float fade = exp(-far * far * 1.3 - far * 2.6) * (1.0 - smoothstep(${(REACH * 0.5).toFixed(2)}, ${REACH.toFixed(2)}, length(at)));
    float glow = rays * (0.22 + 1.5 * shaft) * (0.45 + 1.1 * fog) * 13.0 + 0.5 * exp(-far * far * 5.0);
    // The root keeps more steps for the dark parts
    gl_FragColor = vec4(vec3(sqrt(1.0 - exp(-glow * fade * 0.85))), 1.0);
}`;

    const GLASS_SHADER = COMMON + `
uniform sampler2D fog;
uniform sampler2D facets;
uniform float power;

// Thin bright lines, where two drifting clouds are equally dense
float lines(vec2 p) {
    float a = texture2D(mist, p * 0.62 + vec2(time * 0.010, time * 0.007)).r;
    float b = texture2D(mist, p * 0.80 + vec2(0.37 - time * 0.008, 0.11 + time * 0.009)).r;
    float d = 1.0 - min(1.0, abs(a - b) * 7.5);
    return d * d * d;
}

void main() {
    float f = texture2D(fog, uv).r;
    vec3 colour = vec3(0.80, 0.90, 1.0) * f * f * 0.80;
    float cover = 0.0;

    // Read outside of the branches, as smooth textures need the pixels next to them
    vec2 on = onShape(at);
    vec4 s = texture2D(shape, on);
    vec2 facet = texture2D(facets, on).rg * 2.0 - 1.0;
    if (abs(at.x) < 0.33 && abs(at.y) < 0.56) {
        if (s.r + s.g > 0.01) {
            vec2 bend = facet * 0.30 + at * 0.16;
            // Glass bends blue more than red
            vec2 r = at - bend * 0.86 - light;
            vec2 g = at - bend - light;
            vec2 b = at - bend * 1.16 - light;
            vec3 through = exp(-vec3(dot(r, r), dot(g, g), dot(b, b)) * vec3(9.0, 9.5, 10.0));
            vec3 wide = exp(-vec3(dot(r, r), dot(g, g), dot(b, b)) * 2.6);

            vec2 web = at * 1.55 + facet * 0.42 - light * 0.8;
            vec2 split = (facet + at) * 0.017;
            vec3 caustics = vec3(lines(web - split), lines(web), lines(web + split));

            vec3 inside = through * 0.30 + caustics * (0.05 + wide * 0.62);
            // Edges catch the light that runs along the glass
            float near = exp(-dot(at - light, at - light) * 3.6);
            inside += s.g * near * vec3(0.72, 0.84, 1.0) * 0.45;
            colour = mix(colour, inside * vec3(0.90, 0.96, 1.0), s.r);
            // Makes the drawing below darker, so that the light in it stands out
            cover = s.r * 0.34;
        }
    }
    colour *= power;
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    colour = max(colour + grain / 255.0 * step(0.004, colour.g), 0.0);
    gl_FragColor = vec4(colour, max(cover * power, max(colour.r, max(colour.g, colour.b))));
}`;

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

    // Two pictures of the blade, 0.75 x 1.5 blades big, with the middle of the blade in their middle
    const drawBlade = paint => {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 512;
        const context = canvas.getContext('2d');
        context.fillStyle = '#000';
        context.fillRect(0, 0, 256, 512);
        const scale = 512 / 1.5 / UNIT;
        context.setTransform(scale, 0, 0, scale, 128 - 120 * scale, 256 - 111 * scale);
        paint(context, new Path2D(outline), new Path2D(ridge));
        return canvas;
    };
    const drawShape = () => drawBlade((context, outer, inner) => {
        context.fillStyle = '#f00';
        context.fill(outer);
        context.globalCompositeOperation = 'lighter';
        context.strokeStyle = '#0f0';
        context.filter = 'blur(1px)';
        context.lineWidth = 2.4;
        context.stroke(outer);
        context.stroke(inner);
    });
    // Which way each facet leans: red is left to right, green is up to down
    const drawFacets = () => drawBlade((context, outer, inner) => {
        const lean = (x, y) => `rgb(${Math.round(127.5 + 127.5 * x)} ${Math.round(127.5 + 127.5 * y)} 0)`;
        const four = (clip, middle, x, up, down) => {
            context.save();
            context.clip(clip);
            for (const side of [-1, 1]) {
                context.fillStyle = lean(side * x, -up);
                context.fillRect(side < 0 ? 0 : 120, 0, 120, middle);
                context.fillStyle = lean(side * x * 0.6, down);
                context.fillRect(side < 0 ? 0 : 120, middle, 120, 240 - middle);
            }
            context.restore();
        };
        context.fillStyle = lean(0, 0);
        context.fillRect(0, 0, 240, 240);
        four(outer, 152, 0.85, 0.25, 0.7);
        four(inner, 146, 0.3, 0.1, 0.35);
    });

    const start = logo => {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl', {
            alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power'
        });
        if (!gl) return () => {};

        const build = (fragment, names) => {
            const program = gl.createProgram();
            for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) {
                const shader = gl.createShader(type);
                gl.shaderSource(shader, source);
                gl.compileShader(shader);
                gl.attachShader(program, shader);
            }
            gl.bindAttribLocation(program, 0, 'corner');
            gl.linkProgram(program);
            if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
                throw new Error(gl.getAttachedShaders(program).map(s => gl.getShaderInfoLog(s)).join('\n'));
            }
            gl.useProgram(program);
            const at = {};
            for (const name of names) at[name] = gl.getUniformLocation(program, name);
            ['shape', 'mist', 'facets', 'fog'].forEach((name, unit) => {
                const place = gl.getUniformLocation(program, name);
                if (place) gl.uniform1i(place, unit);
            });
            return { program, at };
        };
        const fog = build(FOG_SHADER, ['light', 'time']);
        const glass = build(GLASS_SHADER, ['light', 'time', 'power']);

        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

        const texture = (unit, wrap, fill, smooth = false) => {
            const t = gl.createTexture();
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, t);
            fill();
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
            if (smooth) gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
            return t;
        };
        const picture = source => () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
        texture(0, gl.CLAMP_TO_EDGE, picture(drawShape()), true);
        texture(1, gl.REPEAT, () => {
            const { n, data } = drawMist();
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, n, n, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, data);
        });
        texture(2, gl.CLAMP_TO_EDGE, picture(drawFacets()), true);
        const small = texture(3, gl.CLAMP_TO_EDGE, () =>
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, FOG, FOG, 0, gl.RGBA, gl.UNSIGNED_BYTE, null));
        const target = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, target);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, small, 0);

        // Placed in parts of the logo, so it stays in place however the page moves
        const half = REACH * UNIT;
        canvas.setAttribute('aria-hidden', 'true');
        canvas.className = 'proteusFog';
        canvas.style.cssText = `position:absolute;pointer-events:none;left:${(200 - half) / 4}%;top:${(135 - half) / 3.46}%;` +
            `width:${half / 2}%;height:${half * 2 / 3.46}%`;
        logo.append(canvas);

        const still = window.matchMedia('(prefers-reduced-motion: reduce)');
        const lean = { x: 0, y: 0 };
        let goal = { x: 0, y: 0 };  // where the light leans to, from -1 to 1
        let pointer = null;
        let time = Math.random() * 400;
        let speed = 1;
        let power = 0;
        let lastDraw = 0;
        let lastMove = performance.now();
        let frame = 0;
        let stopped = false;

        const draw = () => {
            // At most a third of the way to the edge of the blade, so the light never shows itself
            const x = lean.x * 0.085, y = 0.10 + lean.y * 0.17;
            gl.bindFramebuffer(gl.FRAMEBUFFER, target);
            gl.viewport(0, 0, FOG, FOG);
            gl.useProgram(fog.program);
            gl.uniform2f(fog.at.light, x, y);
            gl.uniform1f(fog.at.time, time);
            // Not read while it is written
            gl.activeTexture(gl.TEXTURE3);
            gl.bindTexture(gl.TEXTURE_2D, null);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            gl.bindTexture(gl.TEXTURE_2D, small);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.useProgram(glass.program);
            gl.uniform2f(glass.at.light, x, y);
            gl.uniform1f(glass.at.time, time);
            gl.uniform1f(glass.at.power, power);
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
            if (pointer) {
                // It leans quickly near the logo and ever less further away
                const r = canvas.getBoundingClientRect();
                const soft = d => d / (0.6 + Math.abs(d));
                goal = {
                    x: soft((pointer.x - r.left - r.width / 2) / r.width * 2),
                    y: soft((pointer.y - r.top - r.height / 2) / r.height * 2)
                };
                pointer = null;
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
            if (!frame && !stopped && !still.matches) frame = requestAnimationFrame(step);
        };

        const onMove = event => {
            pointer = { x: event.clientX, y: event.clientY };
            lastMove = performance.now();
            wake();
        };
        const sizes = new ResizeObserver(() => {
            const size = Math.max(1, Math.min(900, Math.round(canvas.clientWidth * Math.min(1.5, window.devicePixelRatio || 1))));
            if (canvas.width === size && canvas.height === size) return;
            canvas.width = canvas.height = size;
            if (still.matches) power = 1;
            // Changing the size empties the picture
            draw();
            wake();
        });
        sizes.observe(canvas);
        document.addEventListener('pointermove', onMove, { passive: true });

        const stop = () => {
            if (stopped) return;
            stopped = true;
            cancelAnimationFrame(frame);
            sizes.disconnect();
            document.removeEventListener('pointermove', onMove);
            canvas.remove();
            gl.getExtension('WEBGL_lose_context')?.loseContext();
        };
        canvas.addEventListener('webglcontextlost', stop, { once: true });
        return stop;
    };

    window.proteusFog = logo => {
        try {
            return start(logo);
        } catch (e) {
            // The login has to work, with or without the light
            console.warn('proteusFog:', e);
            return () => {};
        }
    };
})();
