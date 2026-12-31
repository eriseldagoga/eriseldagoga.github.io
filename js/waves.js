/* The wave under the links.

   An electromagnetic wave, as in every textbook: the electric field swings up and down, the magnetic field
   swings across it (towards you, drawn slanted), and the two travel along one line together.

   It can be touched: a click, a tap, a link that is pointed at, or the pointer itself moves the electric field,
   and what was moved travels away to both sides and comes back from the ends of the page. That part is the wave
   equation with mixed boundary conditions,

       ∂²E/∂t² = c² ∂²E/∂x²,     E = 0 at the left end,     ∂E/∂x = 0 at the right one

   so from the left it comes back upside down, and from the right as it was.

   It stands in the free space between the links and the footer, whatever that is, and never behind text.
   Without scripts the page is as it is. prefers-reduced-motion: the same picture, standing still. */
(() => {
    'use strict';
    const COLOURS = { // the lines are those of Bredli's city; how strong: lines, arrows, areas
        light: { electric: '63, 81, 181', magnetic: '216, 27, 130', line: 0.62, arrow: 0.3, area: 0.1, axis: 0.35 },
        dark: { electric: '140, 158, 255', magnetic: '244, 114, 182', line: 0.7, arrow: 0.32, area: 0.11, axis: 0.35 },
    };
    const box = document.createElement('div'), canvas = document.createElement('canvas'), g = canvas.getContext('2d');
    if (!g) return;
    box.className = 'waves';
    box.setAttribute('aria-hidden', 'true');
    box.append(canvas);
    document.body.prepend(box);

    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const dark = window.matchMedia('(prefers-color-scheme: dark)');
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const eye = window.visualViewport;                  // what a visitor who zooms with two fingers sees

    /* === THE SPACE === */
    const CELL = 3;                                     // px between two places where the fields are known
    let W = 0, H = 0, top = 0;                          // px: the canvas, and where on the page it begins
    let sharp = 0;                                      // dots of the canvas in a px
    let high = 0, long = 0, c = 0;                      // px: how high the wave is, how long; px in a second: how fast
    let E = new Float32Array(0), M = E;                 // what the visitor did to the electric and to the magnetic field
    let age = 0;

    function measure() {
        const over = [...document.querySelectorAll('.button-groups, .profile-section')].pop(), under = document.querySelector('.footer-tools') || document.querySelector('.footer');
        const page = document.documentElement, start = page.getBoundingClientRect().top;
        const from = over ? over.getBoundingClientRect().bottom - start : 0, to = under ? under.getBoundingClientRect().top - start : page.clientHeight;
        const wide = page.clientWidth, tall = Math.max(0, Math.round(to - from));
        if (wide === W && tall === H && top === Math.round(from)) return sharpen();
        if (wide !== W) { E = new Float32Array(Math.ceil(wide / CELL) + 1); M = new Float32Array(E.length); }
        W = wide; H = tall; top = Math.round(from);
        high = Math.min(H * 0.34, W * 0.12, 88);
        long = clamp(W * 0.2, 170, 330);
        c = long / 5.5;
        box.style.top = `${top}px`;
        box.style.height = `${H}px`;
        canvas.style.height = `${H}px`;
        sharp = 0;
        sharpen();
    }

    // As many dots as the screen has for it, also when it is zoomed in: a canvas is not drawn again by the
    // browser then, only enlarged. It ends where a phone would run out of memory.
    function sharpen() {
        const dots = window.devicePixelRatio || 1, most = Math.min((W < 1000 ? 4096 : 8192) / W, Math.sqrt(16e6 / (W * Math.max(1, H))));
        const want = Math.max(dots, Math.min(most, dots * (eye?.scale || 1)));
        if (Math.abs(want - sharp) < 0.02 * want) return;
        sharp = want;
        canvas.width = Math.round(W * sharp); canvas.height = Math.round(H * sharp);
        draw();                                         // now: it is empty after this
    }

    /* === THE EQUATION === */
    // Yee's way: each field from the other in turn, half a cell apart
    function solve(dt) {
        const n = E.length, S = c * dt / CELL, less = Math.exp(-dt / 12);
        for (let i = 0; i < n - 1; i++) M[i] = (M[i] - S * (E[i + 1] - E[i])) * less;
        M[n - 1] = 0;                                   // the right end is free
        for (let i = 1; i < n; i++) E[i] = (E[i] - S * (M[i] - M[i - 1])) * less;
        E[0] = 0;                                       // the left one is held
        age += dt;
    }
    const lift = (x, r, amount) => { // the electric field, around a place
        const m = x / CELL, w = r / CELL;
        for (let i = Math.max(1, Math.floor(m - 3 * w)); i <= Math.min(E.length - 1, m + 3 * w); i++) E[i] += amount * Math.exp(-(((i - m) / w) ** 2));
    };
    let pushes = [];                                    // a push takes a moment
    const push = (x, amount) => { if (!calm.matches && pushes.length < 8) pushes.push({ x, amount, t: 0 }); };

    /* === THE PICTURE === */
    function draw() {
        const set = document.documentElement.dataset.theme, C = COLOURS[set === 'dark' || (set !== 'light' && dark.matches) ? 'dark' : 'light'];
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, canvas.width, canvas.height);
        if (high < 5) return;
        g.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
        const mid = Math.round(H / 2) + 0.5, k = 2 * Math.PI / long, wave = x => Math.sin(k * (x - c * age));
        const at = (F, x) => { const m = clamp(x / CELL, 0, F.length - 1), i = Math.min(F.length - 2, Math.floor(m)); return F[i] + (F[i + 1] - F[i]) * (m - i); };
        const within = v => Math.abs(v) <= 1 ? v : Math.sign(v) * (1 + 0.38 * Math.tanh((Math.abs(v) - 1) / 0.38)); // never out of its space
        g.lineJoin = g.lineCap = 'round';
        // Which way a field points on the paper: the magnetic one comes out of it, slanted
        for (const [colour, F, dx, dy, strong] of [[C.magnetic, M, -0.5, 0.42, 0.8], [C.electric, E, 0, -1, 1]]) {
            const tip = x => { const v = within(wave(x) + at(F, x)) * high; return [x + v * dx, mid + v * dy, v]; };
            g.beginPath();
            g.moveTo(-high, mid);
            for (let x = -high; x <= W + high; x += 4) { const [a, b] = tip(x); g.lineTo(a, b); }
            g.strokeStyle = `rgba(${colour}, ${C.line * strong})`;
            g.lineWidth = 1.6;
            g.stroke();
            g.lineTo(W + high, mid);
            g.closePath();
            g.fillStyle = `rgba(${colour}, ${C.area * strong})`;
            g.fill();
            // The field itself: arrows from the line to the curve
            g.beginPath();
            const l = Math.hypot(dx, dy);
            for (let x = long / 32; x < W + high; x += long / 16) {
                const [a, b, v] = tip(x), far = Math.abs(v) * l;
                if (far < 3) continue;
                const s = 4.5 * Math.sign(v), ux = dx / l * s, uy = dy / l * s;
                g.moveTo(x, mid); g.lineTo(a, b);
                if (far > 14) { g.moveTo(a - ux - uy * 0.6, b - uy + ux * 0.6); g.lineTo(a, b); g.lineTo(a - ux + uy * 0.6, b - uy - ux * 0.6); }
            }
            g.strokeStyle = `rgba(${colour}, ${C.arrow * strong})`;
            g.lineWidth = 1;
            g.stroke();
        }
        g.beginPath();
        g.moveTo(0, mid); g.lineTo(W, mid);
        g.strokeStyle = `rgba(${C.electric}, ${C.axis})`;
        g.stroke();
    }

    /* === THE CLOCK === */
    let last = 0, awake = 0;
    const frame = (now) => {
        awake = requestAnimationFrame(frame);
        if (now - last < 15) return; // 60 a second are enough
        const dt = Math.min(0.034, (now - last) / 1000);
        last = now;
        for (const o of pushes) { lift(o.x, long * 0.13, o.amount * dt / 0.4 * 2 * Math.sin(Math.PI * Math.min(1, o.t / 0.4)) ** 2); o.t += dt; }
        pushes = pushes.filter(o => o.t < 0.4);
        solve(dt);
        draw();
    };
    const go = () => {
        cancelAnimationFrame(awake);
        if (calm.matches) { E.fill(0); M.fill(0); pushes = []; draw(); }
        else { last = performance.now(); awake = requestAnimationFrame(frame); }
    };

    /* === THE VISITOR === */
    let py = 0, pt = -1;
    window.addEventListener('pointermove', (e) => { // through the wave: it goes along
        if (e.pointerType === 'touch') return;          // a finger scrolls the page
        const y = e.pageY - top - H / 2, moved = pt >= 0 && e.timeStamp - pt < 100 ? y - py : 0;
        py = y; pt = e.timeStamp;
        if (!calm.matches && high && Math.abs(y) < high * 1.3) lift(e.pageX, long * 0.1, clamp(-moved / high, -0.3, 0.3) * 0.5);
    }, { passive: true });
    document.addEventListener('pointerover', (e) => {
        const on = e.pointerType !== 'touch' && e.target.closest?.('main a');
        if (on && !on.contains(e.relatedTarget)) { const r = on.getBoundingClientRect(); push(r.left + r.width / 2, 0.45); }
    });
    document.addEventListener('focusin', (e) => { if (e.target.matches?.('main a:focus-visible')) { const r = e.target.getBoundingClientRect(); push(r.left + r.width / 2, 0.45); } });
    document.addEventListener('click', (e) => { if (e.detail && !e.target.closest('a, button, [role="dialog"]')) push(e.pageX, e.pageY - top > H / 2 ? -0.9 : 0.9); });

    /* === THE PAGE === */
    measure();
    go();
    const sizes = new ResizeObserver(measure), links = document.querySelector('.button-groups');
    sizes.observe(document.body);
    if (links) sizes.observe(links);                    // its group closes and opens
    document.querySelector('main')?.addEventListener('transitionend', measure);
    window.addEventListener('resize', measure);
    let zoomed;
    eye?.addEventListener('resize', () => { clearTimeout(zoomed); zoomed = setTimeout(sharpen, 120); }); // when the fingers rest
    document.fonts.ready.then(measure);
    window.addEventListener('load', measure);
    new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    dark.addEventListener('change', draw);
    calm.addEventListener('change', go);
})();
