// The light behind the logo of the login screens: a lamp in haze, seen through cut glass.
//
// The lamp hangs behind the blade and leans a little towards the pointer. All of its light is
// neutral, and three things happen to it:
//
// 1. Glass. A net of rays goes from the lamp through the blade and is bent at each facet.
//    Where the rays come closer together, it gets brighter. That is what caustics are, and
//    they are worked out here the way games do it (Shah et al., "Caustics Mapping", 2007).
// 2. Haze. Along each line of sight, a few samples collect the light that the haze scatters
//    towards the eye: more of it close to the lamp, less with each bit of haze in between, and
//    in front of the blade only what the glass lets through. The samples sit where the light is
//    strongest (Kulla and Fajardo, "Equiangular Sampling", 2012).
// 3. The eye looks through the facets too, and sees lamp and haze bent.
//
// It is made to cost little. The haze is a picture of 144 x 144 with 11 samples per point. They
// change with each picture and get averaged over time, which hides how few they are. Only
// the area around the logo is drawn, at most 30 times a second, and only while something
// moves. A few seconds after the pointer stops, it comes to rest and nothing is drawn any more.
//
// proteusFog(logo) puts it on top of `logo`, an element that holds just the picture
// proteus/login.svg. It returns a function that removes it again.
(() => {
    // The outlines of the blade and of its raised middle, written by proteus/logo.py
    const outline = 'M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z';
    const ridge = 'M120.00 48 C123.66 64 135.86 118 141.96 146 C135.86 152 126.10 164 120.00 186 C113.90 164 104.14 152 98.04 146 C104.14 118 116.34 64 120.00 48 Z';
    // In their own drawing the blade is 206 high, and its middle is at 120, 111.
    // proteus/login.svg is 400 x 346 and shows that point at 200, 135.
    const UNIT = 206;
    const REACH = 1.6;          // from the middle of the blade to the edge of the light, in blades
    const HAZE = 144;           // size of the small picture
    const GLASS = [160, 320];   // size of the picture of the glass, which is 0.75 x 1.5 blades big
    const FRAME = 1000 / 30;
    const REST_AFTER = 3500;

    // Lengths are in blades. The middle of the blade is 0, 0, 0. y points down, z to the eye.
    const COMMON = `#version 300 es
precision highp float;
const float REACH = ${REACH.toFixed(2)};
const float LAMP = 0.34;        // how far the lamp is behind the blade
const float WALL = 0.38;        // how far in front of it the caustics are sharp
const float INDEX = 1.52;
uniform vec2 light;
vec2 onGlass(vec2 p) { return vec2(p.x / 0.75, p.y / 1.5) + 0.5; }
`;
    const SCREEN = COMMON + `
in vec2 corner;
out vec2 at;
void main() {
    at = vec2(corner.x, -corner.y) * REACH;
    gl_Position = vec4(corner, 0.0, 1.0);
}`;

    // 1. Each point of the net moves to where its ray arrives, seen from the lamp
    const NET = COMMON + `
in vec2 corner;
uniform sampler2D glass;        // slope of the surface, distance to the ridge and to the outline
uniform float time;
out vec2 before;
out vec2 after;
out float passed;
void main() {
    vec2 p = corner * vec2(0.375, 0.75);
    float edge = texture(glass, onGlass(p)).w;
    // Rounded facets, and slow waves, as real glass is never quite even. Without them the
    // light would only be shifted and not gathered into lines.
    vec2 slope = textureLod(glass, onGlass(p), 4.0).xy * 0.22;
    vec2 q = vec2(abs(p.x), p.y);
    vec2 waves = vec2(0.0);
    for (float i = 0.0; i < 7.0; i++) {
        float angle = i * 2.399963 + 0.7;
        vec2 way = vec2(cos(angle), sin(angle));
        waves += way * cos(dot(way, q) * (20.0 + 7.5 * i) + i * 1.7 + time * 0.10) * 0.047;
    }
    // Both halves are mirrors of each other
    waves.x *= p.x / (q.x + 0.015);
    slope += waves;
    vec3 ray = normalize(vec3(p - light, LAMP));
    vec3 inside = refract(ray, vec3(0.0, 0.0, -1.0), 1.0 / INDEX);
    vec3 normal = normalize(vec3(-slope, 1.0));
    vec3 leaving = refract(inside, -normal, INDEX);
    float gets = step(0.05, leaving.z);
    vec2 wall = p + leaving.xy / max(leaving.z, 0.05) * WALL;
    before = p;
    after = mix(wall, light, WALL / (WALL + LAMP));
    passed = gets * smoothstep(0.0, 0.03, edge);
    gl_Position = vec4(after.x / 0.375, after.y / 0.75, 0.0, 1.0);
}`;
    // The light that fell on "before" now falls on "after"
    const CAUSTICS = COMMON + `
in vec2 before;
in vec2 after;
in float passed;
out vec4 colour;
void main() {
    vec2 a = dFdx(before), b = dFdy(before), c = dFdx(after), d = dFdy(after);
    float ratio = abs(a.x * b.y - a.y * b.x) / max(abs(c.x * d.y - c.y * d.x), 1e-9);
    colour = vec4(min(ratio, 9.0) * passed, 0.0, 0.0, 1.0);
}`;

    // 2. The haze: red is in front of the blade, green is behind it
    const HAZE_SHADER = COMMON + `
precision highp sampler3D;
in vec2 at;
uniform sampler2D glass;
uniform sampler2D caustics;
uniform sampler3D dust;
uniform sampler2D last;
uniform float time;
uniform float turn;
uniform float share;
out vec4 colour;
const float EYE = 3.2;
const float FRONT = 0.95;
const float BACK = -0.95;

// How much light goes on in which direction: haze throws most of it forward
float phase(float c) {
    const float g = 0.58;
    float d = 1.0 + g * g - 2.0 * g * c;
    return 0.30 + 0.70 * (1.0 - g * g) / (d * sqrt(d));
}
float density(vec3 p) {
    float cloud = texture(dust, p * 0.62 + vec3(0.012, 0.050, 0.0) * time).r;
    return mix(0.25, 1.75, smoothstep(0.30, 0.72, cloud)) * exp(-dot(p, p) * 1.25);
}
// Dust close to the lamp cuts its light into shafts
float shafts(vec3 away) {
    float wide = texture(dust, away * 0.55 + vec3(0.0, 0.016, 0.31) * time * 0.5).r;
    float fine = texture(dust, away * 1.9 + vec3(0.021, 0.0, 0.17) * time * 0.5).r;
    return mix(0.30, 1.75, smoothstep(0.34, 0.66, wide)) * mix(0.62, 1.38, smoothstep(0.3, 0.7, fine));
}
float collect(vec3 eye, vec3 look, float from, float to, float shift, int steps, bool front) {
    vec3 lamp = vec3(light, -LAMP);
    float mid = dot(lamp - eye, look);
    float gap = max(length(eye + look * mid - lamp), 0.035);
    float first = atan((from - mid) / gap), final = atan((to - mid) / gap);
    float sum = 0.0;
    for (int i = 0; i < steps; i++) {
        float t = mid + gap * tan(mix(first, final, (float(i) + shift) / float(steps)));
        vec3 p = eye + look * t;
        vec3 away = p - lamp;
        float far = length(away);
        away /= far;
        float arrives = 1.0;
        if (front) {
            // Where the light of this point came through the plane of the blade
            vec2 q = mix(p.xy, light, p.z / (p.z + LAMP));
            vec2 uv = onGlass(q);
            float edge = 0.010 + 0.05 * p.z;
            float open = 1.0;
            if (abs(q.x) < 0.374 && abs(q.y) < 0.749) {
                open = 1.0 - smoothstep(-edge, edge, texture(glass, uv).w);
                arrives = open + textureLod(caustics, uv, 0.5 + abs(p.z - WALL) * 3.5).r * 0.85;
            }
        }
        sum += arrives * density(p) * shafts(away) * phase(-dot(away, look)) * exp(-1.15 * far);
    }
    return sum * (final - first) / (gap * float(steps));
}
void main() {
    vec3 eye = vec3(0.0, 0.0, EYE);
    vec3 look = normalize(vec3(at, -EYE));
    // Another shift for each point and each picture, spread evenly over time
    float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float shift = fract(noise + turn * 0.61803399);
    float plane = -eye.z / look.z;
    float front = collect(eye, look, (FRONT - eye.z) / look.z, plane, shift, 6, true);
    float back = collect(eye, look, plane, (BACK - eye.z) / look.z, fract(shift + 0.37), 5, false);
    // It fades out before the picture ends
    float edge = 1.0 - smoothstep(0.62, 0.99, length(at) / REACH);
    vec2 now = vec2(front, back) * edge * edge;
    vec2 old = texelFetch(last, ivec2(gl_FragCoord.xy), 0).rg;
    colour = vec4(mix(old, now, share), 0.0, 1.0);
}`;

    // 3. The picture
    const PICTURE = COMMON + `
in vec2 at;
uniform sampler2D glass;
uniform sampler2D caustics;
uniform sampler2D haze;
uniform float power;
uniform float pixel;
out vec4 colour;

vec2 onHaze(vec2 p) { return vec2(p.x, -p.y) / REACH * 0.5 + 0.5; }
// Bright parts get softer instead of cut off
vec3 film(vec3 x) { return x * (x * 1.6 + 0.12) / (x * (x * 1.52 + 0.62) + 0.13); }

void main() {
    vec2 fog = texture(haze, onHaze(at)).rg;
    float outside = (fog.r + fog.g) * 0.039;
    vec3 light3 = vec3(0.93, 0.97, 1.0);
    vec3 result = light3 * outside;
    float cover = 0.0;

    vec4 g = texture(glass, onGlass(at));
    if (abs(at.x) < 0.374 && abs(at.y) < 0.749 && g.w > -0.02) {
        cover = smoothstep(-pixel * 0.7, pixel * 0.7, g.w);
        float middle = smoothstep(-pixel, pixel, g.z);
        vec3 normal = normalize(vec3(-g.xy, 1.0));
        vec3 look = normalize(vec3(at, -3.2));
        float close = exp(-dot(at - light, at - light) * 3.2);

        // What lies behind, bent by the facet
        vec3 inside = refract(look, normal, 1.0 / INDEX);
        vec3 leaving = refract(inside, vec3(0.0, 0.0, 1.0), INDEX);
        float thick = 0.03 + 0.35 * min(g.w, 0.12);
        vec2 behind = at + inside.xy / -inside.z * thick + leaving.xy / max(-leaving.z, 0.08) * LAMP;
        vec2 off = behind - light;
        float seen = texture(haze, onHaze(behind)).g * 0.020 + exp(-dot(off, off) * 70.0) * 0.34;

        // The surface mirrors a wide soft window above. Each facet shows another part of it.
        float facing = clamp(-dot(look, normal), 0.0, 1.0);
        float mirrors = 0.05 + 0.95 * pow(1.0 - facing, 5.0);
        vec3 up = reflect(look, normal);
        float window = smoothstep(-0.70, 0.90, -up.y - at.y * 0.55);
        float silver = window * window * mix(0.17, 0.30, middle) + mix(0.012, 0.035, middle);

        // Caustics lie in the glass as soft bright lines
        float lines = textureLod(caustics, onGlass(at), 1.0).r;
        float web = lines * lines / (lines * lines + 4.0) * (0.06 + 0.58 * close);

        // Light that runs inside of the glass comes out where it is cut
        float cut = 1.0 - smoothstep(0.0, 0.006 + pixel, g.w);
        float ridge = 1.0 - smoothstep(0.0, 0.0025 + pixel, abs(g.z));
        float rim = cut * (0.20 + 0.70 * close) + ridge * (0.08 + 0.24 * close);

        float sum = silver + seen * (1.0 - mirrors) + web + rim + fog.r * 0.012;
        result = mix(result, vec3(0.90, 0.95, 1.0) * sum, cover);
    }
    // Silver: a little cooler in the dark, white in the light
    result = film(result * power);
    float grey = dot(result, vec3(0.2126, 0.7152, 0.0722));
    result = mix(result * vec3(0.95, 0.985, 1.04), vec3(grey), smoothstep(0.2, 0.85, grey));
    // Hides the steps between dark shades
    float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    result = max(result + (noise - 0.5) / 255.0 * step(0.002, grey), 0.0);
    // Outside of the blade the light is added to the page
    colour = vec4(result, max(cover * power, grey * 0.35));
}`;

    // Noise that repeats without a seam, in three dimensions
    const drawDust = () => {
        const n = 32;
        const data = new Uint8Array(n * n * n);
        const value = new Float32Array(n * n * n);
        const ease = t => t * t * (3 - 2 * t);
        let sum = 0;
        for (const cells of [4, 8, 16]) {
            const weight = 1 / cells ** 0.9;
            const grid = Float32Array.from({ length: cells ** 3 }, Math.random);
            const steps = Array.from({ length: n }, (_, i) => {
                const g = i / n * cells;
                return [Math.floor(g), (Math.floor(g) + 1) % cells, ease(g % 1)];
            });
            sum += weight;
            let i = 0;
            for (const [z0, z1, fz] of steps) {
                for (const [y0, y1, fy] of steps) {
                    for (const [x0, x1, fx] of steps) {
                        const row = (y, z) => {
                            const at = (z * cells + y) * cells;
                            return grid[at + x0] * (1 - fx) + grid[at + x1] * fx;
                        };
                        value[i++] += weight * ((row(y0, z0) * (1 - fy) + row(y1, z0) * fy) * (1 - fz)
                            + (row(y0, z1) * (1 - fy) + row(y1, z1) * fy) * fz);
                    }
                }
            }
        }
        for (let i = 0; i < data.length; i++) data[i] = value[i] / sum * 255;
        return { n, data };
    };

    // The blade as a cut piece of glass: how it slopes to the right and down, and how far it is
    // to the ridge and to the outline (less than 0 outside of them)
    const drawGlass = () => {
        const [w, h] = GLASS;
        const points = d => {
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', d);
            const length = path.getTotalLength(), count = 96;
            return Array.from({ length: count }, (_, i) => {
                const p = path.getPointAtLength(length * i / count);
                return [(p.x - 120) / UNIT, (p.y - 111) / UNIT];
            });
        };
        // Distance to a closed line, less than 0 outside
        const distance = (line, x, y) => {
            let best = 9, inside = false;
            for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
                const [ax, ay] = line[j], [bx, by] = line[i];
                const dx = bx - ax, dy = by - ay;
                const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
                const ex = x - ax - dx * t, ey = y - ay - dy * t;
                best = Math.min(best, ex * ex + ey * ey);
                if (ay > y !== by > y && x < dx * (y - ay) / dy + ax) inside = !inside;
            }
            return inside ? Math.sqrt(best) : -Math.sqrt(best);
        };
        const outer = points(outline), inner = points(ridge);
        const out = new Float32Array(w * h), mid = new Float32Array(w * h);
        for (let j = 0; j < h; j++) {
            // Both sides are mirrors of each other
            for (let i = 0; i < w / 2; i++) {
                const x = ((i + 0.5) / w - 0.5) * 0.75, y = ((j + 0.5) / h - 0.5) * 1.5;
                const a = distance(outer, x, y), b = a > -0.03 ? distance(inner, x, y) : -1;
                for (const k of [j * w + i, j * w + w - 1 - i]) {
                    out[k] = a;
                    mid[k] = b;
                }
            }
        }
        // Each facet is flat and leans towards the line it belongs to: steeply around the
        // ridge, and only a little on it
        const data = new Float32Array(w * h * 4).fill(-1);
        for (let k = w; k < w * h - w; k++) {
            const from = mid[k] > 0 ? mid : out;
            const lean = mid[k] > 0 ? 0.24 : 0.62;
            data[k * 4] = (from[k + 1] - from[k - 1]) / (2 * 0.75 / w) * lean;
            data[k * 4 + 1] = (from[k + w] - from[k - w]) / (2 * 1.5 / h) * lean;
            data[k * 4 + 2] = mid[k];
            data[k * 4 + 3] = out[k];
        }
        return data;
    };

    const start = logo => {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl2', {
            alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power'
        });
        // Without these, the plain drawing of the logo stays
        if (!gl || !gl.getExtension('EXT_color_buffer_half_float') && !gl.getExtension('EXT_color_buffer_float')) return () => {};

        const build = (vertex, fragment) => {
            const program = gl.createProgram();
            for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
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
            for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
                const { name } = gl.getActiveUniform(program, i);
                at[name] = gl.getUniformLocation(program, name);
            }
            ['glass', 'dust', 'caustics', 'haze', 'last'].forEach((name, unit) => at[name] && gl.uniform1i(at[name], Math.min(unit, 3)));
            return { program, at };
        };
        const net = build(NET, CAUSTICS);
        const haze = build(SCREEN, HAZE_SHADER);
        const picture = build(SCREEN, PICTURE);

        // One triangle that covers everything, and the net of rays
        const across = 80, down = 160;
        const points = [-1, -1, 3, -1, -1, 3];
        for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) points.push(i / across * 2 - 1, j / down * 2 - 1);
        const mesh = [];
        for (let j = 0; j < down; j++) {
            for (let i = 0; i < across; i++) {
                const k = 3 + j * (across + 1) + i, below = k + across + 1;
                mesh.push(k, k + 1, below, below, k + 1, below + 1);
            }
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(mesh), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

        const texture = (unit, kind, wrap, small, fill) => {
            const t = gl.createTexture();
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(kind, t);
            fill();
            gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, small);
            gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(kind, side, wrap);
            return t;
        };
        const target = t => {
            const f = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, f);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
            return f;
        };
        texture(0, gl.TEXTURE_2D, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR, () => {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, ...GLASS, 0, gl.RGBA, gl.FLOAT, drawGlass());
            gl.generateMipmap(gl.TEXTURE_2D);
        });
        texture(1, gl.TEXTURE_3D, gl.REPEAT, gl.LINEAR, () => {
            const { n, data } = drawDust();
            gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
            gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, n, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, data);
        });
        const caustics = texture(2, gl.TEXTURE_2D, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR, () =>
            gl.texStorage2D(gl.TEXTURE_2D, 5, gl.R16F, 192, 384));
        const onCaustics = target(caustics);
        const hazes = [0, 1].map(() => texture(3, gl.TEXTURE_2D, gl.CLAMP_TO_EDGE, gl.LINEAR, () =>
            gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG16F, HAZE, HAZE)));
        const onHazes = hazes.map(target);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return () => {};
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.clearColor(0, 0, 0, 0);

        // Placed in parts of the logo, so it stays in place however the page moves
        const half = REACH * UNIT;
        canvas.setAttribute('aria-hidden', 'true');
        canvas.className = 'proteusFog';
        canvas.style.cssText = `position:absolute;pointer-events:none;left:${(200 - half) / 4}%;top:${(135 - half) / 3.46}%;` +
            `width:${half / 2}%;height:${half * 2 / 3.46}%`;
        logo.append(canvas);
        // The drawing below has its own glow. It gives way to the real one, but the name under the
        // blade stays.
        const drawing = logo.querySelector('img');

        const still = window.matchMedia('(prefers-reduced-motion: reduce)');
        const lean = { x: 0, y: 0 };
        let goal = { x: 0, y: 0 };  // where the light leans to, from -1 to 1
        let pointer = null;
        let time = Math.random() * 400;
        let speed = 1;
        let power = 0;
        let turn = 0;
        let lastDraw = 0;
        let lastMove = performance.now();
        let frame = 0;
        let stopped = false;

        const use = ({ program, at }) => {
            gl.useProgram(program);
            // At most a third of the way to the edge of the blade, so the lamp stays behind it
            gl.uniform2f(at.light, lean.x * 0.085, 0.07 + lean.y * 0.18);
            return at;
        };
        const draw = share => {
            const [from, to] = turn % 2 ? [1, 0] : [0, 1];

            gl.bindFramebuffer(gl.FRAMEBUFFER, onCaustics);
            gl.viewport(0, 0, 192, 384);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.enable(gl.BLEND);
            gl.uniform1f(use(net).time, time);
            gl.drawElements(gl.TRIANGLES, mesh.length, gl.UNSIGNED_SHORT, 0);
            gl.disable(gl.BLEND);
            gl.activeTexture(gl.TEXTURE2);
            gl.generateMipmap(gl.TEXTURE_2D);

            gl.bindFramebuffer(gl.FRAMEBUFFER, onHazes[to]);
            gl.viewport(0, 0, HAZE, HAZE);
            let at = use(haze);
            gl.activeTexture(gl.TEXTURE3);
            gl.bindTexture(gl.TEXTURE_2D, hazes[from]);
            gl.uniform1f(at.time, time);
            gl.uniform1f(at.turn, turn % 64);
            gl.uniform1f(at.share, turn ? share : 1);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            gl.bindTexture(gl.TEXTURE_2D, hazes[to]);

            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, canvas.width, canvas.height);
            at = use(picture);
            gl.uniform1f(at.power, power);
            gl.uniform1f(at.pixel, 2 * REACH / canvas.width);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            if (drawing) drawing.style.maskImage = `linear-gradient(rgb(0 0 0 / ${1 - Math.min(1, power * 1.05)}) 72%, #000 78%)`;
            turn++;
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
            time += passed * speed * 2;
            draw(resting ? 0.07 : 0.16);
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
            // Changing the size empties the picture
            if (still.matches) {
                power = 1;
                for (let i = 0; i < 24; i++) draw(1 / (i + 1));
            } else draw(0.16);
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
            if (drawing) drawing.style.maskImage = '';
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
