/* The sheet at the foot of the page.

   A mesh of triangles on which partial differential equations are solved as you watch, one
   problem after another; the equation and what it models stand over the theme button:
   • Poisson's equation:      the potential of electric charges
   • the heat equation:       a torch that is drawn over a plate
   • the wave equation:       waves that meet obstacles and scatter from them
   • advection and diffusion: smoke that the wind carries around obstacles
   • reaction and diffusion:  electrical waves in the heart (Barkley's model)
   The pointer and a click (or a tap) beside the links take part: they push, heat, charge, smoke.

   All five are finite elements, linear and with a lumped mass, on the very triangles that are
   drawn. The height and the colour are the solution. The two round holes are the obstacles; what
   reaches the ends of the sheet is swallowed, as if it went on for ever.

   Mesh and solver are here in plain numbers; WebGL only draws them. It is one canvas behind the
   page, which clicks go through. Without scripts or WebGL 2 there is none, and the page is as it
   is. prefers-reduced-motion: the charges, standing still. */
(() => {
    'use strict';
    const footer = document.querySelector('.footer'), copyright = footer?.querySelector('.copyright');
    const canvas = document.createElement('canvas');
    let gl = null;
    try { gl = copyright && canvas.getContext('webgl2', { antialias: true, premultipliedAlpha: true }); } catch (e) { /* none */ }
    if (!gl) return;

    const COLOURS = {
        light: { back: [1, 1, 1], low: [0.16, 0.24, 0.62], mid: [0.49, 0.30, 0.76], high: [0.90, 0.36, 0.55], top: [0.98, 0.62, 0.20], line: 0.5, fill: 0.13 },
        dark: { back: [0.047, 0.055, 0.078], low: [0.30, 0.38, 0.86], mid: [0.55, 0.42, 0.93], high: [0.92, 0.45, 0.66], top: [1, 0.74, 0.38], line: 0.62, fill: 0.17 },
    };

    canvas.className = 'surface';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(canvas);
    const label = document.createElement('p');
    label.className = 'formula';
    label.setAttribute('aria-hidden', 'true');
    footer.prepend(label);

    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const dark = window.matchMedia('(prefers-color-scheme: dark)');
    const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
    const ease = v => v * v * (3 - 2 * v);
    const soft = v => 1.35 * Math.tanh(v / 1.35);

    /* === DRAWING ===
       Every triangle has its own three corners: which node each is, and which edge it faces. */
    const VERTEX = `#version 300 es
        precision highp float;
        in vec2 place; in float node; in vec3 corner; in vec3 edge;
        uniform highp sampler2D heights;
        uniform vec4 view;              // the canvas: width, height; the middle; the horizon
        uniform vec3 lens;              // how far off the foot of the picture is, how far under the horizon, the far end
        out vec3 side; out vec3 at; out float down; flat out vec3 rim;
        void main() {
            int n = int(node + 0.5), w = textureSize(heights, 0).x;
            float h = texelFetch(heights, ivec2(n % w, n / w), 0).r, k = lens.x / place.y;
            vec2 p = vec2(view.z + place.x * k, view.w + (lens.y - h) * k);
            side = corner; rim = edge; at = vec3(place.x, h, place.y); down = p.y;
            gl_Position = vec4(p.x / view.x * 2. - 1., 1. - p.y / view.y * 2., place.y / lens.z * 1.8 - 0.9, 1.);
        }`;
    const FRAGMENT = `#version 300 es
        precision highp float;
        in vec3 side; in vec3 at; in float down; flat in vec3 rim;
        uniform vec3 lens, back, low, mid, high, top;
        uniform vec3 look;              // how strong the lines and the faces are, the height of 1
        uniform vec3 tone;              // the colour of 0, how fast it changes, how strong the lines of equal height are
        uniform vec3 ends;              // where it fades out below: from, to; how far it is uncovered
        out vec4 o;
        void main() {
            float u = at.y / look.z, v = clamp(tone.x + u * tone.y, 0., 1.);
            vec3 hue = v < 0.4 ? mix(low, mid, v / 0.4) : v < 0.72 ? mix(mid, high, (v - 0.4) / 0.32) : mix(high, top, (v - 0.72) / 0.28);
            vec3 d = fwidth(side), e = smoothstep(d * 0.15, d * 1.15, side);
            float line = 1. - min(min(e.x, e.y), e.z);
            line *= mix(0.25, 1., smoothstep(0.85, 0.2, max(max(d.x, d.y), d.z)));      // too small to tell apart
            vec3 q = mix(vec3(1.), smoothstep(d * 0.6, d * 1.9, side), rim);
            float border = 1. - min(min(q.x, q.y), q.z);
            vec3 n = normalize(cross(dFdx(at), dFdy(at)));
            float sun = 0.55 + 0.45 * abs(dot(n, normalize(vec3(-0.45, 0.8, -0.4))));
            float far = (at.z - lens.x) / (lens.z - lens.x), fog = pow(clamp(1. - far, 0., 1.), 1.15);
            float across = abs(at.x) * lens.x / at.z, shown = smoothstep(ends.z, ends.z - 160., across);
            float ink = look.y * sun * sun * 1.5;
            ink = mix(ink, look.x, line);
            ink = mix(ink, min(1., look.x * 1.45), border);
            float level = u * 6. + 0.5, step = fwidth(level);
            float equal = (1. - smoothstep(step * 0.5, step * 1.6, abs(fract(level) - 0.5))) * smoothstep(0.6, 0.25, step);
            ink = mix(ink, min(1., look.x * 1.5), equal * tone.z);
            float a = shown * smoothstep(ends.y, ends.x, down);
            o = vec4(mix(back, hue, ink * fog) * a, a);
        }`;
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, text);
        gl.compileShader(s);
        gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        if (!gl.isContextLost()) console.warn('The surface cannot be drawn:', gl.getProgramInfoLog(program));
        canvas.remove(); label.remove();
        return;
    }
    gl.useProgram(program);
    const U = Object.fromEntries(['heights', 'view', 'lens', 'back', 'low', 'mid', 'high', 'top', 'look', 'tone', 'ends'].map(n => [n, gl.getUniformLocation(program, n)]));
    const buffer = gl.createBuffer(), texture = gl.createTexture();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    [['place', 2, 0], ['node', 1, 8], ['corner', 3, 12], ['edge', 3, 24]].forEach(([name, size, from]) => {
        const l = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(l);
        gl.vertexAttribPointer(l, size, gl.FLOAT, false, 36, from);
    });
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.enable(gl.DEPTH_TEST);

    /* === THE MESH === */
    let W = 0, H = 0, top = 0, dpr = 1;         // px: the canvas, and its top on the page
    let D = 0, V = 0, far = 0, horizon = 0, tall = 0, small = false, fade = [0, 0];
    let mesh = null;
    let texels = null, across = 256;

    function build(a) {
        // It starts well in front of what is seen, so that not even a hill shows its edge
        const half = W / 2 + 70, front = D * 0.48, cols = Math.ceil(half * far / D / a), rows = Math.ceil((far - front) / a), wide = cols * 2 + 1;
        const n = wide * (rows + 1), X = new Float32Array(n), Y = new Float32Array(n), inside = new Uint8Array(n);
        const holes = (small ? [[-0.27, 0.66, 2.2], [0.31, 0.8, 1.8]] : [[-0.31, 0.68, 2.9], [0.3, 0.8, 2.3]])
            .map(([x, k, r]) => ({ x: x * W / k, y: D / k, r: r * a }));
        // The same scatter every time: a mesh is not a grid
        const jitter = (i, j, s) => { const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return (v - Math.floor(v) - 0.5) * 0.42 * a; };
        for (let j = 0, q = 0; j <= rows; j++) for (let i = -cols; i <= cols; i++, q++) {
            X[q] = (i + (j % 2 ? 0.5 : 0)) * a + jitter(i, j, 0);
            Y[q] = front + j * a + jitter(i, j, 1);
        }
        const len = (p, q) => Math.hypot(X[p] - X[q], Y[p] - Y[q]);
        const faces = [];
        for (let j = 0; j < rows; j++) for (let i = 0; i < wide - 1; i++) {
            const p = j * wide + i, q = p + 1, r = p + wide, s = r + 1;
            if (len(p, s) < len(q, r)) faces.push(p, q, s, p, s, r); else faces.push(p, q, r, q, s, r);
        }
        for (const h of holes) cut(h);
        // A round hole: where an edge crosses the circle, its nearer end moves onto it (inside: 1 in
        // the hole, 2 on its edge). Then the triangles around it are evened out.
        function cut(h) {
            const off = q => Math.hypot(X[q] - h.x, Y[q] - h.y) - h.r, near = [], round = new Map();
            for (let t = 0; t < faces.length; t += 3) if (Math.abs(off(faces[t])) < 5 * a || off(faces[t]) < 0) near.push([faces[t], faces[t + 1], faces[t + 2]]);
            const meet = (p, q) => { round.has(p) ? round.get(p).add(q) : round.set(p, new Set([q])); };
            for (const [p, q, r] of near) for (const [i, j] of [[p, q], [q, r], [r, p]]) { meet(i, j); meet(j, i); }
            for (const q of round.keys()) if (off(q) < 0) inside[q] = 1;
            for (const [p, all] of round) for (const q of all) {
                if (inside[p] !== 1 || inside[q] !== 0) continue;
                const c = -off(p) < off(q) ? p : q, d = off(c) + h.r || 1;
                X[c] = h.x + (X[c] - h.x) * h.r / d; Y[c] = h.y + (Y[c] - h.y) * h.r / d;
                inside[c] = 2;
                if (c === p) break;
            }
            const ring = [...round.keys()].filter(q => inside[q] === 2 && [...round.get(q)].some(p => inside[p] === 0));
            for (const q of round.keys()) if (inside[q] === 2 && !ring.includes(q)) inside[q] = 1;
            const angle = q => Math.atan2(Y[q] - h.y, X[q] - h.x);
            ring.sort((p, q) => angle(p) - angle(q));
            const turn = ring.reduce((s, q, i) => s + angle(q) - i * 2 * Math.PI / ring.length, 0) / ring.length;
            ring.forEach((q, i) => { const w = turn + i * 2 * Math.PI / ring.length; X[q] = h.x + Math.cos(w) * h.r; Y[q] = h.y + Math.sin(w) * h.r; });
            for (let k = 0; k < 12; k++) for (const [p, all] of round) {
                if (inside[p] || off(p) > 3.2 * a) continue;
                let x = 0, y = 0, m = 0;
                for (const q of all) if (inside[q] !== 1) { x += X[q]; y += Y[q]; m++; }
                X[p] += (x / m - X[p]) * 0.5; Y[p] += (y / m - Y[p]) * 0.5;
            }
        }
        // What the equations need of it, for every edge p–q: how strongly it diffuses, and how much
        // wind (one along x, one along y) blows over it either way
        const tri = [], index = new Map(), from = [], to = [], times = [], pull = [], ax = [], bx = [], ay = [], by = [], xx = [], xy = [], yy = [];
        const mass = new Float32Array(n), key = (p, q) => p < q ? p * n + q : q * n + p;
        const seen = q => Math.abs(X[q]) * D / Y[q] < half;
        // The wind goes round a hole as an ideal fluid round a cylinder
        const wind = (x, y) => {
            const o = [1, 0, 0, 1];
            for (const h of holes) {
                const dx = x - h.x, dy = y - h.y, d2 = dx * dx + dy * dy, k = h.r * h.r / d2;
                o[0] += k * (1 - 2 * dx * dx / d2); o[1] -= k * 2 * dx * dy / d2;
                o[2] -= k * 2 * dx * dy / d2; o[3] += k * (1 - 2 * dy * dy / d2);
            }
            return o;
        };
        const add = (p, q, r) => {
            if (inside[p] === 1 || inside[q] === 1 || inside[r] === 1 || (inside[p] && inside[q] && inside[r])) return;
            if (!seen(p) && !seen(q) && !seen(r)) return;
            const two = (X[q] - X[p]) * (Y[r] - Y[p]) - (X[r] - X[p]) * (Y[q] - Y[p]), area = Math.abs(two) / 2;
            if (area < a * a * 0.03) return;
            tri.push(p, q, r);
            const w = wind((X[p] + X[q] + X[r]) / 3, (Y[p] + Y[q] + Y[r]) / 3), fast = Math.hypot(w[0], w[1]) || 1;
            const c = [p, q, r], gx = [], gy = []; // the gradients of the three shape functions
            for (let k = 0; k < 3; k++) { const i = c[(k + 1) % 3], j = c[(k + 2) % 3]; gx.push((Y[i] - Y[j]) / two); gy.push((X[j] - X[i]) / two); mass[c[k]] += area / 3; }
            for (let k = 0; k < 3; k++) {
                let i = k, j = (k + 1) % 3;
                if (c[i] > c[j]) [i, j] = [j, i];
                const id = key(c[i], c[j]);
                let e = index.get(id);
                if (e === undefined) { index.set(id, e = from.length); from.push(c[i]); to.push(c[j]); for (const l of [times, pull, ax, bx, ay, by, xx, xy, yy]) l.push(0); }
                times[e]++;
                pull[e] -= area * (gx[i] * gx[j] + gy[i] * gy[j]);
                ax[e] += area / 3 * (w[0] * gx[j] + w[1] * gy[j]); bx[e] += area / 3 * (w[0] * gx[i] + w[1] * gy[i]);
                ay[e] += area / 3 * (w[2] * gx[j] + w[3] * gy[j]); by[e] += area / 3 * (w[2] * gx[i] + w[3] * gy[i]);
                // Streamline diffusion: it steadies the solution along the wind, and nowhere else
                const g = area * a * 0.3 / fast, xi = w[0] * gx[i] + w[1] * gy[i], xj = w[0] * gx[j] + w[1] * gy[j], yi = w[2] * gx[i] + w[3] * gy[i], yj = w[2] * gx[j] + w[3] * gy[j];
                xx[e] -= g * xi * xj; xy[e] -= g * (xi * yj + yi * xj); yy[e] -= g * yi * yj;
            }
        };
        for (let t = 0; t < faces.length; t += 3) add(faces[t], faces[t + 1], faces[t + 2]);
        const load = new Float32Array(n), light = new Float32Array(n), out = new Float32Array(n), used = [], ends = [];
        for (let e = 0; e < from.length; e++) { load[from[e]] += pull[e]; load[to[e]] += pull[e]; }
        let fastest = 0;
        for (let q = 0; q < n; q++) {
            if (!mass[q]) continue;
            used.push(q);
            light[q] = 1 / mass[q];
            fastest = Math.max(fastest, 2 * load[q] / mass[q]);
            // The way out, 0 to 1
            out[q] = clamp(Math.max((Math.abs(X[q]) * D / Y[q] - half + 60) / 130, (Y[q] - far + 5 * a) / (5 * a), (front + 4 * a - Y[q]) / (4 * a))) ** 2;
            if (out[q]) ends.push(q);
        }
        // The triangles for the graphics card
        const data = new Float32Array(tri.length * 9);
        for (let t = 0, o = 0; t < tri.length; t += 3) {
            const c = [tri[t], tri[t + 1], tri[t + 2]], rim = [0, 1, 2].map(k => { const i = c[(k + 1) % 3], j = c[(k + 2) % 3]; return +(inside[i] === 2 && inside[j] === 2 && times[index.get(key(i, j))] === 1); });
            for (let k = 0; k < 3; k++) {
                data.set([X[c[k]], Y[c[k]], c[k], +(k === 0), +(k === 1), +(k === 2), ...rim], o);
                o += 9;
            }
        }
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        const high = Math.ceil(n / across);
        texels = new Float32Array(across * high);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, across, high, 0, gl.RED, gl.FLOAT, texels);
        const real = l => new Float32Array(l);
        return { a, n, front, wide, cols, rows, X, Y, from: new Int32Array(from), to: new Int32Array(to), pull: real(pull), ax: real(ax), bx: real(bx), ay: real(ay), by: real(by), xx: real(xx), xy: real(xy), yy: real(yy), mass, light, load, out, used: new Int32Array(used), ends: new Int32Array(ends), fastest, vertices: tri.length, u: real(n), v: real(n), f: real(n) };
    }

    function lay() {
        const page = document.documentElement, wide = page.clientWidth, y = r => r + window.scrollY;
        const text = copyright.getBoundingClientRect(), group = document.querySelector('.button-group').getBoundingClientRect();
        const line = y(text.top) - 4, room = line - y(group.bottom), ratio = Math.min(2, window.devicePixelRatio || 1);
        const size = [wide, Math.round(line), Math.round(room), ratio].join();
        if (lay.size === size) return;
        lay.size = size;
        W = wide; dpr = ratio; small = W < 700;
        V = clamp(room * 1.06, 120, small ? 210 : 300);
        tall = small ? clamp(V * 0.33, 36, 60) : clamp(V * 0.5, 60, 120);
        D = small ? 330 : 520; far = D * 3.3;
        const up = Math.round(tall * 1.7), end = Math.round(line + 6);
        top = Math.max(0, Math.round(line - V - up));
        horizon = line - V - top;
        H = end - top;
        fade = [line - top - V * 0.2, line - top];
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        canvas.style.cssText = `top:${top}px;width:${W}px;height:${H}px`;
        gl.viewport(0, 0, canvas.width, canvas.height);
        mesh = build(small ? 21 : W > 1700 ? 33 : 29);
        enter(which);
    }

    /* === THE PROBLEMS ===
       u is what is shown (1 is one height of a hill), v its partner where there is one. tone: the
       colour of 0, how fast it changes, how strong the lines of equal height are. Lengths go
       by a, the side of a triangle, so that a phone sees the same as a wide window. */
    const i = t => `<i>${t}</i>`, d = '<i class="d">∂</i>', frac = (p, q) => `<span class="frac"><span>${p}</span><span>${q}</span></span>`;
    let which = 0, age = 0, still = 0, drops = [], hand = null, scene = null;

    // Σ over the neighbours of (their value − its own), weighted: the Laplacian times the mass
    function spread(u, f) {
        const { from, to, pull } = mesh;
        f.fill(0);
        for (let e = 0; e < pull.length; e++) {
            const p = from[e], q = to[e], w = pull[e] * (u[q] - u[p]);
            f[p] += w; f[q] -= w;
        }
    }
    // The nodes around a place, and how near they are: 1 to 0
    function near(x, y, r, each) {
        const { a, front, wide, cols, rows, X, Y, light } = mesh, m = Math.ceil(r * 2.6 / a) + 1, i0 = Math.round(x / a) + cols, j0 = Math.round((y - front) / a);
        for (let j = Math.max(0, j0 - m); j <= Math.min(rows, j0 + m); j++) for (let i = Math.max(0, i0 - m); i <= Math.min(wide - 1, i0 + m); i++) {
            const q = j * wide + i, d = ((X[q] - x) ** 2 + (Y[q] - y) ** 2) / (r * r);
            if (light[q] && d < 6.8) each(q, Math.exp(-d / 2));
        }
    }
    // A place on the sheet by where it is seen: x from -0.5 to 0.5 across, k from 0 (far) to 1 (near)
    const seenAt = (x, k) => [x * W / k, D / k];
    // What clicks have set going: each for `last` seconds
    const falling = (s, last, each) => {
        for (const d of drops) { each(d, d.t / last); d.t += s; }
        drops = drops.filter(d => d.t < last);
    };

    const PROBLEMS = [
        {
            says: `−Δ${i('φ')} = ${frac(i('ρ'), i('ε'))}`, about: 'The potential of electric charges',
            hold: 14, tone: [0.42, 0.5, 0.75],
            start() { this.r = mesh.f.slice(); this.p = mesh.f.slice(); this.b = mesh.f.slice(); this.own = []; },
            // Conjugate gradients, from the last solution on: the charges move slowly, so a few steps do
            go(dt, steps = 14) {
                const { u, f, mass, load, out, used, a } = mesh, { r, p, b } = this, t = age, on = calm.matches ? 1 : ease(clamp(age / 1.5));
                falling(0, 1, (d) => { d.t = 2; this.own.push({ x: d.x, y: d.y, q: this.own.length % 2 ? -1 : 1, born: age }); if (this.own.length > 5) this.own.shift(); });
                b.fill(0);
                const put = (x, y, q) => near(x, y, 1.15 * a, (k, w) => { b[k] += q * w * mass[k] / (a * a) * 0.29; });
                put(...seenAt(-0.27 + 0.07 * Math.cos(t * 0.5), 0.51 + 0.05 * Math.sin(t * 0.5)), on * 1.2);
                put(...seenAt(0.05 + 0.1 * Math.sin(t * 0.37), 0.52 - 0.05 * Math.cos(t * 0.6)), on * -1.2);
                put(...seenAt(0.3 + 0.05 * Math.sin(t * 0.45 + 1), 0.56 + 0.09 * Math.cos(t * 0.52)), on);
                for (const c of this.own) put(c.x, c.y, c.q * ease(clamp((age - c.born) / 0.4)));
                if (hand) { hand.power = clamp(hand.power + (age - hand.at < 0.8 ? dt : -dt) * 2.5); put(hand.x, hand.y, 0.8 * hand.power); }
                const own = q => load[q] + 40 * out[q] * mass[q] / (a * a), dot = (x, y) => { let s = 0; for (const q of used) s += x[q] * y[q]; return s; };
                spread(u, f);
                let rz = 0;
                for (const q of used) { r[q] = b[q] + f[q] - (own(q) - load[q]) * u[q]; p[q] = r[q] / own(q); rz += r[q] * p[q]; }
                for (let k = 0; k < steps && rz > 1e-10; k++) {
                    spread(p, f);
                    for (const q of used) f[q] = (own(q) - load[q]) * p[q] - f[q];
                    const up = rz / dot(p, f);
                    let next = 0;
                    for (const q of used) { u[q] += up * p[q]; r[q] -= up * f[q]; next += r[q] * r[q] / own(q); }
                    for (const q of used) p[q] = r[q] / own(q) + next / rz * p[q];
                    rz = next;
                }
            },
            stir(x, y) { hand = { x, y, at: age, power: hand?.power || 0 }; },
        },
        {
            says: `${frac(d + i('u'), d + i('t'))} = ${i('α')}Δ${i('u')} + ${i('q')}`, about: 'Heat spreading through a plate',
            hold: 14, tone: [0.04, 0.85, 0.55],
            go(dt) {
                const { u, f, light, out, used, ends, a, fastest } = mesh, k = 2.6 * a * a, n = Math.ceil(dt * k * fastest / 1.6), s = dt / n;
                for (let j = 0; j < n; j++) {
                    spread(u, f);
                    for (const q of used) u[q] += f[q] * light[q] * k * s;
                    for (const q of ends) u[q] /= 1 + 6 * out[q] * s;
                    const t = age + j * s, [x, y] = seenAt(-0.36 * Math.cos(t * 0.62), 0.63 + 0.17 * Math.sin(t * 1.5));
                    near(x, y, 1.2 * a, (q, w) => { u[q] += 6.4 * Math.min(1, t) * w * s; });
                    falling(s, 0.3, (d) => near(d.x, d.y, 1.5 * a, (q, w) => { u[q] += 4.5 * d.size * w * s; }));
                }
            },
            stir(x, y, far) { const { u } = mesh; near(x, y, 1.1 * mesh.a, (q, w) => { u[q] += Math.min(0.3, far * 0.005) * w * Math.max(0, 1 - u[q] / 1.6); }); },
        },
        {
            says: `${frac(d + '²' + i('u'), d + i('t') + '²')} = ${i('c')}²Δ${i('u')}`, about: 'Waves scattered by obstacles',
            hold: 15, tone: [0.42, 0.8, 0],
            start() { // a packet of plane waves comes from the left; when it reaches each node of the ends:
                const { X, Y, a, ends } = mesh, c = this.c = 15 * a;
                this.late = new Float32Array(ends.length);
                const from = seenAt(-0.56, 0.72), way = (x, y) => (x * 0.95 - y * 0.31) / c;
                ends.forEach((q, k) => { this.late[k] = way(X[q], Y[q]) - way(...from) + 0.5; });
                this.step = 1.5 / (c * Math.sqrt(mesh.fastest));
            },
            go(dt) {
                const { u, v, f, light, out, used, ends } = mesh, n = Math.ceil(dt / this.step), s = dt / n, c2 = this.c ** 2, W0 = 11.5;
                for (let k = 0; k < n; k++) {
                    spread(u, f);
                    for (const q of used) v[q] = v[q] * (1 - 0.12 * s) + f[q] * light[q] * c2 * s;
                    ends.forEach((q, j) => { // the ends follow the packet alone, and so swallow what the holes send back
                        let t = age - this.late[j];
                        t -= Math.round(Math.max(0, t) / 3) * 3;
                        const g = 16 * out[q] * s, in0 = Math.abs(t) < 1.4 ? 0.85 * W0 * Math.cos(W0 * t) * Math.exp(-t * t * 4) : 0;
                        v[q] = (v[q] + g * in0) / (1 + g);
                    });
                    falling(s, 0.3, (d, t) => near(d.x, d.y, 1.45 * mesh.a, (q, w) => { v[q] -= Math.sin(t * Math.PI * 2) * 46 * d.size * w * s; }));
                    for (const q of used) u[q] += v[q] * s;
                }
            },
            stir(x, y, far, fast) { const { v } = mesh; near(x, y, 1.1 * mesh.a, (q, w) => { v[q] = Math.max(-8, v[q] - Math.min(fast, 1200) * 0.0011 * w); }); },
        },
        {
            says: `${frac(d + i('c'), d + i('t'))} + ${i('v')} · ∇${i('c')} = ${i('D')}Δ${i('c')}`, about: 'Smoke carried by the wind',
            hold: 17, tone: [0.04, 1.3, 0.35], lift: 0.62,
            go(dt) {
                const { u, f, light, out, used, ends, a, from, to, pull, ax, bx, ay, by, xx, xy, yy } = mesh, k = 0.12 * a * a, U = 9 * a, n = Math.ceil(dt / 0.02), s = dt / n;
                for (let j = 0; j < n; j++) {
                    const t = age + j * s, V = U * (0.62 * Math.sin(t * 1.3 + 0.6) + 0.2 * Math.sin(t * 3.1)), F = Math.hypot(U, V);
                    f.fill(0);
                    for (let e = 0; e < pull.length; e++) {
                        const p = from[e], q = to[e], d = u[q] - u[p], w = (k * pull[e] + (U * U * xx[e] + U * V * xy[e] + V * V * yy[e]) / F) * d;
                        f[p] += w - (U * ax[e] + V * ay[e]) * d;
                        f[q] -= w - (U * bx[e] + V * by[e]) * d;
                    }
                    for (const q of used) u[q] = Math.max(0, u[q] + f[q] * light[q] * s);
                    for (const q of ends) u[q] /= 1 + 5 * out[q] * s;
                    for (const [x, d] of [[-0.43, 0.74], [-0.25, 0.5]]) near(...seenAt(x, d), a, (q, w) => { u[q] += 5.4 * w * s; });
                    falling(s, 0.5, (d) => near(d.x, d.y, 1.5 * a, (q, w) => { u[q] += 3.4 * d.size * w * s; }));
                }
            },
            stir(x, y, far) { const { u } = mesh; near(x, y, 1.1 * mesh.a, (q, w) => { u[q] += Math.min(0.25, far * 0.004) * w * Math.max(0, 1 - u[q] / 1.4); }); },
        },
        {
            says: `${frac(d + i('u'), d + i('t'))} = ${i('D')}Δ${i('u')} + ${i('f')} (${i('u')}, ${i('v')})`, about: 'Electrical waves in the heart',
            hold: 18, tone: [0.04, 0.9, 0],
            start() { // a wave that is broken off in the middle: its end curls up into a spiral
                const { u, v, X, Y, used, a } = mesh, y0 = D / 0.62;
                for (const q of used) {
                    if (X[q] > -7 * a && X[q] < -2 * a && Y[q] > y0) u[q] = 1;
                    if (X[q] <= -5 * a && Y[q] > y0) v[q] = 0.45;
                }
            },
            go(dt) {
                const { u, v, f, light, out, used, ends, a, fastest } = mesh, L2 = (a / 0.6) ** 2, T = dt / 0.5, n = Math.ceil(T * L2 * fastest / 1.5), s = T / n;
                for (let j = 0; j < n; j++) {
                    spread(u, f);
                    for (const q of used) {
                        const x = u[q], y = v[q];
                        v[q] = y + (x - y) * s;
                        u[q] = clamp(x + x * (1 - x) * (x - (y + 0.03) / 0.8) / 0.04 * s + f[q] * light[q] * L2 * s);
                    }
                    for (const q of ends) u[q] /= 1 + 3 * out[q] * s;
                    falling(s, 0.1, (d) => near(d.x, d.y, 1.9 * a, (q, w) => { if (w > 0.4) u[q] = 1; }));
                }
            },
            stir() { /* only a click sets off a beat */ },
        },
    ];

    function enter(n) {
        which = n % PROBLEMS.length;
        scene = PROBLEMS[which];
        age = 0; still = 0; drops = []; hand = null;
        mesh.u.fill(0); mesh.v.fill(0);
        scene.start?.();
        if (calm.matches) { drops = []; scene.go(0, 400); }
    }
    const drop = (x, y, size = 1) => {
        if (drops.length > 7) drops.shift();
        drops.push({ x, y, t: 0, size });
        still = Math.max(still, age + 6); // it stays for as long as it is played with
    };

    /* === THE PICTURE === */
    const FLAT = 1.1; // s: the sheet lies down before the next problem
    let time = 0, born = 0, said = '', tone = null;
    function draw(dt = 0) {
        const set = document.documentElement.dataset.theme, night = set === 'dark' || (set !== 'light' && dark.matches), C = COLOURS[night ? 'dark' : 'light'];
        const old = calm.matches ? 99 : time - born, left = Math.max(scene.hold, still) - age;
        const up = calm.matches ? 1 : ease(clamp(left / FLAT)) * ease(clamp(old / 1.6)), { u, used } = mesh;
        for (const q of used) texels[q] = up * tall * (scene.lift || 1) * soft(u[q]);
        tone = tone && dt ? tone.map((v, k) => v + (scene.tone[k] - v) * Math.min(1, dt * 3.5)) : scene.tone.slice();
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, across, texels.length / across, gl.RED, gl.FLOAT, texels);
        gl.uniform1i(U.heights, 0);
        gl.uniform4f(U.view, W, H, W / 2, horizon);
        gl.uniform3f(U.lens, D, V, far);
        for (const name of ['back', 'low', 'mid', 'high', 'top']) gl.uniform3fv(U[name], C[name]);
        gl.uniform3f(U.look, C.line, C.fill, tall);
        gl.uniform3f(U.tone, ...tone);
        gl.uniform3f(U.ends, fade[0], fade[1], calm.matches ? 1e5 : (W / 2 + 170) * ease(clamp(old / 1.7)) + (old > 1.7 ? 1e4 : 0));
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.vertices);

        // What it is, in writing
        const { says, about } = left < FLAT / 2 ? PROBLEMS[(which + 1) % PROBLEMS.length] : scene;
        if (about !== said) {
            said = about;
            const write = () => { label.innerHTML = `<span class="equation">${says}</span><span class="about">${about}</span>`; };
            if (!label.textContent || calm.matches) write();
            else {
                label.classList.add('gone');
                setTimeout(() => { write(); label.classList.remove('gone'); }, 260);
            }
        }
    }

    /* === THE CLOCK === */
    let last = 0, awake = 0, inView = true;
    const frame = (now) => {
        awake = requestAnimationFrame(frame);
        if (now - last < 15) return; // 60 a second are enough
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        time += dt; age += dt;
        if (age > Math.max(scene.hold, still)) enter(which + 1);
        scene.go(dt);
        draw(dt);
    };
    const go = () => {
        cancelAnimationFrame(awake);
        awake = 0;
        if (gl.isContextLost()) return;
        if (calm.matches) { enter(0); draw(); }
        else if (inView) {
            last = performance.now();
            awake = requestAnimationFrame(frame);
        }
    };

    /* === THE VISITOR === */
    // The place on the sheet (lying flat) under a point of the page
    const under = (x, y) => {
        const k = clamp((y - top - horizon) / V, 0.36, 1);
        return [(x - W / 2) / k, D / k];
    };
    let px = 0, py = 0, pt = -1;
    window.addEventListener('pointermove', (e) => {
        const x = e.pageX, y = e.pageY, dt = (e.timeStamp - pt) / 1000, far = pt < 0 || dt > 0.1 ? 0 : Math.hypot(x - px, y - py);
        px = x; py = y; pt = e.timeStamp;
        if (far && !calm.matches && y - top > horizon + V * 0.16) scene.stir(...under(x, y), far, far / Math.max(dt, 0.004));
    }, { passive: true });
    document.addEventListener('click', (e) => {
        if (calm.matches || !e.detail || e.target.closest('a, button, #cat-companion, [role="dialog"]')) return;
        drop(...under(e.pageX, e.pageY));
    });

    /* === THE PAGE === */
    const again = () => { lay(); if (calm.matches || !awake) draw(); };
    lay();
    go();
    new ResizeObserver(again).observe(document.body);
    window.addEventListener('resize', again);
    new IntersectionObserver((list) => { inView = list.at(-1).isIntersecting; go(); }).observe(canvas);
    new MutationObserver(() => draw()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    dark.addEventListener('change', () => draw());
    calm.addEventListener('change', go);
    canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(awake); awake = 0; canvas.style.display = label.style.display = 'none'; });

    // In the console: Surface.show(1 to 5), Surface.drop(x, y) in px of the page, Surface.state
    window.Surface = {
        show: (n) => enter(n - 1),
        drop: (x, y) => drop(...under(x, y)),
        get state() {
            let lowest = 0, highest = 0;
            for (const q of mesh.used) { lowest = Math.min(lowest, mesh.u[q]); highest = Math.max(highest, mesh.u[q]); }
            return { problem: which + 1, about: scene.about, age: +age.toFixed(1), lowest: +lowest.toFixed(2), highest: +highest.toFixed(2), nodes: mesh.used.length, triangles: mesh.vertices / 3, W, H, V: Math.round(V), tall: Math.round(tall) };
        },
    };
})();
