/* The sea at the foot of the page.

   A slow, heavy swell under a low sun, a lighthouse on its rock, and a small boat that rides it.
   The waves are worked out as water does it: the surface is a sum of cosines, the eigenfunctions of
   the problem with a wall at each edge of the page,

       η(x, t) = Σ aₙ(t) cos(kₙ x),   kₙ = nπ / L,   aₙ″ + 2γₙ aₙ′ + ωₙ² aₙ = fₙ(t),   ωₙ² = g kₙ

   and each term goes on by itself, exactly, however long a frame takes (move). As ω goes with the
   root of k, a long wave travels faster than a short one: what a click throws up runs apart, the long
   swell ahead and the ripples after it.
   • The wave in front is drawn as a figure in a book has it (maths): the hatched walls at x = 0 and
     x = L, the level of the water at rest, an arrow from there to the surface at every so many px, the
     wavelength, and at either wall the tangent, which stays level however high the water stands: that
     is the condition there, ∂η/∂x = 0. All of it is read from the wave itself, so a click shows how
     a swell runs to the walls and comes back.
   • A click (or a tap) beside the links heaves the water up there, slowly, with a deep, soft whoosh.
     The sound is made here too, and the button beside the one for the theme turns it off.
   • The pointer pushes the water that it moves through.
   • The boat is heavy: it follows the water under the whole of its keel, a little late. The cat
     companion sits in it, on a wide enough window, and turns with it; its words stay where they are.
   • In the dark theme the sun is gone and it is night: a crescent moon high in the sky and its light on
     the water, stars, and the lighthouse turns its beam.
   • Snow dissolves in it at Christmas (js/holidays.js on bredliplaku.com).

   It is one canvas behind the page, which clicks go through; it is made here, so without scripts
   there is none. prefers-reduced-motion: it is a still picture. */
