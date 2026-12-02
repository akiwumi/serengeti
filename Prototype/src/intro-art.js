// Illustrations for the first-run intro, drawn in the reserve's flat style:
// red Serengeti earth, umbrella acacias and the animal sprites from assets/.

export function mound(arrow = false) {
  return `<svg class="in-mound" viewBox="0 0 260 130" aria-hidden="true">
    <defs>
      <linearGradient id="in-earth" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#B8693C"/><stop offset=".55" stop-color="#93502C"/><stop offset="1" stop-color="#6E381D"/>
      </linearGradient>
      <radialGradient id="in-top" cx=".5" cy=".4" r=".7">
        <stop offset="0" stop-color="#D9A05A"/><stop offset="1" stop-color="#B9783F"/>
      </radialGradient>
    </defs>
    <path d="M6 26 A124 104 0 0 0 254 26 Z" fill="url(#in-earth)"/>
    <ellipse cx="130" cy="26" rx="124" ry="20" fill="url(#in-top)"/>
    <ellipse cx="130" cy="24" rx="54" ry="7" fill="#A8683A" opacity=".45"/>
    <g stroke="#8E9B4E" stroke-width="3" stroke-linecap="round" fill="none">
      <path d="M30 26l-4-10M34 27l2-11M38 26l6-8"/>
      <path d="M212 24l-3-11M217 25l3-10M222 26l7-7"/>
    </g>
    <g fill="#7A4225" opacity=".5"><ellipse cx="70" cy="62" rx="12" ry="6"/><ellipse cx="170" cy="78" rx="15" ry="7"/><ellipse cx="120" cy="98" rx="10" ry="5"/></g>
    ${arrow ? `<g class="in-arrow"><path d="M130 -46v52" stroke="#FFF8EC" stroke-width="12" stroke-linecap="round"/><path d="M108 -10l22 22 22-22" fill="none" stroke="#FFF8EC" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></g>` : ''}
  </svg>`;
}

