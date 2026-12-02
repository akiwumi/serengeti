// Section headers for the study pages, the field watch panel and the menu.
// Each header is a close-up stage: the reserve's characters stand large in the
// foreground, cropped by the page like a camera that has walked right up to them,
// with swaying grass in front. The 3D wallpaper (backdrop.js) shows the location
// behind them, so every section has its own place in the reserve.

const A = name => `assets/${name}.png`;

// Where each section is set. Shown above the title and used by the wallpaper.
export const PLACES = {
  today: 'Seronera Valley', plan: 'Moru Kopjes', history: 'Western Corridor', report: 'Lake Ndutu',
  weekly: 'Lobo Valley', stats: 'Mara River', badges: 'Northern Serengeti', settings: 'Southern Plains',
  menu: 'Seronera Valley', reserve: 'Seronera Valley', store: 'Lobo Valley', wallet: 'Lobo Valley',
  family: 'Seronera Valley', profile: 'Moru Kopjes', copatrol: 'Western Corridor', backup: 'Southern Plains',
  patrol: 'Seronera Valley', default: 'Seronera Valley',
};

// A cast for each section: [sprite, starting x %, height % of the stage, kind].
// The kind picks what each character does as it wanders (header-life.js).
export const CASTS = {
  today: [['masai-giraffe', 16, 100, 'tall'], ['families/plains-zebra/01-baby', 78, 56, 'calf']],
  plan: [['elephant', 74, 88, 'big'], ['families/elephant/01-baby', 34, 52, 'calf']],
  history: [['elephant', 24, 88, 'big'], ['warthog', 80, 46, 'small']],
  report: [['plains-zebra', 76, 78, 'grazer'], ['families/plains-zebra/01-baby', 30, 54, 'calf']],
  weekly: [['rhino', 74, 66, 'big'], ['blue-wildebeest', 22, 72, 'grazer']],
  stats: [['masai-giraffe', 80, 100, 'tall'], ['families/masai-giraffe/01-baby', 30, 58, 'calf']],
  badges: [['lion', 74, 70, 'cat'], ['cheetah', 24, 62, 'cat']],
  settings: [['hippopotamus', 72, 66, 'big'], ['vervet-monkey', 22, 44, 'small']],
  menu: [['masai-giraffe', 82, 100, 'tall'], ['plains-zebra', 20, 76, 'grazer']],
  reserve: [['elephant', 78, 88, 'big'], ['families/plains-zebra/01-baby', 22, 54, 'calf']],
  store: [['ostrich', 78, 92, 'bird'], ['springbok', 22, 58, 'grazer']],
  family: [['families/masai-giraffe/05-mom', 78, 100, 'tall'], ['families/masai-giraffe/01-baby', 30, 58, 'calf']],
  copatrol: [['plains-zebra', 24, 78, 'grazer'], ['plains-zebra', 76, 76, 'grazer']],
  default: [['plains-zebra', 76, 76, 'grazer'], ['masai-giraffe', 20, 100, 'tall']],
};

// Foreground grass: a row of blades that sway in the wind, each clump on its own beat.
function grass(seed) {
  let s = seed;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const clumps = [];
  for (let i = 0; i < 22; i++) {
    const x = i * 19 + r() * 12 - 4, h = 18 + r() * 26, tone = ['#C99A4E', '#B88A3E', '#D9B062', '#A57A34'][i % 4];
    const blades = [-.32, -.12, .08, .3].map((lean, j) =>
      `<path d="M${x + j * 2.4} 64 Q${x + j * 2.4 + lean * h * .6} ${64 - h * .6} ${x + j * 2.4 + lean * h} ${64 - h * (.9 + r() * .2)}" />`).join('');
    clumps.push(`<g class="sv-blades" style="--d:${(r() * -3).toFixed(2)}s;--t:${(2.6 + r() * 1.6).toFixed(2)}s;transform-origin:${x + 4}px 64px" stroke="${tone}">${blades}</g>`);
  }
  return `<svg class="sv-grass" viewBox="0 0 420 64" preserveAspectRatio="none" aria-hidden="true">
    <g fill="none" stroke-width="2.4" stroke-linecap="round">${clumps.join('')}</g></svg>`;
}

/**
 * The header stage for a section.
 * kind: section key. ranger: sprite name for the player's ranger. compact: a shorter stage.
 * title / eyebrow: optional heading laid over the stage. calf: sprite for the player's own calf.
 */
export function scene(kind = 'default', { ranger = null, compact = false, title = '', eyebrow = '', calf = null } = {}) {
  const cast = [...(CASTS[kind] || CASTS.default)];
  if (calf) cast.splice(1, 1, [calf, cast[1]?.[1] ?? 30, 56, 'calf']);
  if (ranger) cast.push([ranger, 50, 80, 'ranger']);
  const seed = [...kind].reduce((sum, ch) => sum + ch.charCodeAt(0), 7);
  // taller characters stand further back
  const people = cast.map(([src, x, h, type], i) =>
    `<span class="sv-c" data-kind="${type}" data-x="${x}" style="--h:${h}%;--i:${i};--z:${200 - h};--x:${x}vw">
      <span class="sv-face"><img src="${A(src)}" alt="" draggable="false"></span></span>`).join('');
  return `<figure class="sv-scene sv-k-${kind} ${compact ? 'compact' : ''}" aria-hidden="${title ? 'false' : 'true'}">
    ${grass(seed)}
    <div class="sv-cast" aria-hidden="true">${people}</div>
    ${title ? `<figcaption class="sv-cap"><span class="sv-place">${eyebrow || PLACES[kind] || PLACES.default}</span><h1 tabindex="-1">${title}</h1></figcaption>` : ''}
  </figure>`;
}

// A trail of paw prints, used as a divider.
export const prints = `<svg class="sv-prints" viewBox="0 0 160 16" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => {
  const x = 10 + i * 34, y = i % 2 ? 4 : 10;
  return `<g transform="translate(${x} ${y})" fill="currentColor"><ellipse cx="0" cy="3" rx="3.6" ry="3"/><circle cx="-3.6" cy="-2.2" r="1.3"/><circle cx="-1.2" cy="-3.8" r="1.3"/><circle cx="1.4" cy="-3.8" r="1.3"/><circle cx="3.8" cy="-2.2" r="1.3"/></g>`;
}).join('')}</svg>`;
