/* PLAIGROUND · the drawings for the badge pictures
   Every ready-made picture that comes with a badge is a simple flat symbol on a plain colour (the colour is the picture's own, in js/10-icons.js), drawn here on a 100 x 100 grid and kept small, inside the middle half of the circle.
   Most are flat and still. The few that come with the hardest badges (tier 2 in js/10-icons.js) have one small extra: a golden finish, or a tiny movement such as a flame that flickers or a bulb that glows softly
   (css/base.css, which keeps them still for Reduced motion, for Moving colours off and while they are locked). */
(() => {
  'use strict';
  const FD = window.FD = window.FD || {};
  const W = '#FFFFFF', NAVY = '#12134B', GOLD = '#F3B029', PINK = '#FA146E', BLUE = '#165AF1', GREEN = '#21C795', ORANGE = '#E7662E';
  let count = 0;
  const gid = () => 'avg' + (++count);
  const lin = (id, a, b, c) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
  const glint = (x, y, s, d = 0) => `<path class="av-glint" style="animation-delay:${d}s" fill="#fff" d="M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z"/>`;
  const svg = (inner, defs = '') => `<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true" focusable="false">${defs ? `<defs>${defs}</defs>` : ''}${inner}</svg>`;
  const starPath = (cx, cy, ro, ri) => Array.from({ length: 10 }, (_, i) => { const a = (-90 + i * 36) * Math.PI / 180, r = i % 2 ? ri : ro; return (i ? 'L' : 'M') + (cx + r * Math.cos(a)).toFixed(1) + ' ' + (cy + r * Math.sin(a)).toFixed(1); }).join('') + 'Z';
  const rays = (k, r1, r2) => Array.from({ length: k }, (_, i) => { const a = i * 2 * Math.PI / k; return `M${(50 + r1 * Math.cos(a)).toFixed(1)} ${(50 + r1 * Math.sin(a)).toFixed(1)}L${(50 + r2 * Math.cos(a)).toFixed(1)} ${(50 + r2 * Math.sin(a)).toFixed(1)}`; }).join('');
  const GOLDEN = (g) => lin(g, '#FFE9A0', GOLD, '#D18A0C');

  const ART = {
    /* ---------- flat and still ---------- */
    spark: () => svg(`<path fill="${NAVY}" d="M46 34C48 46 54 52 66 54 54 56 48 62 46 74 44 62 38 56 26 54 38 52 44 46 46 34Z"/><path fill="${NAVY}" d="M68 24C69 29 71 31 76 32 71 33 69 35 68 40 67 35 65 33 60 32 65 31 67 29 68 24Z"/>`),
    map: () => svg(`<path fill="${W}" d="M28 33 42 38 58 32 72 37V67L58 62 42 68 28 63Z"/><path d="M42 38V68M58 32V62" stroke="${GREEN}" stroke-width="2.6" fill="none"/>`),
    sun: () => svg(`<circle cx="50" cy="50" r="10.5" fill="${NAVY}"/><path d="${rays(8, 17, 24)}" stroke="${NAVY}" stroke-width="4" stroke-linecap="round" fill="none"/>`),
    heart: () => svg(`<path fill="${W}" d="M50 70 33 53C26 45 29 33 40 33 45 33 48 36 50 40 52 36 55 33 60 33 71 33 74 45 67 53Z"/>`),
    graduation: () => svg(`<path fill="${W}" d="M50 30 76 43 50 56 24 43Z"/><path fill="${W}" d="M36 52V62C36 66 43 69 50 69 57 69 64 66 64 62V52L50 59Z"/><path d="M72 45V59" stroke="${W}" stroke-width="3" stroke-linecap="round"/><circle cx="72" cy="61" r="2.8" fill="${W}"/>`),
    bolt: () => svg(`<path fill="${GOLD}" d="M57 25 34 55H47L43 75 66 44H53Z"/>`),
    shield: () => svg(`<path fill="${W}" d="M50 26 72 34V50C72 62 63 70 50 75 37 70 28 62 28 50V34Z"/><path d="M41 50 48 57 60 43" stroke="${BLUE}" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`),
    target: () => svg(`<circle cx="50" cy="50" r="23" fill="${W}"/><circle cx="50" cy="50" r="16" fill="${BLUE}"/><circle cx="50" cy="50" r="10" fill="${W}"/><circle cx="50" cy="50" r="4.5" fill="${PINK}"/>`),
    calendar: () => svg(`<rect x="28" y="33" width="44" height="40" rx="6" fill="${W}"/><path fill="${NAVY}" d="M28 39a6 6 0 0 1 6-6h32a6 6 0 0 1 6 6v5H28Z"/><rect x="38" y="27" width="4" height="10" rx="2" fill="${W}"/><rect x="58" y="27" width="4" height="10" rx="2" fill="${W}"/><path d="M39 58 46 65 61 50" stroke="${GREEN}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`),
    flag: () => svg(`<rect x="36" y="26" width="4" height="48" rx="2" fill="${W}"/><path fill="${W}" d="M40 28 68 37 40 46Z"/>`),
    maker: () => svg(`<g transform="rotate(45 50 50)" fill="none" stroke="${W}" stroke-linecap="round"><path d="M40 26V35a10 10 0 0 0 20 0V26" stroke-width="7"/><path d="M50 44V73" stroke-width="9"/></g>`),

    /* ---------- the hardest badges: one small extra each (a flame that flickers, a golden finish, a glint, a soft glow, a bubble, a blink) ---------- */
    flame: () => svg(`<g class="av-flick"><path fill="${GOLD}" d="M50 26C54 36 66 42 66 56 66 66 59 73 50 73 41 73 34 66 34 56 34 49 38 45 41 40 42 45 45 47 47 47 46 40 47 32 50 26Z"/><path fill="${ORANGE}" d="M50 50C52 55 58 58 58 63 58 67 54 70 50 70 46 70 42 67 42 63 42 58 47 55 50 50Z"/></g>`),
    puzzle: () => { const g = gid(); return svg(`<path fill="url(#${g})" transform="translate(50 50) scale(.78) translate(-52 -52)" d="M30 34h14a8 8 0 1 1 16 0h14v14a8 8 0 1 1 0 16v14H60a8 8 0 1 0-16 0H30V64a8 8 0 1 1 0-16Z"/>${glint(41, 38, 5, 0.4)}`, lin(g, '#FFFFFF', '#FFE3F0', '#FFB5D6')); },
    flask: () => svg(`<rect x="42" y="24" width="16" height="5" rx="2.5" fill="${W}"/><path fill="${W}" d="M44 28H56V42L68 66C70 71 67 74 62 74H38C33 74 30 71 32 66L44 42Z"/><path fill="${PINK}" d="M38.5 58H61.5L66.5 67.5C68 70.5 66 72.4 62 72.4H38C34 72.4 32 70.5 33.5 67.5Z"/><circle class="av-bub" cx="45" cy="68" r="1.9" fill="${W}"/><circle class="av-bub" style="animation-delay:1.4s" cx="55" cy="69" r="1.5" fill="${W}"/>`),
    bulb: () => { const g = gid(); return svg(`<circle class="av-pulse" cx="50" cy="42" r="26" fill="url(#${g})"/><circle cx="50" cy="42" r="15" fill="#FFE27A"/><path fill="#FFE27A" d="M43 52H57L55.5 60H44.5Z"/><rect x="44.5" y="62" width="11" height="4" rx="2" fill="${W}"/><rect x="46.5" y="68" width="7" height="3.6" rx="1.8" fill="${W}"/>`, `<radialGradient id="${g}"><stop offset="0" stop-color="#FFE27A" stop-opacity=".55"/><stop offset="1" stop-color="#FFE27A" stop-opacity="0"/></radialGradient>`); },
    star: () => { const g = gid(); return svg(`<path fill="url(#${g})" d="${starPath(50, 52, 25, 11)}"/>${glint(67, 34, 5)}`, GOLDEN(g)); },
    crown: () => { const g = gid(); return svg(`<path fill="url(#${g})" d="M30 60 28 37 41 48 50 33 59 48 72 37 70 60Z"/><rect x="30" y="62" width="40" height="8" rx="2.5" fill="url(#${g})"/><circle cx="40" cy="66" r="1.9" fill="${PINK}"/><circle cx="50" cy="66" r="1.9" fill="${W}"/><circle cx="60" cy="66" r="1.9" fill="${GREEN}"/>${glint(60, 40, 5)}`, GOLDEN(g)); },
    agent: () => svg(`<rect x="31" y="37" width="38" height="31" rx="11" fill="${W}"/><rect x="27" y="47" width="4" height="10" rx="2" fill="${W}"/><rect x="69" y="47" width="4" height="10" rx="2" fill="${W}"/><rect x="37" y="45" width="26" height="14" rx="7" fill="${NAVY}"/><g class="av-blink"><circle cx="45" cy="52" r="2.8" fill="${W}"/><circle cx="55" cy="52" r="2.8" fill="${W}"/></g><path d="M50 37V30" stroke="${W}" stroke-width="3" stroke-linecap="round"/><circle class="av-soft" cx="50" cy="27.5" r="3.6" fill="${PINK}"/>`)
  };
  FD.avatarArt = (id) => (ART[id] ? ART[id]() : '');
  FD.avatarArt.has = (id) => Object.prototype.hasOwnProperty.call(ART, id);
})();
