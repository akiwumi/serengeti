// The ranger and the five animals, animated. The wallpaper is cut into a layer per
// character (tools/rig_crew.py); each layer sways around its own pivot over a filled-in plate.
//
//   idle   a slow, out-of-step sway (start screen, breaks, paused timers)
//   clock  a hop on every tick of the timer and a tick-tock sway, kept in time with the clock
import { RIG } from './crew-data.js?v=4';

const pct = (v, of) => `${(v / of * 100).toFixed(3)}%`;
// each character moves a little differently: sway amount, direction, lag behind the tick, idle speed
const STYLE = {
  elephant: { sway: 2.2, dir: -1, lag: 60, idle: 3.4 },
  giraffe: { sway: 2.6, dir: 1, lag: 0, idle: 2.9 },
  zebra: { sway: 2.2, dir: -1, lag: 90, idle: 3.1 },
  ranger: { sway: 1.6, dir: 1, lag: 30, idle: 3.7 },
  lion: { sway: 2.4, dir: -1, lag: 120, idle: 3.2 },
  hippo: { sway: 2, dir: 1, lag: 150, idle: 3.5 },
};

/**
 * HTML for the animated crew. It fills its positioned parent like a background
 * anchored to the bottom (cover), so it lines up with the static wallpaper.
 * mode: 'idle' | 'clock' | 'still'. For 'clock', pass the timer so the hops land on its seconds.
 */
export function crew({ mode = 'idle', timer = null, title = false, label = '' } = {}) {
  const { width: W, height: H } = RIG;
  // The timer shows ceil(left) seconds, so its seconds turn over when (endAt - now) crosses a whole second.
  const sync = timer?.endAt ? -((Date.now() - timer.endAt) % 2000 + 2000) % 2000 : 0;
  const layers = RIG.layers.map(l => {
    const s = STYLE[l.name] || STYLE.ranger;
    return `<img class="cr-l cr-${l.name}" src="assets/crew/${l.name}.webp" alt="" draggable="false" style="left:${pct(l.x, W)};top:${pct(l.y, H)};width:${pct(l.w, W)};transform-origin:${l.ox}% ${l.oy}%;--sway:${s.sway}deg;--dir:${s.dir};--lag:${s.lag}ms;--idle:${s.idle}s">`;
  }).join('');
  const t = RIG.title;
  const heading = title && t ? `<img class="cr-title" src="assets/crew/title.webp" alt="Serengeti" draggable="false" style="left:${pct(t.x, W)};top:${pct(t.y, H)};width:${pct(t.w, W)}">` : '';
  const paused = mode === 'clock' && timer && timer.state !== 'running';
  return `<div class="crew-rig cr-${paused ? 'idle cr-paused' : mode}" style="--sync:${sync}ms" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>
    <div class="cr-stage"><img class="cr-plate" src="assets/crew/plate.jpg" alt="" draggable="false">${layers}${heading}</div></div>`;
}

/** Restart the hops in time with the clock (after a pause/resume without a re-render). */
export function syncCrew(root, timer) {
  root?.querySelectorAll('.crew-rig').forEach(el => {
    const running = timer?.state === 'running';
    el.classList.toggle('cr-clock', running);
    el.classList.toggle('cr-idle', !running);
    el.classList.toggle('cr-paused', !running);
    if (running && timer.endAt) el.style.setProperty('--sync', `${-((Date.now() - timer.endAt) % 2000 + 2000) % 2000}ms`);
  });
}