// The calf the player grows: a newborn on the earth, with the yearling it becomes shown faintly beside it.
export function calfGrowth(species = 'plains-zebra') {
  return `<div class="in-calfgrow">
    <img class="in-calf-now in-rise" src="assets/families/${species}/01-baby.png" alt="">
    <svg class="in-calf-arrow" viewBox="0 0 60 24" aria-hidden="true"><path d="M4 12h44M40 4l10 8-10 8" fill="none" stroke="#3E2418" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="5 6"/></svg>
    <img class="in-calf-next" src="assets/families/${species}/04-teenager.png" alt="">
    <svg class="in-calf-spark" viewBox="0 0 200 120" aria-hidden="true"><g fill="#FFF6C8">${[[30, 30], [92, 10], [150, 34], [176, 80]].map(([x, y], i) => `<path style="animation-delay:${i * .4}s" d="M${x} ${y - 7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>`).join('')}</g></svg>
  </div>`;
}

// 10 minutes on the timer becomes 8 Coins (the rule in study-store.mjs: 0.8 a focus minute).
export function coinReward() {
  return `<div class="in-coins" aria-hidden="true">
    <svg class="in-coin-clock" viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="#FFF8EC"/><circle cx="60" cy="60" r="50" fill="none" stroke="#3E2418" stroke-width="7" stroke-dasharray="314" stroke-dashoffset="0" transform="rotate(-90 60 60)"/><text x="60" y="68" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-weight="700" font-size="26" fill="#3E2418">10:00</text></svg>
    <svg class="in-coin-arrow" viewBox="0 0 60 24"><path d="M4 12h44M40 4l10 8-10 8" fill="none" stroke="#3E2418" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <span class="in-coin in-pop"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#E8B04A"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="#B9772F" stroke-width="2"/></svg><b>+8</b></span>
  </div>`;
}

// An umbrella acacia (scenery). stage: 'seedling' | 'sapling' | 'tree'
export function acacia(stage = 'sapling', cls = '') {
  if (stage === 'seedling') {
    return `<svg class="in-acacia ${cls}" viewBox="0 0 120 120" aria-hidden="true">
      <path d="M60 118c0-22 1-38 3-50" stroke="#6B4A2B" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M62 70c-18-2-32-14-32-30 18 0 32 12 32 30z" fill="#8DB052"/>
      <path d="M63 66c6-18 24-28 40-24-4 18-22 28-40 24z" fill="#A6C463"/>
    </svg>`;
  }
  const big = stage === 'tree';
  return `<svg class="in-acacia ${cls}" viewBox="0 0 220 220" aria-hidden="true">
    <path d="M108 218c2-34 0-62-4-86" stroke="#6E4A2E" stroke-width="${big ? 12 : 9}" fill="none" stroke-linecap="round"/>
    <path d="M104 150c-14-10-26-24-34-44M106 142c14-10 26-22 36-40" stroke="#6E4A2E" stroke-width="${big ? 8 : 6}" fill="none" stroke-linecap="round"/>
    <path d="M14 98c6-30 50-50 96-50s88 18 96 50z" fill="#93AD62"/>
    <path d="M14 98h192c-6 10-14 4-20 10-6-6-14 2-20-4-6 6-14 0-20 6-6-6-14 2-20-4-6 6-14-2-20 4-6-6-14 2-20-4-6 6-14-2-20 4-6-6-14 2-20-4-6 6-14 0-12-8z" fill="#7C9A52"/>
    <g fill="#B9CC86" opacity=".7">${[[52, 72], [86, 62], [124, 60], [160, 70], [104, 80], [140, 84], [70, 86]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3"/>`).join('')}</g>
    ${big ? '' : `<g class="in-sparkle" fill="#FFF6C8">${[[40, 40], [176, 36], [112, 22], [196, 92]].map(([x, y], i) => `<path style="animation-delay:${i * .4}s" d="M${x} ${y - 7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>`).join('')}</g>`}
  </svg>`;
}

// The reserve as a raised slab of savanna with the reserve's animals standing on it.
const CAST = {
  few: [
    ['masai-giraffe', 30, 28, 30], ['plains-zebra', 58, 44, 26], ['elephant', 20, 52, 32],
    ['families/plains-zebra/01-baby', 72, 62, 30], ['lion', 44, 66, 24],
  ],
  many: [
    ['masai-giraffe', 24, 22, 28], ['elephant', 52, 24, 30], ['rhino', 74, 38, 26], ['plains-zebra', 14, 46, 24],
    ['lion', 40, 44, 22], ['hippopotamus', 62, 56, 24], ['ostrich', 84, 56, 16], ['blue-wildebeest', 26, 66, 22],
    ['families/elephant/01-baby', 44, 74, 26], ['warthog', 70, 76, 15], ['cheetah', 36, 84, 18],
  ],
};

export function reserveSlab(kind = 'few', ranger = null) {
  const trees = kind === 'many' ? [[8, 30], [88, 34], [56, 6]] : [[80, 22], [10, 34]];
  const items = [...CAST[kind]];
  if (ranger) items.push([ranger, 64, 80, 22]);
  return `<div class="in-slab ${kind}">
    <svg viewBox="0 0 360 250" aria-hidden="true">
      <path d="M10 108 180 196 180 246 10 158z" fill="#A8613A"/>
      <path d="M180 196 350 108 350 158 180 246z" fill="#86492A"/>
      <g fill="#7C4024" opacity=".5"><ellipse cx="60" cy="150" rx="12" ry="6"/><ellipse cx="120" cy="190" rx="14" ry="7"/><ellipse cx="250" cy="190" rx="13" ry="6"/><ellipse cx="310" cy="146" rx="11" ry="5"/></g>
      <path d="M180 20 350 108 180 196 10 108z" fill="#E2B867"/>
      <path d="M180 20 350 108 180 196 10 108z" fill="url(#in-sun)" opacity=".6"/>
      <defs><radialGradient id="in-sun" cx=".45" cy=".35" r=".7"><stop offset="0" stop-color="#F6DA92"/><stop offset="1" stop-color="#E2B867" stop-opacity="0"/></radialGradient></defs>
      <path d="M10 108 180 196 350 108" fill="none" stroke="#C99A4E" stroke-width="5"/>
      <path d="M40 116c40 4 60 30 120 26s90-34 160-26" stroke="#86B5C6" stroke-width="7" fill="none" opacity=".75" stroke-linecap="round"/>
      <g stroke="#B98E46" stroke-width="2.4" stroke-linecap="round">${[[90, 70], [140, 54], [220, 62], [260, 90], [120, 120], [200, 150], [280, 120], [70, 108], [160, 170], [230, 130]].map(([x, y]) => `<path d="M${x} ${y}l-3-7M${x + 3} ${y}l1-8M${x + 6} ${y}l4-6"/>`).join('')}</g>
    </svg>
    ${trees.map(([x, y]) => `<span class="in-tree" style="left:${x}%;top:${y}%">${acacia('tree')}</span>`).join('')}
    ${items.map(([src, x, y, w], i) => `<img class="in-animal" src="assets/${src}.png" alt="" style="left:${x}%;top:${y}%;width:${w}%;animation-delay:${.15 + i * .07}s">`).join('')}
  </div>`;
}
