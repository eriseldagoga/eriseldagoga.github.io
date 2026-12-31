/* === SMART BUTTON GROUP ROW DETECTION === */
function updateButtonGroupRadii() {
    document.querySelectorAll('.button-group').forEach(group => {
        const buttons = Array.from(group.querySelectorAll('.group-btn'));
        if (!buttons.length) return;

        // Clear previous classes
        buttons.forEach(btn => {
            btn.classList.remove('first-in-row', 'last-in-row', 'only-in-row');
        });

        // Group buttons by visual row (same offsetTop)
        let rows = [];
        let currentRow = [buttons[0]];
        let currentTop = buttons[0].offsetTop;

        for (let i = 1; i < buttons.length; i++) {
            const btn = buttons[i];
            if (Math.abs(btn.offsetTop - currentTop) < 4) {
                // Same row (4px tolerance for sub-pixel differences)
                currentRow.push(btn);
            } else {
                rows.push(currentRow);
                currentRow = [btn];
                currentTop = btn.offsetTop;
            }
        }
        rows.push(currentRow);

        // Apply row-aware classes
        rows.forEach(row => {
            if (row.length === 1) {
                row[0].classList.add('only-in-row');
            } else {
                row[0].classList.add('first-in-row');
                row[row.length - 1].classList.add('last-in-row');
            }
        });
    });
}

/* === STORAGE === */
// localStorage throws when site data is blocked; the toggle should still work
// for the current visit instead of breaking the whole script.
const storage = {
    get(key) {
        try { return localStorage.getItem(key); } catch { return null; }
    },
    set(key, value) {
        try { localStorage.setItem(key, value); } catch { }
    }
};

/* === THEME TOGGLE === */
function setupThemeToggle() {
    const KEY = 'theme-preference';
    const button = document.getElementById('theme-toggle');
    if (!button) return;

    const themes = ['auto', 'light', 'dark'];
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
    const stored = storage.get(KEY);
    let currentPref = themes.includes(stored) ? stored : 'auto';

    const applyTheme = (theme) => {
        currentPref = theme;
        document.documentElement.setAttribute('data-theme', theme);
        storage.set(KEY, theme);
        document.querySelector('#theme-toggle-icon use')?.setAttribute('href', `#i-theme-${theme}`);
        const label = theme.charAt(0).toUpperCase() + theme.slice(1);
        button.setAttribute('aria-label', `Theme: ${label}`);
        button.title = `Theme: ${label}`;
        // Update meta theme-color for browser chrome
        const isDark = theme === 'dark' || (theme === 'auto' && systemDark.matches);
        document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.remove());
        const meta = document.createElement('meta');
        meta.name = 'theme-color';
        meta.content = isDark ? '#0c0e14' : '#ffffff';
        document.head.appendChild(meta);
    };

    button.addEventListener('click', () => {
        let newPref;

        if (systemDark.matches) {
            if (currentPref === 'auto' || currentPref === 'dark') {
                newPref = 'light';
            } else {
                newPref = 'auto';
            }
        } else {
            if (currentPref === 'auto' || currentPref === 'light') {
                newPref = 'dark';
            } else {
                newPref = 'auto';
            }
        }
        // One theme fades into the other, where the browser can do that.
        if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            document.startViewTransition(() => applyTheme(newPref)).ready.catch(() => { });
        } else {
            applyTheme(newPref);
        }
    });

    systemDark.addEventListener('change', () => {
        if (currentPref === 'auto') {
            applyTheme('auto');
        }
    });

    // Follow a theme picked elsewhere: in another open tab (storage event), or on
    // another page before coming Back to a copy kept in the back/forward cache.
    // /teaching/ shares the same key, so it counts as "elsewhere" too.
    const syncFromStorage = () => {
        const pref = storage.get(KEY);
        const next = themes.includes(pref) ? pref : 'auto';
        if (next !== currentPref) applyTheme(next);
    };
    window.addEventListener('storage', (event) => {
        if (event.key === KEY || event.key === null) syncFromStorage();
    });
    window.addEventListener('pageshow', (event) => {
        if (event.persisted) syncFromStorage();
    });

    applyTheme(currentPref);
}

/* === CAT COMPANION ===
   The cat itself, its bubble and when it shows come from bredliplaku.com/js/cat-companion.js
   (shared with the other websites, set up by #cat-companion in index.html); this is what it
   says here. */
