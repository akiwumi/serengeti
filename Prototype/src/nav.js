// The navigation bar, shown across the whole app: Today (home, and the timer while one runs),
// Plan, the Reserve map, Coins (wallet and shop) and the menu (friends, chats, settings). It contracts to just the Home button while the map
// is being moved or a page is scrolled. A tap on the contracted bar only expands it;
// the buttons work again once it is open.
const $ = (id) => document.getElementById(id);

const ICON = {
  home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><circle cx="12" cy="14.5" r="2.6"/><path d="M12 13.2v1.3l.9.6"/>',
  friends: '<circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.8"/><path d="M2.5 20c.8-4 3.6-6 6.5-6s5.7 2 6.5 6M15 14.5c3 0 5.5 1.6 6.3 5"/>',
  chats: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  plan: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4M8 14h3M8 17h6"/>',
  shop: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.6"/><path d="M12 9.8v4.4"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
};
const ITEMS = [
  ['home', 'Today'], ['plan', 'Plan'], ['map', 'Reserve'], ['shop', 'Coins'], ['menu', 'Menu'],
];
const svg = (k) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

export function initNav(actions) {
  const nav = document.createElement('nav');
  nav.id = 'appnav';
  nav.className = 'appnav';
  nav.setAttribute('aria-label', 'Main navigation');
  // The menu button keeps the id the menu uses for its unread dot.
  nav.innerHTML = ITEMS.map(([key, label]) =>
    `<button type="button" class="ni ni-${key}" data-nav="${key}" ${key === 'menu' ? 'id="menubtn"' : key === 'chats' ? 'id="navchats"' : ''}>${svg(key)}<span>${label}</span></button>`).join('');
  document.body.appendChild(nav);

  let collapsed = false;
  const label = () => nav.querySelector('.ni-home').setAttribute('aria-label', collapsed ? 'Show navigation' : 'Today');
  function collapse() {
    if (collapsed || nav.hidden) return;
    collapsed = true; nav.classList.add('collapsed');
    nav.querySelectorAll('.ni:not(.ni-home)').forEach(b => { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); });
    label();
  }
  function expand() {
    if (!collapsed) return;
    collapsed = false; nav.classList.remove('collapsed');
    nav.querySelectorAll('.ni').forEach(b => { b.removeAttribute('tabindex'); b.removeAttribute('aria-hidden'); });
    label();
  }
  label();

  // Capture phase: while contracted, the first tap anywhere on the bar only opens it.
  nav.addEventListener('click', (event) => {
    if (collapsed) { event.preventDefault(); event.stopPropagation(); expand(); return; }
    const key = event.target.closest('[data-nav]')?.dataset.nav;
    if (key) actions[key]?.();
  }, true);

  // Moving the map (one finger drag, pinch, wheel) contracts the bar. A plain tap doesn't.
  let press = null;
  const onMap = (t) => t instanceof Element && t.id === 'gl';
  addEventListener('pointerdown', (e) => { if (onMap(e.target)) press = { id: e.pointerId, x: e.clientX, y: e.clientY }; }, true);
  addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) { press = null; collapse(); }
  }, true);
  const release = (e) => {
    if (!press || e.pointerId !== press.id) return;
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) collapse();   // a quick flick
    press = null;
  };
  addEventListener('pointerup', release, true);
  addEventListener('pointercancel', release, true);
  addEventListener('wheel', (e) => { if (onMap(e.target)) collapse(); }, { capture: true, passive: true });

  // Scrolling any page or panel contracts it too, but only when a person scrolled:
  // pages that jump back to the top when they open don't count.
  let lastInput = -Infinity;
  const touched = () => { lastInput = performance.now(); };
  for (const type of ['wheel', 'touchmove']) addEventListener(type, touched, { capture: true, passive: true });
  addEventListener('keydown', () => {
    if (!document.activeElement?.closest('input, textarea, select, [contenteditable]')) touched();
  }, { capture: true, passive: true });
  addEventListener('pointermove', (e) => { if (e.buttons) touched(); }, { capture: true, passive: true });
  const tops = new WeakMap();
  document.addEventListener('scroll', (e) => {
    const el = e.target === document ? document.scrollingElement : e.target;
    if (!(el instanceof Element) || nav.contains(el)) return;
    const before = tops.get(el) ?? 0;   // a page starts at the top until it first scrolls
    tops.set(el, el.scrollTop);
    if (Math.abs(el.scrollTop - before) > 4 && performance.now() - lastInput < 600) collapse();
  }, { capture: true, passive: true });

  return {
    el: nav, collapse, expand,
    get collapsed() { return collapsed; },
    setHidden(hide) { nav.hidden = !!hide; if (hide) press = null; },
    setCurrent(key) { nav.querySelectorAll('.ni').forEach(b => b.dataset.nav === key ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); },
  };
}