(() => {
    'use strict';
    const footer = document.querySelector('.footer'), copyright = footer?.querySelector('.copyright');
    if (!copyright) return;

    const TAU = Math.PI * 2, G = 250;           // px/s²: at this size, the weight of a real sea
    const STEP = 8, TALL = 26;                  // px: between two points of the surface; no wave is higher
    const COLOURS = {
        light: { line: '63, 81, 181', ink: 0.36, sea: '63, 81, 181', deep: [0.05, 0.065, 0.08, 0.11], pink: '216, 27, 130', glow: 0.2, glitter: '216, 27, 130', shine: 0.34, wall: '255, 255, 255', paper: '#ffffff', lamp: '216, 27, 130' },
        dark: { line: '140, 158, 255', ink: 0.4, sea: '96, 118, 224', deep: [0.07, 0.085, 0.1, 0.13], pink: '244, 114, 182', glow: 0.16, glitter: '206, 217, 255', shine: 0.42, wall: '29, 35, 49', paper: '#0c0e14', lamp: '255, 226, 168' },
    };
    // The layers, from the horizon to the front: how far down (0 to 1), how much of the waves, how far
    // their crests are shifted (px), and how high their own slow swell is (px)
    const LAYERS = [[0, 0.05, 0, 0.6], [0.3, 0.4, 140, 2.8], [0.62, 0.75, 40, 4.6], [1, 1, 0, 7.5]];
    const FRONT = LAYERS.length - 1;
    // The swell of the front one, as terms of the same sum: about how long each wave is (px), how much of
    // it, and when. There are five so that the water is never flat. How fast each goes up and down
    // follows from its length, ω = √(g k), as for the waves of a click, only PACE times slower.
    const OWN = [[330, 0.75, 0.4], [400, 0.6, 1.97], [520, 0.55, 3.6], [270, 0.4, 5.1], [190, 0.18, 1]], PACE = 3.5;
    const DECK = 2;                             // the boat is on this one

    const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
    canvas.className = 'sea';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(canvas);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const dark = window.matchMedia('(prefers-color-scheme: dark)');
    const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
    const ease = (v) => v * v * (3 - 2 * v);

    let W = 0, H = 0, top = 0, sharp = 0;       // px: the canvas, and its top on the page; its dots in a px
    let far = 0, near = 0, small = false;       // px: the horizon and the front, in the canvas
    let wall = 0;                               // px: how thick the walls of the front one are
    let sun = { x: 0, r: 0 }, moon = sun, night = false, modes = [], tower = null, boat = null, cat = null, stars = [], gulls = [];
    let N = 0, M = 0, a = new Float64Array(0), b = a, table = a, eta = a; // the terms (a: height, b: speed / ω), the points
    let heaves = [], time = 0, born = 0, high = 0;

    /* === WHERE EVERYTHING IS === */
    function lay() {
        const page = document.documentElement, wide = page.clientWidth, from = page.getBoundingClientRect().top;
        const end = Math.floor(footer.getBoundingClientRect().bottom - from), words = Math.round(copyright.getBoundingClientRect().top - from);
        const list = document.querySelector('.button-groups'), box = list.getBoundingClientRect();
        // The end of the links (the box reaches on over the sea: bredliplaku.com/js/deck.js)
        const links = box.bottom - from - (parseFloat(list.style.getPropertyValue('--reach')) || 0);
        const set = page.dataset.theme;
        night = set === 'dark' || (set !== 'light' && dark.matches);
        const key = [wide, end, words, Math.round(links), night].join();
        if (key === lay.key) return;
        lay.key = key;
        const room = words - links;
        small = wide < 700;
        wall = small ? 5 : 9;
        const front = words - (small ? 11 : 15), horizon = words - clamp(room * 0.62, small ? 52 : 66, small ? 96 : 128);
        // On a phone they have to stand under the links; on a wider page beside them
        const light = small ? clamp(horizon - links - 20, 24, 104) : clamp((page.clientHeight - 420) * 0.42, 84, 176);
        const above = night ? horizon : Math.max(light + 34, small ? 70 : 190); // at night it has the whole sky
        W = wide; top = Math.max(0, Math.round(horizon - above)); H = end - top;
        far = Math.round(horizon) - top; near = front - top;
        canvas.style.cssText = `top:${top}px;width:${W}px;height:${H}px;--sky:${far + 2}px`;
        sun = { x: W / 2, r: clamp(horizon - links - 10, 20, small ? 40 : 74) };
        const s = small ? clamp(light / 170, 0.3, 0.56) : 1;
        tower = { x: Math.round(small ? W * 0.13 : clamp(W * 0.17, 90, W / 2 - 330)), h: light, s };
        const x = Math.round(small ? W * 0.82 : clamp(W * 0.82, W / 2 + 330, W - 130));
        if (!small && W < 940) { tower.x = 64; tower.s = 0.8; }
        boat = { x: !small && W < 940 ? W - 96 : x, s: small ? clamp((far + (near - far) * LAYERS[DECK][0] + top - links - 6) / 160, 0.32, 0.56) : 1, y: 0, turn: 0, vy: 0, vt: 0 };
        const luck = (n) => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); }; // the same on every visit
        // The moon: between the lighthouse and the links; on a phone beside the photo
        moon = small ? { x: W * 0.255, y: 62, r: 15 } : { x: Math.max(70, (tower.x + 40 + W / 2 - 230) / 2), y: clamp(page.clientHeight * 0.17, 76, 150), r: 27 };
        modes = OWN.map(([long, much, when]) => {
            const n = Math.max(1, Math.round(2 * W / (long * (small ? 0.62 : 1))));
            return { n, much, when, fast: Math.sqrt(G * k(n)) / PACE };
        });
        stars = Array.from({ length: night ? Math.round(W * far / 9500) : 0 }, (_, i) => ({ x: luck(i + 1) * W, y: luck(i + 77) ** 1.3 * (far - 16), r: 0.5 + luck(i + 9) * 0.7, p: luck(i + 31) * TAU }));
        gulls = Array.from({ length: small ? 2 : 3 }, (_, i) => ({ x: W * (0.2 + 0.27 * i) + 40 * luck(i), y: far * (small ? 0.42 : 0.5) + 26 * luck(i + 5), k: (small ? 0.75 : 1) * (0.8 + 0.4 * luck(i + 2)), p: i * 2.1, v: 9 + 5 * luck(i + 3) }));
        fill();
        aboard();
        sharp = 0;
        sharpen();
    }
    function fill() {
        N = Math.min(120, Math.max(24, Math.round(W / 14)));
        M = Math.ceil(W / STEP);
        a = new Float64Array(N + 1); b = new Float64Array(N + 1); eta = new Float64Array(M + 1);
        table = Float64Array.from({ length: 2 * M }, (_, i) => Math.cos(Math.PI * i / M)); // cos(kₙ x) at point i is table[n i]
        heaves = [];
        surface();
    }
    function sharpen() {
        const want = Math.min(window.devicePixelRatio || 1, Math.sqrt(14e6 / (W * H)));
        if (Math.abs(want - sharp) < 0.01) return;
        sharp = want;
        canvas.width = Math.round(W * sharp); canvas.height = Math.round(H * sharp);
        draw();                                 // now: it is empty after this
    }
    // js/cat-companion.js draws the cat. Its element stands still over the boat at rest, and so do its
    // words; draw() moves only the cat in it, with the boat.
    function aboard() {
        const el = window.CatCompanion?.element;
        cat = el && W >= 1000 ? el.querySelector('.cat-companion-cat') : null;
        el?.classList.toggle('on-boat', !!cat);
        if (!el) return;
        el.style.left = cat ? `${boat.x + 30}px` : '';
        el.style.top = cat ? `${top + level(DECK) - 21}px` : '';
        el.style.setProperty('--keel', cat ? '-30px' : '0px');
        if (!cat) el.querySelector('.cat-companion-cat').style.transform = '';
    }

    /* === THE WATER === */
    const k = (n) => n * Math.PI / W;
    // A push of the water, up or down, size px high and wide px to each side of x
    function push(to, x, size, wide) {
        for (let n = 1; n <= N; n++) to[n] += size * 2 * wide * Math.sqrt(TAU) / W * Math.exp(-((k(n) * wide) ** 2) / 2) * Math.cos(k(n) * x);
    }
    function move(dt) {
        for (const q of heaves) {               // slowly up, over a second or so
            const s = clamp((time - q.t) / q.long), last = q.done;
            q.done = ease(s);
            push(a, q.x, q.size * (q.done - last), q.wide);
        }
        heaves = heaves.filter((q) => q.done < 1);
        for (let n = 1; n <= N; n++) {
            const w = Math.sqrt(G * k(n)) * dt, c = Math.cos(w), s = Math.sin(w), less = Math.exp(-dt * (0.1 + 0.0022 * n * n * (1280 / W) ** 2));
            const was = a[n];
            a[n] = (was * c + b[n] * s) * less;
            b[n] = (b[n] * c - was * s) * less;
        }
        surface();
    }
    function surface() {
        high = 0;
        for (let i = 0; i <= M; i++) {
            let y = 0;
            for (let n = 1, j = i; n <= N; n++, j += i) { if (j >= 2 * M) j -= 2 * M; y += a[n] * table[j]; }
            eta[i] = TALL * Math.tanh(y / TALL);
            high = Math.max(high, Math.abs(eta[i]));
        }
    }
    const level = (i) => far + (near - far) * LAYERS[i][0];
    // How high layer i stands at x: the waves, and a swell of its own that never ends
    function at(i, x) {
        const [, much, shift, own] = LAYERS[i];
        if (i === FRONT) x = clamp((x - wall) / (W - 2 * wall)) * W; // it lies between its walls, not the edges of the page
        const p = clamp((x + shift) / STEP, 0, M), j = Math.min(M - 1, Math.floor(p)), size = own * (small ? 0.6 : 1);
        if (i === FRONT) {
            let y = 0;
            for (const o of modes) y += o.much * Math.cos(k(o.n) * x) * Math.cos(o.fast * time + o.when);
            return much * (small ? 0.75 : 1) * (eta[j] + (eta[j + 1] - eta[j]) * (p - j)) + size * y;
        }
        const t = time + i * 40;
        return much * (small ? 0.75 : 1) * (eta[j] + (eta[j + 1] - eta[j]) * (p - j))
            + size * (Math.sin(x * 0.0125 - t * 0.62 + i * 2) + 0.55 * Math.sin(x * 0.021 + t * 0.83 + i) + 0.2 * Math.sin(x * 0.052 - t * 1.2));
    }
    // The boat follows the water along its keel, as something heavy does
    function float(dt) {
        const long = 78 * boat.s, points = [-1, -0.5, 0, 0.5, 1].map((p) => at(DECK, boat.x + p * long));
        const y = points.reduce((p, q) => p + q, 0) / 5, turn = -Math.atan((points[4] - points[0] + (points[3] - points[1]) * 0.5) / (2.5 * long)) * 0.9;
        const pull = (now, v, to, w, z) => v + (w * w * (to - now) - 2 * z * w * v) * dt;
        boat.vy = pull(boat.y, boat.vy, y, 4.2, 0.75); boat.y += boat.vy * dt;
        boat.vt = pull(boat.turn, boat.vt, turn, 2.6, 0.45); boat.turn += boat.vt * dt;
        if (cat && (Math.abs(boat.vy) > 24 || Math.abs(boat.vt) > 0.22)) window.CatCompanion.mascot?.shed?.(); // the snow on it
    }

    /* === THE DRAWING === */
    function draw() {
        const C = COLOURS[night ? 'dark' : 'light'];
        const open = calm.matches ? 1 : ease(clamp((time - born) / 1.4)), ink = (v = 1) => `rgba(${C.line}, ${C.ink * v})`;
        g.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
        g.clearRect(0, 0, W, H);
        g.lineCap = g.lineJoin = 'round';
        sky(C, open);
        for (let i = 0; i < LAYERS.length; i++) {
            const y0 = level(i) + (1 - open) * 30 * (i + 1);
            if (i === 1) lighthouse(C, open, ink);
            if (i === DECK + 1) sail(C, ink, (1 - open) * 40);
            g.beginPath();
            g.moveTo(-6, y0 - at(i, 0));
            for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, y0 - at(i, x));
            g.lineWidth = i ? 1.25 : 0.9;
            g.strokeStyle = ink(0.55 + 0.45 * LAYERS[i][0]);
            g.stroke();
            g.lineTo(W + 12, H); g.lineTo(-6, H); g.closePath();
            const fade = g.createLinearGradient(0, y0 - 10, 0, H);
            fade.addColorStop(0, `rgba(${C.sea}, ${C.deep[i]})`); fade.addColorStop(1, `rgba(${C.sea}, ${C.deep[i] * 0.55})`);
            g.fillStyle = fade;
            g.fill();
            foam(C, i, y0);
        }
        glitter(C, open);
        maths(C, open);
    }
    // Short strokes under the crests, where the water is steep
    function foam(C, i, y0) {
        if (!i) return;
        g.beginPath();
        const step = small ? 34 : 46;
        for (let x = (i * 17) % step, n = 0; x < W; x += step, n++) {
            const drift = x + 9 * Math.sin(time * 0.3 + n * 1.7 + i), y = at(i, drift), steep = Math.abs(at(i, drift + 14) - at(i, drift - 14)) / 28;
            const long = (4 + 5 * ((n * 0.618) % 1)) * (0.7 + 0.3 * Math.sin(time * 0.7 + n)) + 46 * Math.min(0.5, steep), down = 6 + ((n * 0.382 * 7) % 1) * 9;
            g.moveTo(drift - long / 2, y0 + down - at(i, drift - long / 2) * 0.85);
            g.quadraticCurveTo(drift, y0 + down - y * 0.85 - 1, drift + long / 2, y0 + down - at(i, drift + long / 2) * 0.85);
        }
        g.lineWidth = 0.9;
        g.strokeStyle = `rgba(${C.line}, ${C.ink * 0.5 * (0.5 + 0.5 * LAYERS[i][0])})`;
        g.stroke();
    }
    function sky(C, open) {
        if (night) return stars.forEach((q) => {
            g.fillStyle = `rgba(230, 236, 255, ${(0.32 + 0.22 * Math.sin(time * 0.9 + q.p)) * open})`;
            g.beginPath(); g.arc(q.x, q.y, q.r, 0, TAU); g.fill();
        }), crescent(open);
        const { x, r } = sun, y = far + (1 - open) * r;
        g.save();
        g.beginPath(); g.rect(0, 0, W, far + 1); g.clip();
        const disc = g.createLinearGradient(0, y - r, 0, y);
        disc.addColorStop(0, 'rgba(255, 138, 101, 0.3)'); disc.addColorStop(1, `rgba(${C.pink}, ${C.glow})`);
        g.beginPath(); g.arc(x, y, r, 0, TAU);
        g.fillStyle = disc; g.fill();
        g.lineWidth = 1; g.strokeStyle = `rgba(${C.pink}, 0.26)`; g.stroke();
        g.restore();
        g.beginPath();
        for (const q of gulls) {
            const flap = Math.sin(time * (2.2 + high * 0.08) + q.p) * (0.35 + 0.65 * clamp(Math.sin(time * 0.35 + q.p) + high / 14)), w = 8 * q.k, up = 3.4 * q.k * (0.55 + 0.6 * flap);
            const gx = q.x, gy = q.y + 4 * Math.sin(time * 0.5 + q.p) - Math.min(16, high * 0.8);
            g.moveTo(gx - w, gy - up); g.quadraticCurveTo(gx - w * 0.45, gy - up * 1.5, gx, gy); g.quadraticCurveTo(gx + w * 0.45, gy - up * 1.5, gx + w, gy - up);
        }
        g.lineWidth = 1.2; g.strokeStyle = `rgba(${C.line}, ${0.42 * open})`; g.stroke();
    }
    function crescent(open) {
        const { x, r } = moon, y = moon.y + (1 - open) * 24, d = 0.44 * r, q = 0.84 * r; // a disc, less another one beside it
        const halo = g.createRadialGradient(x, y, r * 0.6, x, y, r * 4);
        halo.addColorStop(0, `rgba(206, 217, 255, ${0.17 * open})`); halo.addColorStop(0.35, `rgba(206, 217, 255, ${0.055 * open})`); halo.addColorStop(1, 'rgba(206, 217, 255, 0)');
        g.fillStyle = halo; g.beginPath(); g.arc(x, y, r * 4, 0, TAU); g.fill();
        g.save();
        g.translate(x, y); g.rotate(-0.45);
        g.fillStyle = `rgba(206, 217, 255, ${0.07 * open})`; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); // its dark side
        const cut = (d * d + r * r - q * q) / (2 * d), out = Math.acos(cut / r), into = Math.acos((cut - d) / q);
        g.beginPath(); g.arc(0, 0, r, out, TAU - out); g.arc(d, 0, q, -into, into, true); g.closePath();
        g.fillStyle = `rgba(238, 241, 255, ${0.88 * open})`; g.fill();
        g.fillStyle = `rgba(140, 158, 255, ${0.3 * open})`;
        for (const [a, b, c] of [[-0.74, -0.2, 0.09], [-0.66, 0.22, 0.13], [-0.4, 0.66, 0.08], [-0.46, -0.62, 0.07]]) { g.beginPath(); g.arc(a * r, b * r, c * r, 0, TAU); g.fill(); }
        g.restore();
    }
    // The light of the sun, or the moon, on the water: broken by it, and wider towards the front
    function glitter(C, open) {
        g.beginPath();
        const rows = small ? 9 : 13, from = night ? { x: moon.x, r: small ? 17 : 34 } : sun;
        for (let n = 0; n < rows; n++) {
            const p = (n + 0.6) / rows, y = far + (near + 4 - far) * p, i = Math.min(LAYERS.length - 1, Math.floor(p * LAYERS.length));
            for (const s of [-1, 0, 1]) {
                const v = Math.sin(n * 12.9 + s * 78.2) * 43758.5, any = v - Math.floor(v), wide = from.r * (0.35 + 0.55 * p);
                const long = (5 + 15 * any) * (small ? 0.7 : 1) * (0.55 + 0.45 * Math.sin(time * (0.8 + any) + n + s * 2)), x = from.x + s * wide * (0.5 + 0.5 * any) + 4 * Math.sin(time * 0.6 + n * 1.3);
                if (long < 2) continue;
                const lift = at(i, x) * p;
                g.moveTo(x - long / 2, y - lift); g.lineTo(x + long / 2, y - lift);
            }
        }
        g.lineWidth = 1.3; g.strokeStyle = `rgba(${C.glitter}, ${C.shine * open})`; g.stroke();
    }
    // The wave in front as a figure: what it is measured from, how it moves, and what holds at its ends
    const SERIF = '"STIX Two Text", "Cambria Math", Cambria, "Times New Roman", Times, serif';
    // A formula, its runs one after the other: i italic, r upright, _ below the line, S a sum
    function formula(runs, x, y, size, side = 1) {
        const font = (kind) => `${kind === 'i' ? 'italic ' : ''}${kind === '_' ? size * 0.68 : kind === 'S' ? size * 1.35 : size}px ${SERIF}`;
        const wide = runs.map(([text, kind]) => { g.font = font(kind); return g.measureText(text).width + (kind === 'S' ? size * 0.22 : 0); });
        if (side < 0) x -= wide.reduce((p, q) => p + q, 0);
        g.textAlign = 'left'; g.textBaseline = 'alphabetic';
        runs.forEach(([text, kind], i) => {
            g.font = font(kind);
            g.fillText(text, x, y + (kind === '_' ? size * 0.22 : kind === 'S' ? size * 0.12 : 0));
            x += wide[i];
        });
        return x;
    }
    function maths(C, open) {
        const y0 = level(FRONT) + (1 - open) * 30 * LAYERS.length, water = (x) => y0 - at(FRONT, x), pen = (v) => `rgba(${C.line}, ${v * open})`, red = (v) => `rgba(${C.pink}, ${v * open})`;
        const thick = wall, high = small ? 23 : 50;
        // The level at rest
        g.beginPath(); g.moveTo(thick, y0); g.lineTo(W - thick, y0);
        g.setLineDash([2, 5]); g.lineWidth = 1; g.strokeStyle = pen(0.45); g.stroke(); g.setLineDash([]);
        // The walls
        g.save();
        g.beginPath(); g.rect(0, y0 - high, thick, H); g.rect(W - thick, y0 - high, thick, H); g.clip();
        g.beginPath();
        for (let y = y0 - high - thick; y < H + thick; y += small ? 5 : 7) { g.moveTo(-1, y + thick + 1); g.lineTo(thick + 1, y - 1); g.moveTo(W - thick - 1, y + thick + 1); g.lineTo(W + 1, y - 1); }
        g.lineWidth = 0.9; g.strokeStyle = pen(0.4); g.stroke();
        g.restore();
        g.beginPath(); g.moveTo(thick, y0 - high); g.lineTo(thick, H); g.moveTo(W - thick, y0 - high); g.lineTo(W - thick, H);
        g.lineWidth = 1.3; g.strokeStyle = pen(0.7); g.stroke();
        // From there to the surface: longer arrows are stronger too. None behind the two buttons.
        const parts = Math.round(W / (small ? 21 : 32));
        g.lineWidth = 1.2;
        for (let n = 1; n < parts; n++) {
            const x = W * n / parts, y = water(x), h = y0 - y, long = Math.abs(h), head = Math.min(4, long * 0.45), way = Math.sign(h);
            if (long < 1.6 || Math.abs(x - W / 2) < 58) continue;
            g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y);
            g.moveTo(x - head * 0.75, y + way * head); g.lineTo(x, y); g.lineTo(x + head * 0.75, y + way * head);
            g.strokeStyle = red(0.2 + 0.5 * Math.min(1, long / 9)); g.stroke();
        }
        // The tangents at the walls
        const flat = small ? 15 : 26;
        g.beginPath();
        for (const [x, way] of [[thick, 1], [W - thick, -1]]) { g.moveTo(x, water(x)); g.lineTo(x + way * flat, water(x)); }
        g.lineWidth = 2; g.strokeStyle = red(0.8); g.stroke();
        g.fillStyle = red(0.9);
        for (const x of [thick, W - thick]) { g.beginPath(); g.arc(x, water(x), 2.6, 0, TAU); g.fill(); }
        // The words: what holds at the walls, the length of a term of the swell (the
        // largest that ends before the copyright), the sum
        const size = small ? 11.5 : 15, edge = thick + (small ? 5 : 9);
        const slope = (end) => [['∂η', 'i'], ['/', 'r'], ['∂x', 'i'], [' (', 'r'], [end, end === '0' ? 'r' : 'i'], [', ', 'r'], ['t', 'i'], [') = 0', 'r']];
        g.fillStyle = pen(0.85);
        formula(slope('0'), edge, y0 - high + size * 0.7, size);
        // Not over the hull, where the boat is close to the wall
        if (small || boat.x + 104 * boat.s < W - edge - size * 6.6) formula(slope('L'), W - edge, y0 - high + size * 0.7, size, -1);
        if (W < 900) return;
        const long = (n) => thick + 2 * (W - 2 * thick) / n, n = modes.find((o) => long(o.n) < W / 2 - 200)?.n, to = long(n), dim = Math.min(H - 12, y0 + 27);
        if (!n) return;
        g.beginPath(); g.moveTo(thick, dim); g.lineTo(to, dim);
        for (const [x, way] of [[thick, 1], [to, -1]]) { g.moveTo(x + way * 5, dim - 3.5); g.lineTo(x, dim); g.lineTo(x + way * 5, dim + 3.5); g.moveTo(x, dim - 6); g.lineTo(x, dim + 6); }
        g.lineWidth = 1; g.strokeStyle = pen(0.6); g.stroke();
        formula([['λ', 'i'], [n, '_'], [' = 2', 'r'], ['L', 'i'], [`/${n}`, 'r']], (thick + to) / 2 - 32, dim - 5, size);
        formula([['η', 'i'], ['(', 'r'], ['x', 'i'], [', ', 'r'], ['t', 'i'], [') = ', 'r'], ['Σ', 'S'], ['a', 'i'], ['n', '_'], ['(', 'r'], ['t', 'i'], [') cos(', 'r'], ['nπx', 'i'], ['/', 'r'], ['L', 'i'], [')', 'r']], W - edge, dim + 4, size, -1);
    }
    function lighthouse(C, open, ink) {
        const { x, h, s } = tower, foot = far + 5, y = foot - h * open, w0 = 15 * s, w1 = 9 * s, lamp = y - 9 * s;
        if (night) {                            // its beam, once round in 9 s: wide when it comes towards you
            const turn = calm.matches ? 0.4 : time * TAU / 9, long = small ? 170 : 420;
            for (const way of [0, Math.PI]) {
                const c = Math.cos(turn + way), front = 0.5 + 0.5 * Math.sin(turn + way), reach = c * long, spread = 10 + 26 * front;
                const beam = g.createLinearGradient(x, 0, x + reach, 0);
                beam.addColorStop(0, `rgba(${C.lamp}, ${(0.1 + 0.16 * front) * open})`); beam.addColorStop(1, `rgba(${C.lamp}, 0)`);
                g.fillStyle = beam;
                g.beginPath(); g.moveTo(x, lamp - 2); g.lineTo(x + reach, lamp - spread); g.lineTo(x + reach, lamp + spread * 0.8); g.lineTo(x, lamp + 2); g.fill();
            }
            const halo = 0.35 + 0.3 * Math.abs(Math.sin(turn)), glow = g.createRadialGradient(x, lamp, 0, x, lamp, 24 * s);
            glow.addColorStop(0, `rgba(${C.lamp}, ${halo * open})`); glow.addColorStop(1, `rgba(${C.lamp}, 0)`);
            g.fillStyle = glow; g.beginPath(); g.arc(x, lamp, 24 * s, 0, TAU); g.fill();
        }
        // The rock
        const R = [[-62, 14], [-52, 2], [-38, -4], [-27, -13], [-12, -16], [14, -16], [27, -10], [36, -7], [50, 1], [66, 14]];
        g.beginPath(); R.forEach(([rx, ry], i) => g[i ? 'lineTo' : 'moveTo'](x + rx * s, foot + ry * s)); g.closePath();
        g.fillStyle = C.paper; g.fill(); g.fillStyle = `rgba(${C.line}, 0.1)`; g.fill();
        g.lineWidth = 1.1; g.strokeStyle = ink(); g.stroke();
        g.beginPath();
        for (const [p, q, u, v] of [[-38, -4, -30, 6], [-12, -16, -18, -2], [-18, -2, -8, 8], [27, -10, 20, 0], [36, -7, 42, 5]]) { g.moveTo(x + p * s, foot + q * s); g.lineTo(x + u * s, foot + v * s); }
        g.lineWidth = 0.8; g.strokeStyle = ink(0.6); g.stroke();
        // The tower, with two bands
        const base = foot - 15 * s, tall = base - y, side = (p) => w0 + (w1 - w0) * p;
        const band = (p, q, fill) => {
            g.beginPath(); g.moveTo(x - side(p), base - tall * p); g.lineTo(x - side(q), base - tall * q); g.lineTo(x + side(q), base - tall * q); g.lineTo(x + side(p), base - tall * p); g.closePath();
            g.fillStyle = fill; g.fill();
        };
        if (tall < 4) return;
        band(0, 1, C.paper); band(0, 1, `rgba(${C.line}, 0.05)`);
        band(0.2, 0.42, `rgba(${C.pink}, 0.26)`); band(0.62, 0.82, `rgba(${C.pink}, 0.26)`);
        g.beginPath();
        g.moveTo(x - w0, base); g.lineTo(x - w1, y); g.moveTo(x + w0, base); g.lineTo(x + w1, y);
        for (const p of [0.2, 0.42, 0.62, 0.82]) { g.moveTo(x - side(p), base - tall * p); g.lineTo(x + side(p), base - tall * p); }
        g.rect(x - 2.6 * s, base - 11 * s, 5.2 * s, 11 * s);
        for (const p of [0.52, 0.72]) g.rect(x - 1.6 * s, base - tall * p - 3 * s, 3.2 * s, 5.5 * s);
        // Its gallery, the lamp and the dome
        g.moveTo(x - 13 * s, y); g.lineTo(x + 13 * s, y);
        for (const p of [-12, -6, 6, 12]) { g.moveTo(x + p * s, y); g.lineTo(x + p * s, y - 5 * s); }
        g.moveTo(x - 12 * s, y - 5 * s); g.lineTo(x + 12 * s, y - 5 * s);
        g.rect(x - 5.5 * s, y - 15 * s, 11 * s, 15 * s);
        g.moveTo(x - 8 * s, y - 15 * s); g.quadraticCurveTo(x - 6 * s, y - 24 * s, x, y - 24 * s); g.quadraticCurveTo(x + 6 * s, y - 24 * s, x + 8 * s, y - 15 * s); g.closePath();
        g.moveTo(x, y - 24 * s); g.lineTo(x, y - 30 * s);
        g.lineWidth = 1.2; g.strokeStyle = ink(1.1); g.stroke();
        g.fillStyle = `rgba(${C.lamp}, ${night ? 0.9 : 0.35})`;
        g.beginPath(); g.arc(x, lamp, 3 * s, 0, TAU); g.fill();
    }
    // The boat, its waterline at 0, 0. With the cat in it there is a sail on one side only.
    function sail(C, ink, down) {
        const { x, s, y, turn } = boat, base = level(DECK) - y + down;
        if (cat) cat.style.transform = `translate(0, ${(-y + down).toFixed(2)}px) rotate(${(turn * 180 / Math.PI).toFixed(2)}deg)`;
        g.save();
        g.translate(x, base); g.rotate(turn); g.scale(s, s);
        const shape = (path, fill, much = 1) => { g.fillStyle = C.paper; g.fill(path); g.fillStyle = fill; g.fill(path); g.lineWidth = 1.2 / Math.sqrt(s); g.strokeStyle = ink(1.1 * much); g.stroke(path); };
        const puff = 5 * Math.sin(time * 0.7) + boat.vt * 40;
        g.beginPath(); g.moveTo(-26, -20); g.lineTo(-26, -152); g.moveTo(-96, -30); g.lineTo(-26, -148); g.lineTo(92, -28);
        g.lineWidth = 0.9; g.strokeStyle = ink(0.6); g.stroke();
        shape(new Path2D(`M-30 -146 Q${-66 - puff} -96 -86 -38 Q-58 -33 -30 -40 Z`), `rgba(${C.pink}, 0.13)`);
        if (!cat) shape(new Path2D(`M-22 -140 Q${30 - puff} -92 58 -42 Q20 -36 -22 -40 Z`), `rgba(${C.line}, 0.09)`);
        g.beginPath(); g.moveTo(-26, -152); g.quadraticCurveTo(-16, -158 - puff * 0.3, -6, -152); g.quadraticCurveTo(-16, -149, -26, -145); g.closePath(); // its pennant
        g.fillStyle = `rgba(${C.pink}, 0.5)`; g.fill();
        g.beginPath(); g.moveTo(-26, -20); g.lineTo(-26, -153); g.lineWidth = 2 / Math.sqrt(s); g.strokeStyle = ink(1.2); g.stroke();
        shape(new Path2D('M-106 -34 Q-60 -21 0 -21 Q58 -21 98 -29 L84 10 Q0 24 -76 10 Q-98 -8 -106 -34 Z'), `rgba(${C.line}, 0.1)`);
        g.beginPath(); g.moveTo(-101, -23); g.quadraticCurveTo(-50, -10, 0, -10); g.quadraticCurveTo(56, -10, 94, -18); g.moveTo(-92, -10); g.quadraticCurveTo(-46, 1, 0, 1); g.quadraticCurveTo(50, 1, 90, -6);
        g.lineWidth = 0.9; g.strokeStyle = ink(0.6); g.stroke();
        g.restore();
    }

    /* === THE SOUND ===
       A wave that heaves up far away: noise, let through a filter that opens and closes slowly. Under it
       a deep one, over it, a little later, the hiss of the foam. The browser allows none before the
       visitor has clicked. */
    const SPEAKER = 'M48 352l48 0 134.1 119.2c6.4 5.7 14.6 8.8 23.1 8.8 19.2 0 34.8-15.6 34.8-34.8l0-378.4c0-19.2-15.6-34.8-34.8-34.8-8.5 0-16.7 3.1-23.1 8.8L96 160 48 160c-26.5 0-48 21.5-48 48l0 96c0 26.5 21.5 48 48 48z';
    const LOUD = 'M380.6 181.5c-10.3-8.4-25.4-6.8-33.8 3.5s-6.8 25.4 3.5 33.8C361.1 227.6 368 241 368 256s-6.9 28.4-17.7 37.3c-10.3 8.4-11.8 23.5-3.5 33.8s23.5 11.8 33.8 3.5C402.1 312.9 416 286.1 416 256s-13.9-56.9-35.5-74.5z';
    const MUTE = 'M367 175c-9.4 9.4-9.4 24.6 0 33.9l47 47-47 47c-9.4 9.4-9.4 24.6 0 33.9s24.6 9.4 33.9 0l47-47 47 47c9.4 9.4 24.6 9.4 33.9 0s9.4-24.6 0-33.9l-47-47 47-47c9.4-9.4 9.4-24.6 0-33.9s-24.6-9.4-33.9 0l-47 47-47-47c-9.4-9.4-24.6-9.4-33.9 0z';
    let heard = true, audio = null, noise = null, whooshes = [], idle = 0;
    try { heard = localStorage.getItem('sound') !== 'off'; } catch { /* on */ }
    function rough(on) {                        // 6 s of noise with more low than high in it, that joins its own start
        const n = on.sampleRate * 6, buffer = on.createBuffer(1, n, on.sampleRate), d = buffer.getChannelData(0), join = on.sampleRate / 2;
        let p = 0, q = 0, r = 0;
        for (let i = -9000; i < n; i++) {
            const w = Math.random() * 2 - 1;
            p = 0.985 * p + 0.045 * w; q = 0.93 * q + 0.1 * w; r = 0.5 * r + 0.12 * w;
            if (i >= 0) d[i] = p + q + r;
        }
        for (let i = 0; i < join; i++) { const v = i / join; d[i] = d[i] * Math.sqrt(v) + d[n - join + i] * Math.sqrt(1 - v); }
        buffer.usable = (n - join) / on.sampleRate;
        return buffer;
    }
    // On an audio context, at a time (s) of its own; side: -1 (left) to 1
    function whoosh(on, noise, start, side, much = 1) {
        const from = on.createBufferSource(), out = on.createStereoPanner?.() ?? on.createGain();
        from.buffer = noise; from.loop = true; from.loopEnd = noise.usable;
        const part = (type, q, tones, loud, up, hold, down, after) => {
            const f = on.createBiquadFilter(), v = on.createGain(), t = start + after;
            f.type = type; f.Q.value = q;
            f.frequency.setValueAtTime(tones[0], t); f.frequency.exponentialRampToValueAtTime(tones[1], t + up + hold * 0.5); f.frequency.exponentialRampToValueAtTime(tones[2], t + up + hold + down);
            v.gain.setValueAtTime(0, start);
            v.gain.setValueCurveAtTime(Float32Array.from({ length: 33 }, (_, i) => loud * much * Math.sin(Math.PI / 2 * i / 32) ** 2), t, up);
            v.gain.setTargetAtTime(0, t + up + hold, down / 3.2);
            from.connect(f).connect(v).connect(out);
        };
        part('lowpass', 0.4, [110, 520, 120], 0.2, 1.25, 0.35, 2.9, 0);
        part('bandpass', 0.5, [300, 950, 340], 0.16, 1.5, 0.3, 2.6, 0.25);
        part('highpass', 0.3, [2600, 1900, 3200], 0.02, 1.3, 0.2, 2.6, 0.9);
        if (out.pan) { out.pan.setValueAtTime(side * 0.55, start); out.pan.linearRampToValueAtTime(-side * 0.25, start + 4.5); }
        out.connect(on.destination);
        from.start(start, Math.random() * 5); from.stop(start + 6.5);
        return from;
    }
    function sound(x, much = 1) {               // from a click: that is when a browser allows it
        if (!heard || calm.matches) return;
        try {
            if (navigator.audioSession) navigator.audioSession.type = 'ambient'; // silent with the switch of an iPhone
            audio ||= new (window.AudioContext || window.webkitAudioContext)();
            if (audio.state !== 'running') audio.resume();
        } catch { return; }
        noise ||= rough(audio);
        clearTimeout(idle);
        idle = setTimeout(() => audio.suspend(), 9000);
        const now = performance.now();          // one that has only begun is enough, and two at once
        whooshes = whooshes.filter((t) => now - t < 3500);
        if (whooshes.length > 1 || now - whooshes.at(-1) < 900) return;
        whooshes.push(now);
        whoosh(audio, noise, audio.currentTime + 0.03, clamp(x / W * 2 - 1, -1, 1), much / (1 + 0.5 * (whooshes.length - 1)));
    }
    const knob = document.createElement('button');
    knob.type = 'button';
    knob.className = 'theme-toggle sound-toggle';
    const label = () => {
        knob.innerHTML = `<svg class="icon" viewBox="0 0 576 512" aria-hidden="true"><path d="${SPEAKER}"/><path d="${heard ? LOUD : MUTE}"/></svg>`;
        knob.title = `Sound: ${heard ? 'On' : 'Off'}`;
        knob.setAttribute('aria-label', knob.title);
        knob.hidden = calm.matches;             // nothing moves, nothing sounds
    };
    knob.addEventListener('click', () => {
        heard = !heard;
        try { localStorage.setItem('sound', heard ? 'on' : 'off'); } catch { /* for this visit */ }
        label();
        if (heard) swell(W / 2, 0.6); else audio?.suspend();
    });
    label();
    footer.querySelector('.footer-tools')?.append(knob);

    /* === THE VISITOR === */
    function swell(x, much = 1) {
        if (heaves.length > 3) heaves.shift();
        heaves.push({ x, t: time, long: 1.3, size: much * (small ? 56 : 84) * clamp(1.25 - high / TALL, 0.25), wide: small ? 40 : 74, done: 0 });
        sound(x, much);
    }
    document.addEventListener('click', (e) => {
        if (calm.matches || !e.detail || e.target.closest('a, button, #cat-companion, [role="dialog"]')) return;
        swell(e.pageX);
    });
    let px = null, py = 0, pt = 0;
    window.addEventListener('pointermove', (e) => {
        if (!e.isPrimary) return;
        const x = e.pageX, dt = (e.timeStamp - pt) / 1000, went = px === null || dt > 0.1 ? 0 : x - px;
        const scrolls = e.pointerType === 'touch' && Math.abs(e.clientY - py) >= Math.abs(went);
        px = x; py = e.clientY; pt = e.timeStamp;
        if (!went || scrolls || calm.matches || e.pageY - top < level(1) - 12) return;
        // It lowers the water behind it and heaps it up before it
        const much = clamp(went, -40, 40) * 0.085 * clamp(1.2 - high / 12);
        push(a, x + Math.sign(went) * 26, Math.abs(much), 24); push(a, x - Math.sign(went) * 26, -Math.abs(much), 24);
    }, { passive: true });
    window.Holidays?.places?.add((x, y) => {
        const here = y + window.scrollY - top;
        if (here > far && !calm.matches && here > level(DECK) - at(DECK, x) + (Math.sin(x * 7.7) + 0.4) * 14) return 'melts'; // some here, some further out
    });

    /* === THE CLOCK === */
    let last = 0, awake = 0, seen = true;
    const frame = (now) => {
        awake = requestAnimationFrame(frame);
        if (now - last < (heaves.length || high > 1.5 || time - born < 2 ? 7 : 24)) return; // the slow swell needs fewer frames
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        time += dt;
        move(dt);
        float(dt);
        for (const q of gulls) { q.x += q.v * dt * (1 + high * 0.12); if (q.x > W + 30) q.x = -30; }
        draw();
    };
    const go = () => {
        cancelAnimationFrame(awake);
        awake = 0;
        if (calm.matches) {
            a.fill(0); b.fill(0); heaves = []; surface();
            for (let i = 0; i < 400; i++) float(0.02);
            draw();
        } else if (seen) {
            last = performance.now();
            awake = requestAnimationFrame(frame);
        }
    };
    const again = () => { lay(); if (!awake) go(); };
    const turn = () => { lay(); draw(); };      // day or night
    lay();
    born = time;
    go();
    new ResizeObserver(again).observe(document.body);
    window.addEventListener('resize', () => { again(); sharpen(); });
    new IntersectionObserver((list) => { seen = list.at(-1).isIntersecting; go(); }).observe(canvas);
    new MutationObserver(turn).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    dark.addEventListener('change', turn);
    calm.addEventListener('change', () => { label(); go(); });
    // In the console: Sea.swell(x, much), Sea.state
    window.Sea = {
        swell,
        get state() { return { terms: N, high: +high.toFixed(1), boat: { x: boat.x, y: +boat.y.toFixed(1), turn: +(boat.turn * 180 / Math.PI).toFixed(1), cat: !!cat }, horizon: top + far, front: top + near, whooshes: whooshes.length }; },
    };
})();