const catMessages = [
    "Psst. I helped build this site... mostly by sitting on the keyboard.",
    "I've knocked all the pens off the desk. My work here is done.",
    "I'm not sleeping, I'm compiling. It's a very complex process.",
    "The box this computer came in was far more interesting than the computer itself.",
    "Oh, were you using this piece of paper? It looked like it desperately needed to be on the floor.",
    "I've proved that your chair is mine. The proof is trivial and is left to the human.",
    "Some call it mischief, I call it 'unsolicited quality assurance testing'.",
    "That houseplant looked at me funny. It had to go.",
    "My human thinks they're in charge. It's quite adorable, isn't it?",
    "Just so we're clear, this is my flat. I just let the human pay the rent.",
    "I have a doctorate in Napping from the University of Sunbeams. What's your excuse?",
    "My schedule today: 10:00 nap, 11:00 pre-lunch nap, 12:00 lunch, 14:00 post-lunch nap...",
    "I'm not ignoring you, I'm simply in energy-saving mode.",
    "Of course I understand the heat equation. A lap is a source, the floor is not.",
    "The human went to university; I mastered topology by fitting into a box that is smaller than me.",
    "My food bowl is only 98% full. I consider this a catastrophic failure of service.",
    "I see you have a biscuit. I also like biscuits. We should have a chat. 🧐",
    "A sunbeam has appeared 2 metres to my left. I must relocate immediately. This is not a drill.",
    "The sound of a snack packet rustling from another room? I can get there in 2.7 seconds. Olympic-level.",
    // Worked out when it's said, so it is always the time it is.
    () => `It is precisely ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}. Are you aware of the critically low biscuit levels?`,
    "I'm powered by a complex algorithm of treats and head scratches.",
    "Welcome! Don't mind me, I'm just supervising the human.",
    "If you scroll too fast, I'm going to try and catch your mouse cursor.",
    "Go on, try to click me again. I dare you.",
    "Are you still here? Impressive focus for a human.",
    "Don't tell anyone, but I'm the real reason this website is so purr-fect.",
    "I've reviewed your user session. My analysis indicates a severe lack of attention being paid to me.",
    "I've sent a few emails on your behalf. They mostly say 'sdfghjkl;'. You're welcome.",
    "Alright? Just having a little rest before my next big rest.",
    "Blimey, that's a lot of reading. My eyes are tired just looking at it.",
    "Was that a bird? Sorry, I lost my train of thought. What were we talking about?",
    "They say curiosity killed the cat, but satisfaction brought it back. That's why I get nine lives. 😉",
    "The human's typing is so loud. It's putting me off my afternoon slumber.",
    "Right, that's enough screen time for one day. Where's the telly remote?",
    "Click anywhere. From the left the wave comes back upside down, from the right as it was. I only come back for dinner.",
    "My boundary conditions are mixed. The bedroom door is closed, the kitchen door is open.",
    "I nap on a closed interval. It includes both endpoints.",
    "I always land on my feet. It's called stability.",
    "A cat in a box is a boundary value problem. I am the solution, and I am unique.",
    "Kalofsh një ditë të bukur!"
];
window.CatCompanion?.configure({ messages: catMessages });

/* === COPYRIGHT YEARS === */
// Shows "2026" in the first year and "2026–<this year>" after that.
function updateYear() {
    const el = document.getElementById('copyright-years');
    if (!el) return;
    const start = Number(el.dataset.start);
    const year = new Date().getFullYear();
    el.textContent = year > start ? `${start}–${year}` : String(start);
}

/* === GROUPS ===
   The title of a group closes it and opens it again. It is open at first, and the page
   opens as it was left: the script in <head> reads the names of the closed ones.
   The page is centred when it opens; after that a title stays where it was pressed, so
   that it can be pressed again, and what is above it moves only if there is no room left. */
function setupDrawers() {
    const page = document.documentElement, main = document.querySelector('.home');
    if (!main) return;
    const top = () => main.firstElementChild.getBoundingClientRect().top - main.getBoundingClientRect().top;
    const set = (names) => { page.dataset.closed = names; };
    // From the top of the page to its first thing: as it is now, less what will not fit
    const hold = (before, after) => {
        const at = top();
        Object.assign(main.style, { justifyContent: 'flex-start', paddingTop: `${at}px`, transition: 'none' });
        page.classList.add('at-once');
        set(after);
        const over = Math.max(0, page.scrollHeight - page.clientHeight);
        main.style.paddingTop = '';
        const least = parseFloat(getComputedStyle(main).paddingTop);
        main.style.paddingTop = `${at}px`;
        set(before);
        page.getBoundingClientRect();
        page.classList.remove('at-once');
        main.style.transition = '';
        page.getBoundingClientRect();
        main.style.paddingTop = `${Math.max(Math.min(least, at), at - over)}px`;
        set(after);
    };
    let wide = window.innerWidth;
    window.addEventListener('resize', () => {
        if (window.innerWidth === wide) return; // only a phone's bars
        wide = window.innerWidth;
        main.style.justifyContent = main.style.paddingTop = '';
    });
    const closed = new Set((page.dataset.closed || '').split(' ').filter(Boolean));
    // The second half of a double click on a title is not for the link that has come under it
    let pressed = -1e4;
    main.addEventListener('click', (e) => {
        if (e.target.closest('.drawer-toggle')) pressed = e.timeStamp;
        else if (e.detail > 1 && e.timeStamp - pressed < 500) e.preventDefault();
    }, true);
    document.querySelectorAll('.drawer-toggle').forEach((button) => {
        const name = button.closest('[data-group]').dataset.group;
        const tell = () => button.setAttribute('aria-expanded', String(!closed.has(name)));
        button.addEventListener('click', () => {
            const before = page.dataset.closed;
            if (!closed.delete(name)) closed.add(name);
            hold(before, [...closed].join(' '));
            storage.set('closed-groups', page.dataset.closed);
            tell();
        });
        tell();
    });
}

/* === INIT === */
document.addEventListener('DOMContentLoaded', function () {
    updateYear();
    setupThemeToggle();
    setupDrawers();

    // Re-check whenever a group changes size: window resizes, but also a late web
    // font, which can change how the buttons wrap.
    const groupObserver = new ResizeObserver(updateButtonGroupRadii);
    document.querySelectorAll('.button-group').forEach(group => groupObserver.observe(group));
});
