// A burst of confetti across the whole screen when a focus session runs to the end.
// Paper scraps in the reserve's colours, falling with a little flutter. Skipped for reduced motion.
const COLOURS = ['#E8B04A', '#C0623A', '#7C9A52', '#F3D3C2', '#5E8FA0', '#FFF4E2', '#B8693C', '#B9D88A'];

export function confetti({ count = 170, duration = 4200 } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'confetti';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', zIndex: '70', pointerEvents: 'none' });
  document.body.appendChild(canvas);
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = innerWidth, h = innerHeight;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const g = canvas.getContext('2d');
  g.scale(dpr, dpr);

  // two cannons from the bottom corners and a shower from the top
  const bits = Array.from({ length: count }, (_, i) => {
    const kind = i % 3;
    const fromLeft = kind === 0, top = kind === 2;
    const angle = top ? Math.PI / 2 + (Math.random() - .5) * .6 : (fromLeft ? -Math.PI / 3 : -2 * Math.PI / 3) + (Math.random() - .5) * .7;
    const speed = top ? 1 + Math.random() * 2 : 11 + Math.random() * 7;
    return {
      x: top ? Math.random() * w : fromLeft ? -10 : w + 10,
      y: top ? -20 - Math.random() * h * .4 : h * .85,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      size: 6 + Math.random() * 7, ratio: .4 + Math.random() * .5,
      spin: Math.random() * Math.PI * 2, vspin: (Math.random() - .5) * .35,
      flutter: Math.random() * Math.PI * 2,
      colour: COLOURS[i % COLOURS.length], round: i % 7 === 0,
    };
  });

  const start = performance.now();
  let last = start;
  function frame(now) {
    const dt = Math.min(2, (now - last) / 16.7); last = now;
    const age = now - start;
    g.clearRect(0, 0, w, h);
    g.globalAlpha = Math.max(0, Math.min(1, (duration - age) / 700));
    for (const b of bits) {
      b.vy += .28 * dt; b.vx *= Math.pow(.985, dt); b.vy = Math.min(b.vy, 4.2);
      b.flutter += .12 * dt; b.spin += b.vspin * dt;
      b.x += (b.vx + Math.sin(b.flutter) * .9) * dt; b.y += b.vy * dt;
      g.save();
      g.translate(b.x, b.y); g.rotate(b.spin);
      g.scale(1, Math.abs(Math.cos(b.flutter)) * .8 + .2);   // the scrap turning over as it falls
      g.fillStyle = b.colour;
      if (b.round) { g.beginPath(); g.arc(0, 0, b.size * .45, 0, Math.PI * 2); g.fill(); }
      else g.fillRect(-b.size / 2, -b.size * b.ratio / 2, b.size, b.size * b.ratio);
      g.restore();
    }
    if (age < duration) requestAnimationFrame(frame);
    else canvas.remove();
  }
  requestAnimationFrame(frame);
}
