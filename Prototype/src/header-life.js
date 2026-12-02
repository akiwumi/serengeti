// Life in the section headers. Every character on a header stage wanders about on its own:
// it walks or trots to a new spot (turning to face the way it goes), then does something
// that suits it — grazing, hopping, looking around, waving, shaking off flies — and rests
// before moving on. Characters always stay wholly inside the stage.
// Turned off with Reduce Motion: the cast then stands still where it was placed.

// What each kind of character does between walks, with how likely each is.
const ACTIONS = {
  ranger: [['wave', 3], ['look', 3], ['rest', 2], ['stretch', 1]],
  calf: [['hop', 4], ['graze', 2], ['look', 2], ['trot', 3]],
  tall: [['graze', 3], ['look', 2], ['rest', 3], ['sway', 2]],
  big: [['graze', 2], ['shake', 2], ['rest', 3], ['sway', 2]],
  grazer: [['graze', 4], ['look', 2], ['shake', 1], ['trot', 2]],
  cat: [['stretch', 2], ['look', 3], ['rest', 3], ['trot', 2]],
  bird: [['look', 3], ['shake', 2], ['trot', 3], ['graze', 1]],
  small: [['graze', 3], ['hop', 2], ['trot', 3], ['look', 1]],
};
// How long each action plays (ms).
const LENGTH = { graze: 2600, hop: 1400, sway: 4200, wave: 2000, shake: 1080, stretch: 2000 };
// Walking speed as a share of the stage width per second, by kind.
const SPEED = { ranger: .09, calf: .12, tall: .06, big: .05, grazer: .08, cat: .1, bird: .11, small: .12 };

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const live = new Set();
const pick = (list) => {
  let total = list.reduce((sum, [, w]) => sum + w, 0), r = Math.random() * total;
  for (const [name, w] of list) if ((r -= w) <= 0) return name;
  return list[0][0];
};
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

class Actor {
  constructor(el, stage) {
    this.el = el; this.stage = stage;
    this.img = el.querySelector('img'); this.face = el.querySelector('.sv-face');
    this.kind = el.dataset.kind || 'grazer';
    this.x = null; this.facing = 1;
    this.alive = true;
  }
  bounds() {
    const W = this.stage.clientWidth, w = this.el.offsetWidth || 0, pad = 8;
    return [pad, Math.max(pad, W - w - pad), W, w];
  }
  place() {
    const [min, max, W, w] = this.bounds();
    const want = (Number(this.el.dataset.x) || 50) / 100 * W - w / 2;
    this.x = Math.min(max, Math.max(min, want));
    this.el.style.transition = 'none';
    this.el.style.setProperty('--x', `${this.x}px`);
    // start facing the middle of the stage
    this.facing = 0; this.turn(this.x + w / 2 > W / 2 ? -1 : 1);
  }
  turn(dir) {
    if (dir === this.facing) return;
    this.facing = dir;
    this.face.style.setProperty('--face', String(dir));
  }
  play(name, ms) {
    this.img.className = `a-${name}`;
    return wait(ms).then(() => { if (this.img.className === `a-${name}`) this.img.className = ''; });
  }
  async walk(trot = false) {
    const [min, max, W] = this.bounds();
    if (max - min < 20) return;
    // somewhere new, at least a fifth of the stage away, and as clear of the others as possible:
    // try a few spots and keep the one whose centre is furthest from everyone else's (their
    // x is already where they are heading, so two never pick the same place)
    const w = this.el.offsetWidth || 0, others = (this.stage._actors || []).filter(a => a !== this && a.x != null);
    const gap = (x) => others.length ? Math.min(...others.map(a => Math.abs((x + w / 2) - (a.x + (a.el.offsetWidth || 0) / 2)))) : W;
    let to = null, best = -1;
    for (let k = 0; k < 8; k++) {
      const c = min + Math.random() * (max - min);
      if (Math.abs(c - this.x) < W * .2 && k < 7) continue;
      const g = gap(c);
      if (g > best) { best = g; to = c; }
    }
    if (to == null) to = this.x < (min + max) / 2 ? Math.min(max, this.x + W * .3) : Math.max(min, this.x - W * .3);
    const dist = Math.abs(to - this.x);
    const speed = (SPEED[this.kind] || .08) * W * (trot ? 1.8 : 1);
    const ms = Math.max(600, dist / speed * 1000);
    // the art faces right; scaleX(-1) faces left
    this.turn(to > this.x ? 1 : -1);
    await wait(380);
    if (!this.alive) return;
    this.img.className = trot ? 'a-trot' : 'a-walk';
    this.el.style.transition = `transform ${ms}ms linear`;
    this.x = to;
    this.el.style.setProperty('--x', `${to}px`);
    await wait(ms);
    this.img.className = '';
  }
  async life() {
    await wait(900 + Math.random() * 1600);
    while (this.alive && this.el.isConnected) {
      if (document.hidden || calm()) { await wait(1500); continue; }
      const roll = Math.random();
      if (roll < .45) await this.walk(false);
      else {
        const act = pick(ACTIONS[this.kind] || ACTIONS.grazer);
        if (act === 'trot') await this.walk(true);
        else if (act === 'look') { this.turn(-this.facing); await wait(1300); this.turn(-this.facing); await wait(500); }
        else if (act === 'rest') await wait(2200 + Math.random() * 2000);
        else await this.play(act, LENGTH[act] || 1500);
      }
      await wait(700 + Math.random() * 2600);
    }
    this.alive = false;
  }
}

function wake(stage) {
  if (stage.dataset.life) return;
  stage.dataset.life = '1';
  const actors = [...stage.querySelectorAll('.sv-c')].map(el => new Actor(el, stage));
  stage._actors = actors;
  const ready = (actor) => {
    actor.place();
    if (!calm()) actor.life();
  };
  for (const actor of actors) {
    live.add(actor);
    if (actor.img.complete && actor.img.naturalWidth) ready(actor);
    else actor.img.addEventListener('load', () => ready(actor), { once: true });
  }
}

// Keep characters inside the stage when the screen size changes.
addEventListener('resize', () => {
  for (const actor of live) {
    if (!actor.el.isConnected) { actor.alive = false; live.delete(actor); continue; }
    const [min, max] = actor.bounds();
    actor.x = Math.min(max, Math.max(min, actor.x ?? min));
    actor.el.style.transition = 'none';
    actor.el.style.setProperty('--x', `${actor.x}px`);
  }
});

/** Bring every header stage on the page to life. Safe to call often. */
export function animateHeaders(root = document) {
  root.querySelectorAll('.sv-cast').forEach(wake);
  for (const actor of live) if (!actor.el.isConnected) { actor.alive = false; live.delete(actor); }
}

// Headers in the menu and field watch are drawn by other modules; pick them up as they appear.
setInterval(() => { if (!document.hidden) animateHeaders(); }, 800);
