/* PLAIGROUND · the drawings for the animated pictures
   The ready-made pictures that come with a badge are in three tiers, by how hard the badge is to win:
   tier 1 (the easier ones) is a flat icon on a colour, drawn in js/10-icons.js; tier 2 (medium) and tier 3 (the hardest) are drawn here, as a small scene with a shine that sweeps across and a movement of its own,
   and tier 3 also has turning rays, twinkling stars and a glow. Each one is a function that returns an SVG on a 100 x 100 grid, with ids that are its own (so two copies on one page never share a gradient).
   The movement is CSS (the av-* classes in css/base.css), which stands still for Reduced motion and for Settings > Moving colours off. */
(() => {
  'use strict';
  const FD = window.FD = window.FD || {};
  let n = 0;
  const stops = (list) => list.map((c, i) => `<stop offset="${Math.round((i / (list.length - 1)) * 100)}%" stop-color="${c}"/>`).join('');
  const lin = (id, list, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(list)}</linearGradient>`;
  const rad = (id, list, cx = .3, cy = .2, r = 1.1) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(list)}</radialGradient>`;
  const GOLD = ['#FFF6BF', '#F8CB45', '#D9920F'], SILVER = ['#FFFFFF', '#D9E4FF', '#93AEEF'];
  /* a four pointed star that twinkles (d is how long to wait before it starts) */
  const tw = (x, y, s, d = 0, c = '#fff') => `<path class="av-tw" style="animation-delay:${d}s" fill="${c}" d="M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z"/>`;
  const RAYS = `<g class="av-rays" fill="#fff" opacity=".2">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M50 50 43 -34 57 -34Z" transform="rotate(${i * 45} 50 50)"/>`).join('')}</g>`;
  const SWEEP = '<g transform="rotate(25 50 50)"><rect class="av-sweep" x="-48" y="-30" width="20" height="160" fill="#fff" opacity=".42"/></g>';
  /* the scene (o.glow is the colour of the glow behind the art): a background (a radial gradient from the colours in bg), the art, and the shine that sweeps over it */
  const glowDef = (u, c) => `<radialGradient id="${u}w"><stop offset="0" stop-color="${c}" stop-opacity=".95"/><stop offset=".55" stop-color="${c}" stop-opacity=".35"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  const scene = (u, defs, bg, art, o = {}) => `<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true" focusable="false"><defs>${rad(u + 'b', bg)}${glowDef(u, o.glow || '#fff')}${defs}</defs><rect width="100" height="100" fill="url(#${u}b)"/>${o.rays ? RAYS : ''}${art}${SWEEP}</svg>`;
  const starPath = (cx, cy, ro, ri) => Array.from({ length: 10 }, (_, i) => { const a = (-90 + i * 36) * Math.PI / 180, r = i % 2 ? ri : ro; return (i ? 'L' : 'M') + (cx + r * Math.cos(a)).toFixed(1) + ' ' + (cy + r * Math.sin(a)).toFixed(1); }).join('') + 'Z';

  const ART = {
    /* ---------- tier 2 ---------- */
    bolt(u) {
      return scene(u, lin(u + 'g', ['#FFF6BF', '#F8CB45', '#E7662E']), ['#C86BE0', '#8E3BB0', '#3F1458'],
        `<circle class="av-glow" cx="50" cy="50" r="42" fill="url(#${u}w)"/><path class="av-zap" d="M60 7 24 56H46L38 93 78 40H54Z" fill="url(#${u}g)" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/>${tw(20, 24, 7, .2)}${tw(82, 72, 6, 1.1)}`, { glow: '#FFE27A' });
    },
    target(u) {
      const c = (r, f) => `<circle cx="50" cy="54" r="${r}" fill="${f}"/>`;
      return scene(u, '', ['#6A9BFF', '#165AF1', '#0A2A80'],
        `${c(37, '#fff')}${c(29, '#FA146E')}${c(21, '#fff')}${c(13, '#FA146E')}${c(5, '#fff')}<circle class="av-rip" cx="50" cy="54" r="37" fill="none" stroke="#fff" stroke-width="3"/>
         <g class="av-dart"><path d="M52 52 84 20" stroke="#12134B" stroke-width="4" stroke-linecap="round"/><path d="M76 26 80 13 94 9 90 23 84 24Z" fill="#F3B029"/></g>`);
    },
    flag(u) {
      return scene(u, '', ['#FFA566', '#E7662E', '#8A3208'],
        `<circle cx="22" cy="24" r="11" fill="#FFE27A" opacity=".85"/><path d="M-5 100 32 50 50 74 68 38 105 100Z" fill="#7A2C09"/><path d="M-5 100 24 68 44 100Z" fill="#A9440F"/><path d="M62 49 68 38 74 49 71 47 68 50 65 47Z" fill="#fff" opacity=".9"/>
         <rect x="66.5" y="10" width="3" height="30" rx="1.5" fill="#fff"/><g class="av-flag"><path d="M69.5 11 93 19 69.5 27Z" fill="#FA146E"/></g>${tw(80, 56, 5, .6)}`);
    },
    calendar(u) {
      const day = (i) => { const x = 26 + i * 10.4; return `<rect x="${x}" y="47" width="8.6" height="14" rx="2.5" fill="#E3E9FB"/><g class="av-day" style="animation-delay:${(i * .38).toFixed(2)}s"><rect x="${x}" y="47" width="8.6" height="14" rx="2.5" fill="#21C795"/><path d="M${x + 2} 54.6 ${x + 3.9} 56.6 ${x + 6.6} 51.8" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`; };
      return scene(u, '', ['#5CE8BE', '#21C795', '#0A6E52'],
        `<rect x="18" y="22" width="64" height="62" rx="9" fill="#fff"/><path d="M18 31a9 9 0 0 1 9-9h46a9 9 0 0 1 9 9v10H18Z" fill="#FA146E"/><rect x="33" y="14" width="6" height="14" rx="3" fill="#12134B"/><rect x="61" y="14" width="6" height="14" rx="3" fill="#12134B"/>${[0, 1, 2, 3, 4].map(day).join('')}<path class="av-glint" d="M50 66 53 73 61 74 55 79 57 87 50 83 43 87 45 79 39 74 47 73Z" fill="#F3B029"/>`);
    },
    flame(u) {
      return scene(u, lin(u + 'o', ['#FFE27A', '#F3B029', '#E7662E', '#DD2E27']) + lin(u + 'y', ['#FFFBD0', '#FFE27A', '#F8CB45']), ['#FF6A5A', '#C42A2A', '#4A0A16'],
        `<circle class="av-glow" cx="50" cy="64" r="42" fill="url(#${u}w)"/><g class="av-flick"><path d="M50 7C58 25 82 35 82 60 82 79 67 93 50 93 33 93 18 79 18 60 18 46 27 40 31 29 36 37 40 40 43 40 42 26 44 16 50 7Z" fill="url(#${u}o)"/><path d="M50 47C55 58 67 62 67 75 67 84 60 91 50 91 40 91 33 84 33 75 33 65 44 60 50 47Z" fill="url(#${u}y)"/></g>
         <circle class="av-ember" cx="30" cy="70" r="2.4" fill="#FFE27A"/><circle class="av-ember" style="animation-delay:.9s" cx="72" cy="66" r="2" fill="#FFE27A"/><circle class="av-ember" style="animation-delay:1.7s" cx="58" cy="76" r="1.8" fill="#fff"/>`, { glow: '#FF8A3D' });
    },
    shield(u) {
      return scene(u, lin(u + 'g', SILVER) + lin(u + 'i', ['#4C93FF', '#165AF1', '#0F3FB5']), ['#6FD3FF', '#1E90E8', '#082C73'],
        `<g class="av-breathe"><path d="M50 8 84 21V48C84 71 69 86 50 94 31 86 16 71 16 48V21Z" fill="url(#${u}g)"/><path d="M50 19 74 28V48C74 64 64 75 50 82 36 75 26 64 26 48V28Z" fill="url(#${u}i)"/><path d="M38 50 47 60 63 40" stroke="#fff" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>${tw(86, 16, 5, .4)}${tw(14, 80, 4, 1.3)}`);
    },
    maker(u) {
      return scene(u, lin(u + 'g', ['#FFFFFF', '#D5E0FA', '#8FA7E6'], 0, 0, 1, 0) + `<mask id="${u}m"><rect width="100" height="100" fill="#fff"/><rect x="43" y="0" width="14" height="24" fill="#000"/><circle cx="50" cy="82" r="4.2" fill="#000"/></mask>`, ['#5B86FF', '#1D3FB8', '#0A1450'],
        `<g class="av-wrench"><g transform="rotate(45 50 50)" mask="url(#${u}m)"><circle cx="50" cy="22" r="17" fill="url(#${u}g)"/><rect x="43" y="30" width="14" height="52" rx="7" fill="url(#${u}g)"/><circle cx="50" cy="82" r="10.5" fill="url(#${u}g)"/></g></g>${tw(22, 26, 6, .3, '#FFE27A')}${tw(80, 78, 6, 1.2, '#FFE27A')}<circle cx="78" cy="22" r="2.2" fill="#F3B029" class="av-glint"/>`);
    },

    /* ---------- tier 3 ---------- */
    puzzle(u) {
      return scene(u, lin(u + 'g', GOLD, 0, 0, 1, 1), ['#FF7DB0', '#C2278D', '#3F0F66'],
        `<circle class="av-glow" cx="50" cy="52" r="44" fill="url(#${u}w)"/><g class="av-float"><path d="M30 34h14a8 8 0 1 1 16 0h14v14a8 8 0 1 1 0 16v14H60a8 8 0 1 0-16 0H30V64a8 8 0 1 1 0-16Z" fill="url(#${u}g)" stroke="#FFF6D0" stroke-width="2" stroke-linejoin="round"/><path d="M34 38h8M34 62v-8" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/></g>${tw(16, 22, 8, 0)}${tw(86, 30, 6, .7)}${tw(80, 84, 7, 1.4)}${tw(14, 78, 5, 2)}`, { rays: true, glow: '#FFD0EC' });
    },
    star(u) {
      return scene(u, lin(u + 'g', GOLD) + lin(u + 'i', ['#FFFBE0', '#FFE27A']), ['#3E6BFF', '#1A2B9C', '#070B38'],
        `<circle class="av-glow" cx="50" cy="52" r="44" fill="url(#${u}w)"/><g class="av-coin"><path d="${starPath(50, 54, 40, 17)}" fill="url(#${u}g)" stroke="#FFF6D0" stroke-width="2.4" stroke-linejoin="round"/><path d="${starPath(50, 54, 24, 10)}" fill="url(#${u}i)" opacity=".85"/></g>${tw(14, 20, 8, 0)}${tw(86, 18, 6, .8)}${tw(88, 78, 7, 1.5)}${tw(12, 74, 5, 2.1)}`, { rays: true, glow: '#FFE27A' });
    },
    bulb(u) {
      return scene(u, lin(u + 'g', ['#FFFDE0', '#FFE680', '#F8B72E']), ['#FFB75E', '#E7662E', '#5E1D05'],
        `<circle class="av-glow" cx="50" cy="36" r="46" fill="url(#${u}w)"/><g class="av-beams" stroke="#FFF6BF" stroke-width="3.4" stroke-linecap="round"><path d="M50 -2V3M18 9 21 13M82 9 79 13M5 34H10M90 34H95"/></g>
         <path d="M50 10C34 10 24 22 24 36 24 46 30 52 35 59 38 63 38 66 38 69H62C62 66 62 63 65 59 70 52 76 46 76 36 76 22 66 10 50 10Z" fill="url(#${u}g)" stroke="#fff" stroke-width="2"/>
         <path class="av-fil" d="M42 50 47 38 50 46 53 38 58 50" stroke="#E7662E" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M33 26C35 20 40 16 44 15" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
         <rect x="38" y="71" width="24" height="7" rx="3" fill="#E4E9F7"/><rect x="40" y="79" width="20" height="6" rx="3" fill="#B3BDDB"/><rect x="44" y="86" width="12" height="5" rx="2.5" fill="#8793BC"/>${tw(16, 62, 6, .3)}${tw(86, 62, 7, 1.2)}`, { rays: true, glow: '#FFE680' });
    },
    flask(u) {
      const shape = 'M40 12H60V34L80 74C84 83 79 91 69 91H31C21 91 16 83 20 74L40 34Z';
      return scene(u, lin(u + 'l', ['#FF9AD9', '#C23DD0', '#6B1FA8']) + `<clipPath id="${u}c"><path d="${shape}"/></clipPath>`, ['#40E6B8', '#0E9C78', '#042F44'],
        `<circle class="av-glow" cx="50" cy="62" r="42" fill="url(#${u}w)"/><path d="${shape}" fill="#fff" opacity=".18"/><g clip-path="url(#${u}c)"><g class="av-wave"><path d="M-60 58Q-45 51-30 58T0 58 30 58 60 58 90 58 120 58 150 58 180 58V100H-60Z" fill="url(#${u}l)"/></g>
         <circle class="av-bub" cx="42" cy="84" r="3.4" fill="#fff" opacity=".85"/><circle class="av-bub" style="animation-delay:.8s" cx="56" cy="86" r="2.6" fill="#fff" opacity=".85"/><circle class="av-bub" style="animation-delay:1.5s" cx="63" cy="82" r="3" fill="#fff" opacity=".85"/></g>
         <path d="${shape}" fill="none" stroke="#fff" stroke-width="3.2" stroke-linejoin="round"/><rect x="36" y="5" width="28" height="9" rx="3.5" fill="#C98B4B" stroke="#fff" stroke-width="1.6"/><path d="M45 17V34L29 70" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".6"/>${tw(20, 30, 6, 0, '#FFE27A')}${tw(82, 40, 7, .9, '#FFE27A')}${tw(76, 16, 5, 1.7)}`, { rays: true, glow: '#C8FFEE' });
    },
    crown(u) {
      return scene(u, lin(u + 'g', GOLD) + lin(u + 'h', ['#FFF6BF', '#F3B029', '#B77A0B']), ['#FFB347', '#D8452E', '#3E0E55'],
        `<circle class="av-glow" cx="50" cy="52" r="46" fill="url(#${u}w)"/><g class="av-float"><path d="M19 74 13 33 36 54 50 21 64 54 87 33 81 74Z" fill="url(#${u}g)" stroke="#FFF6D0" stroke-width="2" stroke-linejoin="round"/><rect x="18" y="74" width="64" height="13" rx="4.5" fill="url(#${u}h)" stroke="#FFF6D0" stroke-width="1.6"/>
         <circle class="av-gem" cx="13" cy="31" r="5.2" fill="#FA146E" stroke="#fff" stroke-width="1.4"/><circle class="av-gem" style="animation-delay:.6s" cx="50" cy="19" r="6.2" fill="#4BA3FF" stroke="#fff" stroke-width="1.4"/><circle class="av-gem" style="animation-delay:1.2s" cx="87" cy="31" r="5.2" fill="#21C795" stroke="#fff" stroke-width="1.4"/>
         <circle cx="34" cy="80.5" r="3" fill="#fff" opacity=".9"/><circle cx="50" cy="80.5" r="3.4" fill="#FA146E"/><circle cx="66" cy="80.5" r="3" fill="#fff" opacity=".9"/><path d="M28 70 22 44 34 55" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity=".55"/></g>${tw(12, 14, 7, 0)}${tw(90, 56, 6, .9)}${tw(10, 62, 5, 1.6)}${tw(70, 10, 5, 2.2)}`, { rays: true, glow: '#FFE27A' });
    },
    agent(u) {
      return scene(u, lin(u + 'g', SILVER) + `<linearGradient id="${u}r" gradientUnits="userSpaceOnUse" x1="6" y1="6" x2="94" y2="94">${stops(['#FA146E', '#F3B029', '#21C795', '#165AF1', '#9C3DB3', '#FA146E'])}</linearGradient>`, ['#4A4FEA', '#1B1B80', '#06082A'],
        `<circle class="av-glow" cx="50" cy="52" r="44" fill="url(#${u}w)"/><g class="av-halo"><circle cx="50" cy="50" r="45" fill="none" stroke="url(#${u}r)" stroke-width="5"/></g>
         <g class="av-float"><rect x="48.5" y="19" width="3" height="14" rx="1.5" fill="#C9D6FF"/><circle class="av-orb" cx="50" cy="17" r="5.4" fill="#FA146E" stroke="#fff" stroke-width="1.4"/><rect x="19" y="45" width="7" height="16" rx="3.5" fill="#93AEEF"/><rect x="74" y="45" width="7" height="16" rx="3.5" fill="#93AEEF"/>
         <rect x="25" y="32" width="50" height="42" rx="15" fill="url(#${u}g)" stroke="#fff" stroke-width="1.6"/><rect x="32" y="41" width="36" height="24" rx="11" fill="#0E1448"/>
         <g class="av-eyes"><circle cx="43" cy="52" r="4.8" fill="#5EEBFF"/><circle cx="57" cy="52" r="4.8" fill="#5EEBFF"/></g><path d="M44 60Q50 64 56 60" stroke="#5EEBFF" stroke-width="2.2" fill="none" stroke-linecap="round"/>
         <path d="M31 78H69V84a8 8 0 0 1-8 8H39a8 8 0 0 1-8-8Z" fill="url(#${u}g)" stroke="#fff" stroke-width="1.4"/><circle cx="50" cy="85" r="2.6" fill="#165AF1"/></g>${tw(10, 28, 6, .2)}${tw(90, 30, 5, 1)}${tw(88, 80, 6, 1.8)}`, { rays: true, glow: '#7CF0FF' });
    }
  };
  FD.avatarArt = (id) => (ART[id] ? ART[id]('av' + (++n)) : '');
  FD.avatarArt.has = (id) => Object.prototype.hasOwnProperty.call(ART, id);
})();
