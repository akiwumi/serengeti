// A region as a large 3D landscape you can walk around and look at from any angle.
// Everything you grow or earn here moves forward with focus time:
//   grass plots grow by focused minutes, fed families write field notes during your
//   next focused minutes, survey points fill with focus sessions while they are your patrol.
import * as THREE from 'three';
import { C, mat, sausageTree, hut, trough, plot, standee, blobShadow, rng, Flora, kopjeStones } from './props.js?v=6';
import { S, add, spend, set } from './state.js?v=3';
import { liveFocus, openPanel, F, ASSIGN, animalCall } from './focus.js?v=11';
import { SURVEY_NEED } from './achievements.js?v=3';
import { surveyProgressText } from './survey-text.mjs';
import { CameraRig } from './rig.js?v=9';
import { Sky } from './sky.js?v=5';
import { rangerStandee, vehicle } from './social.js?v=3';
import { equipped } from './shop.js?v=4';

// Standee heights in a region. The ranger (RANGER_H) is the reference: no animal stands taller.
const RANGER_H = 5.4;
const HEIGHT = { elephant: 5, rhino: 3.9, hippopotamus: 3.6, 'masai-giraffe': 5.3, lion: 3.4, cheetah: 3.2, 'spotted-hyena': 3, 'plains-zebra': 3.8,
  'blue-wildebeest': 3.8, springbok: 2.9, warthog: 2.6, ostrich: 4.6, 'vervet-monkey': 2.2 };
export const NAMES = { elephant: 'Elephant', rhino: 'Black rhino', hippopotamus: 'Hippo', 'masai-giraffe': 'Masai giraffe', lion: 'Lion', cheetah: 'Cheetah',
  'spotted-hyena': 'Spotted hyena', 'plains-zebra': 'Plains zebra', 'blue-wildebeest': 'Wildebeest', springbok: 'Gazelle', warthog: 'Warthog', ostrich: 'Ostrich', 'vervet-monkey': 'Vervet monkey' };
const ICON = {
  hay: '<svg viewBox="0 0 24 24"><path d="M4 18 L8 6 M8 18 L10 5 M12 18 L12 4 M16 18 L14 5 M20 18 L16 6" stroke="#C49A4E" stroke-width="2.6" stroke-linecap="round"/><rect x="3" y="12" width="18" height="4" rx="2" fill="#B8734E"/></svg>',
  note: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="3" fill="#7C8558"/><path d="M8 8h8M8 12h8M8 16h5" stroke="#FFF8EC" stroke-width="1.8" stroke-linecap="round"/></svg>',
  drop: '<svg viewBox="0 0 24 24"><path d="M12 3 C8 9 6 12 6 15 a6 6 0 0 0 12 0 c0-3-2-6-6-12z" fill="#8FA9B4"/></svg>',
  seed: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#E8B04A"/><text x="12" y="16.5" font-size="11" font-weight="800" fill="#7A4A1A" text-anchor="middle">5</text></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#B8734E" stroke-width="2.4"/><path d="M12 7v5l3 2" stroke="#B8734E" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>',
  flag: '<svg viewBox="0 0 24 24"><path d="M6 3v18" stroke="#5A4030" stroke-width="2.4" stroke-linecap="round"/><path d="M7 4h11l-3 4 3 4H7z" fill="#B8734E"/></svg>',
};
const BIOME = {
  seronera: { ground: [0xDDB46C, 0xCFA25A], amp: 1, water: 'river', trees: 160, round: .3, sausage: 7, kopjes: 3, tufts: 5200 },
  retima: { ground: [0xDDB46C, 0xCFA25A], amp: 1, water: 'pool', trees: 95, round: .3, tufts: 3600 },
  kopjes: { ground: [0xD8B172, 0xC79F60], amp: 1.3, water: 'pool', trees: 70, kopjes: 16, tufts: 5200 },
  plains: { ground: [0xE6D099, 0xD8BE80], amp: .45, water: 'lake', trees: 18, kopjes: 1, tufts: 7000, herd: 60 },
  woodland: { ground: [0xB8B47E, 0xA3A26A], amp: 1, water: 'river', trees: 420, round: .45, sausage: 4, tufts: 3000, sage: true },
  hills: { ground: [0xAFB47C, 0x98A068], amp: 3.2, water: 'none', trees: 160, kopjes: 6, tufts: 4200, sage: true },
  riverine: { ground: [0xA5AF76, 0x8F9A64], amp: 1.6, water: 'mara', trees: 220, round: .5, tufts: 4200, sage: true, herd: 40 },
};
// What grows in each landscape (instance counts at full detail). Each region reads differently:
//   Seronera   river valley: umbrella acacias, fever trees and reeds along the river, tall red-oat grass
//   Retima     the hippo pool ringed by reeds, fever trees and riverine shade
//   Moru       granite kopjes with candelabra euphorbias and bushes tucked into the rocks
//   South      short-grass plains to the horizon, flowers, termite mounds, soda-white shores of Lake Ndutu
//   West       Grumeti riverine woodland: dense gallery forest along the river, thick acacia woodland
//   Lobo       green hills, kopjes, euphorbias and bush
//   North      the Mara: gallery forest on steep banks, reeds, long grass
// Tree totals and grass density match the original regions; only the mix of tree kinds differs.
const NONE = { bush: 0, mound: 0, grass: 0, flowers: 0, reeds: 0, boulders: 0 };
const FLORA = {
  seronera: { ...NONE, umbrella: 92, tiered: 22, thorn: 6, fever: 20, riverine: 20, tufts: 5200, lush: .5 },
  retima: { ...NONE, umbrella: 50, tiered: 13, fever: 16, riverine: 16, tufts: 3600, lush: .5 },
  kopjes: { ...NONE, umbrella: 40, tiered: 12, thorn: 6, euphorbia: 12, tufts: 5200, lush: .3 },
  plains: { ...NONE, umbrella: 10, tiered: 4, fever: 4, tufts: 7000, short: true, lush: .35, soda: true },
  woodland: { ...NONE, umbrella: 180, tiered: 50, thorn: 10, fever: 40, riverine: 140, tufts: 3000, lush: .6 },
  hills: { ...NONE, umbrella: 100, tiered: 30, thorn: 10, euphorbia: 20, tufts: 4200, lush: 0 },
  riverine: { ...NONE, umbrella: 80, tiered: 20, fever: 30, riverine: 90, tufts: 4200, lush: .6 },
};
const TREE_TINT = [0xFFFFFF, 0xF2F5E6, 0xE4EAD2, 0xFFF4DC, 0xEDEFDD, 0xF7F0D8];
const BLOOMS = [0xF2D04A, 0xB07CC6, 0xFFFFFF, 0xE0703A, 0xE9A3C0, 0xF5E27A];
const SIZE = 640, PLAY = 150;
const demo = new URLSearchParams(location.search).has('demo');
const escapeHTML = value => String(value).replace(/[&<>]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[character]);
const lowPower = matchMedia('(pointer: coarse)').matches;
const SEG = lowPower ? 100 : 180;

// Survey names read as surveys on screen: "Count the zebra herd" -> "Zebra herd survey",
// "Rock pool check" -> "Rock pool survey". Display only: saved progress (S.surveys), the
// patrol and ASSIGN keep the original names.
export function surveyLabel(name) {
  const n = String(name ?? '').trim();
  if (!n) return '';
  let core = n.replace(/^(count|check|watch|log|inspect|record|survey)\s+(the\s+)?/i, '')
    .replace(/\s+(count|check|census|watch|log|walk|patrol|lookout|survey)$/i, '').trim() || n;
  core = core.charAt(0).toUpperCase() + core.slice(1);
  return core + ' survey';
}

export function buildRegion(region, ui, camera, dom) {
  const key = region.key, rand = rng(key.length * 97 + 11);
  const retima = region.biome === 'retima';
  const terrain = BIOME[region.biome];
  const b = lowPower ? { ...terrain, trees: Math.ceil(terrain.trees * .64), tufts: Math.ceil(terrain.tufts * .58) } : terrain;
  // phones get fewer grass clumps and a few fewer trees
  const fr = FLORA[region.biome], flora = { ...fr, ...(lowPower ? Object.fromEntries(Object.entries(fr).map(([k2, v2]) => [k2, typeof v2 === 'number' && v2 > 1 ? Math.ceil(v2 * (['tufts', 'grass', 'flowers', 'reeds'].includes(k2) ? .55 : .75)) : v2])) : {}) };
  const frand = rng(key.length * 131 + 7);
  const scene = new THREE.Scene();
  const R = { scene, region, pick: [], families: [], plots: [], beacons: [], snares: [] };

  // ---------------------------------------------------------------- terrain
  const riverZ = (x) => -42 + Math.sin(x * .021) * 16 + Math.sin(x * .05) * 4;
  const waterY = b.water === 'mara' ? -3.2 : -1.1;
  const lake = { x: -70, z: -75, rx: 62, rz: 28 };
  const pool = retima ? { x: -14, z: -18, r: 16 } : { x: -34, z: -30, r: 11 };
  const smooth = (a, b2, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b2 - a))); return t * t * (3 - 2 * t); };
  function rawH(x, z) {
    // rolling ground kept above the water line; only the carved rivers, lakes and pools go below it
    let h = (Math.sin(x * .031) * Math.cos(z * .027) * 1.6 + Math.sin(x * .071 + 1.3) * Math.sin(z * .058) * 1.1 + Math.sin((x + z) * .13) * .35 + 3.05) * .5 * b.amp;
    const r = Math.hypot(x, z);
    if (b.water === 'none') h += smooth(70, 300, r) * (8 + Math.sin(Math.atan2(z, x) * 5) * 5);
    else h += smooth(170, 320, r) * (3 + Math.sin(Math.atan2(z, x) * 4) * 2);
    h *= smooth(10, 34, r) * .9 + .1;                                  // flat ground at camp
    if (b.water === 'river' || b.water === 'mara') {
      const rz = riverZ(x), d = Math.abs(z - rz), w = b.water === 'mara' ? 9 : 7;
      if (b.water === 'mara') {
        if (z < rz) h += 3.2 * smooth(w, w + 10, d);                      // the high far bank
        if (d < w + 5) h = Math.min(h, waterY - 1 + Math.pow(d / (w + 5), 4) * 7);
      } else if (d < w * 2) h = Math.min(h, THREE.MathUtils.lerp(waterY - 1.2, h, smooth(w * .55, w * 2, d)));
    }
    if (b.water === 'lake') { const q = Math.hypot((x - lake.x) / lake.rx, (z - lake.z) / lake.rz); if (q < 1.4) h = Math.min(h, THREE.MathUtils.lerp(waterY - 1.4, h, smooth(.7, 1.4, q))); }
    if (b.water === 'pool') { const q = Math.hypot(x - pool.x, z - pool.z) / pool.r; if (q < 1.6) h = Math.min(h, THREE.MathUtils.lerp(waterY - 1, h, smooth(.7, 1.6, q))); }
    return h;
  }
  // how far a point is from open water (negative in it), for what grows by water
  function waterDist(x, z) {
    if (b.water === 'river' || b.water === 'mara') return Math.abs(z - riverZ(x)) - (b.water === 'mara' ? 9 : 7);
    if (b.water === 'lake') return (Math.hypot((x - lake.x) / lake.rx, (z - lake.z) / lake.rz) - 1) * lake.rz;
    if (b.water === 'pool') return Math.hypot(x - pool.x, z - pool.z) - pool.r;
    return 1e4;
  }
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = [];
  const g0 = new THREE.Color(b.ground[0]), g1 = new THREE.Color(b.ground[1]), sand = new THREE.Color(0xE2C38E), mud = new THREE.Color(0x9C7A58), camp = new THREE.Color(0xC99A68), cc = new THREE.Color();
  const lush = new THREE.Color(0x9EA86A), dryGold = new THREE.Color(0xE9C67E), soda = new THREE.Color(0xEAE4D2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = rawH(x, z); pos.setY(i, h);
    const nn = (Math.sin(x * .09) * Math.sin(z * .11) + Math.sin(x * .023 + z * .031)) * .5 + .5;
    cc.copy(g0).lerp(g1, nn * .8);
    // drifts of dry gold, greener ground near water, soda-white lake shore on the plains
    const dn = Math.sin(x * .017 + 1.3) * Math.sin(z * .021 - .7) + Math.sin((x - z) * .011) * .6;
    if (dn > .3) cc.lerp(dryGold, Math.min(1, (dn - .3) * 1.4) * .4);
    const wdv = waterDist(x, z);
    if (fr.lush) cc.lerp(lush, smooth(45, 6, wdv) * fr.lush);
    if (fr.soda) cc.lerp(soda, smooth(16, 1, wdv) * .65);
    if (h < waterY + 1.4 && b.water !== 'none') cc.lerp(h < waterY + .2 ? mud : sand, smooth(waterY + 1.4, waterY + .2, h));
    const rr = Math.hypot(x, z); if (rr < 26) cc.lerp(camp, .25 * (1 - rr / 26));
    col.push(cc.r, cc.g, cc.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const ground = new THREE.Mesh(geo, groundMat); ground.receiveShadow = true; scene.add(ground);
  // distant ground: a ring from just inside the terrain's edge out to the horizon, below the edge height
  let edgeMin = Infinity; for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; edgeMin = Math.min(edgeMin, rawH(Math.cos(a) * 300, Math.sin(a) * 300)); }
  const far = new THREE.Mesh(new THREE.RingGeometry(290, 2400, 96, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: g1, roughness: 1 }));
  far.position.y = edgeMin - .6; scene.add(far);
  R.heightAt = rawH;
  if (b.water !== 'none') {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: C.water, roughness: .35, metalness: .05, transparent: true, opacity: .92 }));
    w.position.y = waterY; scene.add(w); R.water = w;
  }

  // ---------------------------------------------------------------- sky and weather
  const sky = new Sky(scene, { radius: 1500, cloudHeight: 210, cloudSpread: 620, cloudScale: 12, rainArea: 120, rainHeight: 50, dropLen: 1.2, fogNear: 120, fogFar: 900, shadowSpan: 70 });
  sky.addWet(groundMat, far.material);
  R.sky = sky;

  // ---------------------------------------------------------------- distant backdrop
  // instanced: 46 far hills and 10 far kopjes in three draw calls
  const back = new THREE.Group(), backFlora = new Flora();
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + rand() * .1, d = 380 + rand() * 420, w2 = 60 + rand() * 110;
    backFlora.add('hill', Math.cos(a) * d, far.position.y - 2, Math.sin(a) * d, { sx: w2, sy: (b.amp > 2 ? 40 : 18) + rand() * 30, sz: w2 * .8, tint: [0x9AA27A, 0x8E9870, 0xA9A784, 0xB2A57E][i % 4] });
  }
  for (let i = 0; i < 10; i++) { const a = rand() * Math.PI * 2, d = 230 + rand() * 120, s3 = 4 + rand() * 4, x = Math.cos(a) * d, z = Math.sin(a) * d; kopjeStones(backFlora, x, rawH(x, z) - 1, z, s3 * 1.2, frand, { ring: 5, stack: 2 }); }
  backFlora.build(back, { shadows: false });
  scene.add(back);

  // ---------------------------------------------------------------- vegetation (instanced)
  const keep = [[0, 0, 26]];
  const free = (x, z, r) => !keep.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr + r);
  const dry = (x, z) => rawH(x, z) > waterY + .9;

  // ---------------------------------------------------------------- the Seronera footbridge
  // A timber footbridge over the river near camp, so the far bank can be reached.
  // The ranger walks on its deck, and walks that cross the river are routed over it.
  let bridge = null;
  if (key === 'seronera' && b.water === 'river') {
    const BX = 10, rz = riverZ(BX), z0 = rz - 17, z1 = rz + 17, half = 2.1;
    const hA = rawH(BX, z1), hB = rawH(BX, z0);
    const deckY = (t) => Math.max(waterY + 1.4, hA + (hB - hA) * t + Math.sin(t * Math.PI) * 1.6);   // t: 0 at the near (south) bank
    bridge = { x: BX, z0, z1, half, deckY, group: new THREE.Group(), ends: [new THREE.Vector3(BX, 0, z1 + 2), new THREE.Vector3(BX, 0, z0 - 2)] };
    const g = bridge.group, wood = mat(C.bark), woodL = mat(0x9A7556), rope = mat(0xC9B48A), stone = mat(C.granite);
    const add = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    const N = 26, len = z1 - z0;
    for (let i = 0; i < N; i++) {                                    // planks, following the arch
      const t = (i + .5) / N, z = z1 - t * len, y = deckY(t), slope = (deckY(Math.min(1, t + .02)) - deckY(Math.max(0, t - .02))) / (.04 * len);
      add(new THREE.BoxGeometry(half * 2 + .3, .28, len / N * .86), i % 3 ? woodL : wood, BX, y - .14, z, -Math.atan(slope));
    }
    for (const side of [-1, 1]) {                                    // posts and rails
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8, z = z1 - t * len, y = deckY(t);
        add(new THREE.CylinderGeometry(.16, .2, 1.9, 6), wood, BX + side * half, y + .7, z);
        pts.push(new THREE.Vector3(BX + side * half, y + 1.5, z));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, .1, 6), rope); rail.castShadow = true; g.add(rail);
      const low = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => p.clone().setY(p.y - .7))), 40, .07, 6), rope); g.add(low);
    }
    for (const t of [.3, .7]) {                                     // timber trestles down into the water
      const z = z1 - t * len, top = deckY(t) - .3, bot = waterY - 2, h = top - bot;
      for (const side of [-1, 1]) add(new THREE.CylinderGeometry(.28, .34, h, 7), wood, BX + side * (half - .3), bot + h / 2, z);
      add(new THREE.BoxGeometry(half * 2, .3, .4), wood, BX, top - .2, z);
    }
    for (const [z, h] of [[z1, hA], [z0, hB]]) add(new THREE.BoxGeometry(half * 2 + 1.6, 1.4, 2.4), stone, BX, h - .3, z);   // stone abutments
    g.traverse(o => { o.userData.kind = 'bridge'; });
    scene.add(g);
    keep.push([BX, rz, 20]);
    bridge.on = (x, z) => Math.abs(x - BX) < half + .2 && z <= z1 + .6 && z >= z0 - .6;
    bridge.y = (z) => deckY(THREE.MathUtils.clamp((z1 - z) / len, 0, 1));
  }
  // ground height for walking: the bridge deck where there is one
  const walkH = (x, z) => bridge && bridge.on(x, z) ? Math.max(rawH(x, z), bridge.y(z)) : rawH(x, z);
  const sideOf = (x, z) => Math.sign(z - riverZ(x));
  // ---- vegetation: one Flora, one InstancedMesh per kind (see props.js), seeded so it never moves
  const fl = new Flora(), wd = waterDist;
  const tint = (list) => list[Math.floor(frand() * list.length)];
  const spread = SIZE * .82;
  // near: share of the samples kept to the walkable middle, where the camera spends its time
  const scatter = (n, test, place, tries = 40, near = .3) => {
    for (let i = 0, k = 0; i < (n || 0) && k < (n || 0) * tries; k++) {
      const w = frand() < near ? PLAY * 2.6 : spread, x = (frand() - .5) * w, z = (frand() - .5) * w;
      if (test(x, z)) { place(x, rawH(x, z), z); i++; }
    }
  };
  const treeAt = (kind, sMin, sVar) => (x, y, z) => {
    const s2 = sMin + frand() * sVar;
    fl.add(kind, x, y - .1, z, { s: s2, sx: s2 * (.8 + frand() * .45), sz: s2 * (.8 + frand() * .45), sy: s2 * (.85 + frand() * .35), rot: frand() * 6, tilt: (frand() - .5) * .08, tint: tint(TREE_TINT) });
  };
  const open = (r2) => (x, z) => free(x, z, r2) && dry(x, z);
  // drifts: tall grass and woodland gather in bands rather than spreading evenly
  const drift = (x, z) => Math.sin(x * .023 + .4) * Math.sin(z * .019 + 1.1) + Math.sin((x + z) * .009) * .5;
  scatter(flora.umbrella, (x, z) => open(4)(x, z) && (!b.sage || b.water === 'none' || wd(x, z) > 14 || frand() < .4), treeAt('umbrella', 1.4, 1.1));
  scatter(flora.tiered, (x, z) => open(4)(x, z) && wd(x, z) > 10, treeAt('tiered', 1.5, .9));
  scatter(flora.thorn, (x, z) => open(2)(x, z) && wd(x, z) > 8, treeAt('thorn', 1.1, .8));
  scatter(flora.bush, (x, z) => open(2)(x, z), (x, y, z) => { const s2 = 1 + frand() * 1.1; fl.add('bush', x, y - .1, z, { s: s2, sy: s2 * (.7 + frand() * .5), rot: frand() * 6, tint: tint([C.sage, C.sageD, 0xA6AE7A, 0x8E9A62, 0x9A9A5E]) }); });
  scatter(flora.fever, (x, z) => open(3)(x, z) && wd(x, z) > 1.5 && wd(x, z) < 22, treeAt('fever', 1.2, .6), 80);
  scatter(flora.riverine, (x, z) => open(4)(x, z) && wd(x, z) > 1.5 && wd(x, z) < 20, treeAt('riverine', 1.3, .7), 80);
  scatter(flora.mound, open(3), (x, y, z) => { const s2 = .8 + frand() * .8; fl.add('mound', x, y - .15, z, { s: s2, sy: s2 * (.8 + frand() * .6), rot: frand() * 6, tint: tint([0xFFFFFF, 0xF0DCC8, 0xE8D0B8]) }); });
  // reeds stand in the shallows and along the water line
  scatter(flora.reeds, (x, z) => { const hh = rawH(x, z); return b.water !== 'none' && hh > waterY - .5 && hh < waterY + 1.1 && free(x, z, .5); },
    (x, y, z) => fl.add('reeds', x, y, z, { s: 1.1 + frand() * .8, rot: frand() * 6, tint: tint([0xFFFFFF, 0xE8F0D8, 0xF4EED8]) }), 120);
  // tall grass in drifts, greener by the water
  scatter(flora.grass, (x, z) => dry(x, z) && free(x, z, .3) && drift(x, z) + frand() * .9 > .35, (x, y, z) => {
    const s2 = (fr.short ? 1 : 1.4) + frand() * 1.1, wet = wd(x, z) < 25;
    fl.add('grass', x, y - .05, z, { s: s2, sy: s2 * (.8 + frand() * .5), rot: frand() * 6, tint: tint(wet ? [0xC8C98A, 0xB9C07E, 0xD8CF92] : b.sage ? [0xD9D08E, 0xC9C483, 0xE6D49A] : [0xF1D79A, 0xE6C27A, 0xD9B46A, 0xF6E2B0]) });
  });
  scatter(flora.tufts, (x, z) => dry(x, z) && free(x, z, .2), (x, y, z) => {
    const s2 = (fr.short ? .8 : 1.15) * (.8 + frand() * .7);
    fl.add('tuft', x, y - .05, z, { s: s2, sy: s2 * (.8 + frand() * .5), rot: frand() * 6, tint: tint(b.sage ? [C.sageD, C.sageL, 0xA6AE7A] : fr.short ? [C.ochreL, 0xD8C98A, 0xC9C083, C.ochreD] : [C.ochreD, C.ochreL, 0xCDA65E]) });
  }, 3);
  // flowers in small colour patches
  for (let i = 0, k = 0; i < (flora.flowers || 0) && k < 4000; k++) {
    const fw = frand() < .6 ? PLAY * 2.6 : spread, cx = (frand() - .5) * fw, cz = (frand() - .5) * fw, col2 = tint(BLOOMS);
    if (!dry(cx, cz) || !free(cx, cz, 1)) continue;
    for (let j = 0; j < 5 && i < flora.flowers; j++, i++) { const x = cx + (frand() - .5) * 7, z = cz + (frand() - .5) * 7; if (dry(x, z)) fl.add('flowers', x, rawH(x, z), z, { s: 1.4 + frand() * 1, rot: frand() * 6, tint: col2 }); }
  }
  for (let i = 0; i < (b.sausage || 0); i++) {
    const x = -120 + i * 40 + rand() * 12, z = riverZ(x) + (i % 2 ? 1 : -1) * (13 + rand() * 6);
    if (!free(x, z, 6)) continue; const t2 = sausageTree(2.1, i + 3); t2.position.set(x, rawH(x, z), z); scene.add(t2); keep.push([x, z, 6]);
  }
  // kopjes: granite outcrops, with euphorbias and bushes growing out of the rocks
  const outcrops = [];
  for (let i = 0, k2 = 0; i < (b.kopjes || 0) && k2 < 200; k2++) {
    const x = (rand() - .5) * 260, z = (rand() - .5) * 260;
    if (!free(x, z, 14) || !dry(x, z)) continue;
    const s2 = key === 'moru' ? 4 + rand() * 3.5 : 2.6 + rand() * 2;
    kopjeStones(fl, x, rawH(x, z) - .3, z, s2 * 1.15, frand, { ring: 5 + Math.floor(frand() * 3), stack: 2 + Math.floor(frand() * 2), heightAt: rawH });
    outcrops.push([x, z, s2]); keep.push([x, z, s2 * 2.6]); i++;
  }
  if (key === 'lobo') {
    kopjeStones(fl, 70, rawH(70, -60) - 1, -60, 10, frand, { ring: 8, stack: 3, heightAt: rawH });
    kopjeStones(fl, 62, rawH(62, -52) + 4, -52, 6, frand, { ring: 4, stack: 2 });
    outcrops.push([70, -60, 9]); keep.push([70, -60, 24]);
  }
  for (const [x, z, s2] of outcrops) for (let j = 0; j < 4; j++) {
    const a = frand() * Math.PI * 2, d = s2 * (1.6 + frand() * .8), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    if (!dry(px, pz)) continue;
    if (j < 2 && (flora.euphorbia || 0) > 0) { treeAt('euphorbia', 1.3, .8)(px, rawH(px, pz), pz); flora.euphorbia--; }
    else fl.add('bush', px, rawH(px, pz) - .1, pz, { s: 1.1 + frand() * .8, rot: frand() * 6, tint: tint([C.sageD, 0x8E9A62, 0x7C8558]) });
  }
  scatter(flora.euphorbia, open(3), treeAt('euphorbia', 1.2, .9));
  scatter(flora.boulders, open(2), (x, y, z) => { const r2 = .6 + frand() * 1.6; fl.add('boulder', x, y + r2 * .1, z, { sx: r2, sy: r2 * (.5 + frand() * .3), sz: r2 * .9, rot: frand() * 6, tint: tint([C.granite, C.graniteL, 0xC2B4A2]) }); });
  fl.build(scene);
  if (b.herd) for (let i = 0; i < b.herd; i++) {
    const a = rand() * Math.PI * 2, d = 120 + rand() * 60, x = Math.cos(a) * d, z = Math.sin(a) * d - (key === 'north' ? 50 : 0);
    if (!dry(x, z)) continue; const s2 = standee(i % 5 ? 'blue-wildebeest' : 'plains-zebra', 3.4); s2.position.set(x, rawH(x, z), z); if (i % 2) s2.scale.x *= -1; scene.add(s2);
  }

  // ---------------------------------------------------------------- camp: outpost, plots, trough
  const station = S.earnedRewards?.['station:' + key]?.plot;
  const h = hut(station ? 1.8 : .75); h.position.set(14, 0, -10);
  if (station || demo) { scene.add(h); R.flag = h.getObjectByName('flag'); }
  else {
    const camp = new THREE.Mesh(new THREE.CylinderGeometry(0, 3.5, 2.4, 4), mat(C.ochreD));
    camp.position.set(14, 1.2, -10); camp.rotation.y = Math.PI / 4; scene.add(camp);
  }
  const lantern = sky.addLantern(new THREE.Vector3(14, 4, -6), 3.2, 40);
  // store cosmetics: flag colour, lantern brightness, star theme
  R.cosmetics = (c) => {
    if (R.flag) { if (!R.flag.userData.base) { R.flag.userData.base = R.flag.material.color.getHex(); R.flag.material = R.flag.material.clone(); } R.flag.material.color.setHex(c.flag ?? R.flag.userData.base); }
    lantern.userData.max = 3.2 * (c.lantern || 1); sky.starTheme(c.stars);
  };
  R.cosmetics({ flag: equipped('flag'), lantern: equipped('lantern') || 1, stars: equipped('theme') === 'stars' });
  const plotPos = demo ? [[-14, 6], [-8, 12], [-1, 14], [-15, 14]] : [];
  S.plots = S.plots || {}; S.plots[key] = S.plots[key] || plotPos.map(() => ({ state: 'empty', start: 0, need: 25 }));
  plotPos.forEach(([x, z], i) => {
    const p = plot(1.3); p.position.set(x, 0, z); scene.add(p);
    const P = { group: p, grass: p.getObjectByName('grass'), data: S.plots[key][i], x, z, i, kind: 'plot' };
    p.traverse(o => { o.userData.kind = 'plot'; o.userData.ref = P; });
    R.pick.push(p); R.plots.push(P);
  });
  const tr = trough(1.6); tr.position.set(12, 0, 10); if (demo) scene.add(tr);
  S.troughs = S.troughs || {}; S.troughs[key] = S.troughs[key] ?? .7;
  R.trough = { group: tr, water: tr.getObjectByName('water'), x: 12, z: 10, kind: 'trough' };
  tr.traverse(o => { o.userData.kind = 'trough'; o.userData.ref = R.trough; });
  if (demo) R.pick.push(tr);

  // ---------------------------------------------------------------- families, each at its own spot
  S.fams = S.fams || {}; S.fams[key] = S.fams[key] || {};
  const spot = (minD, maxD) => {
    for (let k = 0; k < 300; k++) { const a = rand() * Math.PI * 2, d = minD + rand() * (maxD - minD), x = Math.cos(a) * d, z = Math.sin(a) * d; if (dry(x, z) && free(x, z, 10) && Math.abs(x) < PLAY && Math.abs(z) < PLAY) { keep.push([x, z, 10]); return [x, z]; } }
    return [30, 30];
  };
  const reserve = ui.reserveState();
  const named = !retima && reserve.family?.region === key ? reserve.family : null;
  const namedSpecies = { zebra: 'plains-zebra', giraffe: 'masai-giraffe', elephant: 'elephant' }[named?.species];
  const families = namedSpecies && !region.families.includes(namedSpecies) ? [...region.families, namedSpecies] : region.families;
  families.forEach((sp, i) => {
    const [cx, cz] = retima ? [pool.x, pool.z + pool.r + 10] : i === 0 ? spot(30, 55) : spot(45, 135);
    const st = S.fams[key][sp] = S.fams[key][sp] || { hunger: 60 + rand() * 30, produce: null, ready: false, check: 0 };
    const members = [1, .62, .9].slice(0, sp === 'rhino' || sp === 'cheetah' ? 2 : 3).map((k, j) => {
      const lifeArt = ({ Calf: '01-baby', Juvenile: '04-teenager', Adult: '05-mom' })[reserve.stage];
      const isNamed = j === 1 && sp === namedSpecies;
      const hh = (HEIGHT[sp] || 3.5) * (isNamed && reserve.stage === 'Adult' ? .92 : k);
      const s2 = standee(isNamed ? `families/${sp}/${lifeArt}` : sp, hh);
      const x = cx + (j - 1) * 5, z = cz + (j % 2) * 3;
      const sh = blobShadow(hh * .3, .3); scene.add(s2, sh);
      s2.userData = { kind: 'family' };
      return { sprite: s2, shadow: sh, h: hh, x, z, tx: x, tz: z, wait: rand() * 4, face: 1, flip: 1, flipT: 0 };
    });
    const Fm = { sp, st, members, cx, cz, kind: 'family', named: sp === namedSpecies ? named : null };
    members.forEach(m => { m.sprite.userData.ref = Fm; R.pick.push(m.sprite); });
    R.families.push(Fm);
  });

  // ---------------------------------------------------------------- survey points (ranger assignments)
  S.surveys = S.surveys || {}; S.surveys[key] = S.surveys[key] || {};
  const surveys = (ASSIGN[key] || []).slice(0, 3);
  const visibleSurveys = region.survey ? surveys.filter(name => name === region.survey) : surveys;
  visibleSurveys.forEach((name, i) => {
    const [x, z] = retima ? [pool.x + pool.r + 10, pool.z + 12] : spot(70, 140);
    const g = new THREE.Group(), y = rawH(x, z);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.18, .22, 6, 8), mat(C.barkD)); post.position.y = 3; post.castShadow = true;
    const flag = new THREE.Mesh(new THREE.ConeGeometry(.9, 2.4, 3), mat(C.terra)); flag.rotation.z = -Math.PI / 2; flag.position.set(1.2, 5.3, 0); flag.castShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, .16, 8, 40), new THREE.MeshBasicMaterial({ color: 0xE8B04A, transparent: true, opacity: .8 })); ring.rotation.x = Math.PI / 2; ring.position.y = .2;
    g.add(post, flag, ring); g.position.set(x, y, z); scene.add(g);
    const Bc = { name, i, x, z, g, ring, flag, kind: 'beacon', need: SURVEY_NEED };
    g.traverse(o => { o.userData.kind = 'beacon'; o.userData.ref = Bc; });
    R.pick.push(g); R.beacons.push(Bc);
  });

  // ---------------------------------------------------------------- your ranger
  const me = { sprite: rangerStandee(S.avatar || 'female', RANGER_H), shadow: blobShadow(1.3, .32), pos: new THREE.Vector3(-4, 0, 4), target: null, then: null };
  scene.add(me.sprite, me.shadow); R.me = me;
  const rover = S.earnedRewards?.rover?.equipped ? vehicle(.75) : null;
  if (rover) scene.add(rover);

  let boat = null;
  let voyage = null;
  const dock = { x: -72, z: riverZ(-72) + 22 };
  if (key === 'west' && S.earnedRewards?.boat?.equipped && dry(dock.x, dock.z)) {
    const marker = new THREE.Mesh(new THREE.CylinderGeometry(.3, .35, 3, 8), mat(C.barkD));
    marker.position.set(dock.x, rawH(dock.x, dock.z) + 1.5, dock.z);
    scene.add(marker);
    const route = Array.from({ length: 41 }, (_, index) => {
      const x = dock.x + index * 2;
      return new THREE.Vector3(x, waterY + .15, riverZ(x));
    });
    if (route.every(point => rawH(point.x, point.z) < waterY - .1)) {
      R.launchBoat = () => {
        walk(new THREE.Vector3(dock.x, 0, dock.z), () => {
          boat = new THREE.Mesh(new THREE.BoxGeometry(4, .55, 1.6), mat(C.barkD));
          boat.position.copy(route[0]);
          scene.add(boat);
          me.sprite.visible = false;
          me.shadow.visible = false;
          R.onBoat = true;
          voyage = { route, index: 0 };
          ui.onTravel();
        });
      };
      R.returnBoat = () => { if (voyage) voyage.returning = true; };
      // scenic only: it records no survey progress, so it's a ride, not a patrol
      R.boatLabel = 'Take a river ride';
    }
  }

  // ---------------------------------------------------------------- camera
  const rig = new CameraRig(camera, dom, { target: retima ? [pool.x, 0, pool.z + 13] : [0, 0, 0],
    dist: retima ? 73 : 88, pitch: retima ? .65 : .4, az: retima ? .08 : .25, minDist: 9, maxDist: 230, minPitch: .05,
    maxPitch: 1.565, bounds: [-PLAY, -PLAY, PLAY, PLAY], heightAt: rawH, fov: 40,
    onTap: (x, y, e, el) => el && el._tap ? el._tap() : tap(x, y) });
  if (!retima) rig.follow = () => me.pos;
  R.rig = rig;

  // ---------------------------------------------------------------- overlay bubbles
  const layer = document.createElement('div'); layer.id = 'bubbles'; document.getElementById('labels').appendChild(layer);
  // bubbles take the tap, but a drag that starts on one still moves the camera
  const bubble = (onTap) => { const el = document.createElement('div'); el.className = 'bubble'; el._tap = onTap; el.addEventListener('pointerdown', e => { e.stopPropagation(); rig.down(e, el); }); layer.appendChild(el); return el; };
  const html = (el, hh) => { if (el._h !== hh) { el.innerHTML = hh; el._h = hh; } };
  R.plots.forEach(P => { P.el = bubble(() => go(P, () => tapPlot(P))); });
  if (demo) R.trough.el = bubble(() => go(R.trough, tapTrough));
  R.families.forEach(Fm => { Fm.el = bubble(() => visitFamily(Fm)); });
  R.beacons.forEach(Bc => { Bc.el = bubble(() => go(Bc, () => tapBeacon(Bc))); });

  // ---------------------------------------------------------------- walking and tapping
  const ray = new THREE.Raycaster();
  function go(obj, then) {
    const tx = obj.cx ?? obj.x, tz = obj.cz ?? obj.z, d = Math.hypot(tx - me.pos.x, tz - me.pos.z);
    if (d < 9) return then();
    const k = (d - 6) / d; walk(new THREE.Vector3(me.pos.x + (tx - me.pos.x) * k, 0, me.pos.z + (tz - me.pos.z) * k), then);
  }
  function visitFamily(family) {
    if (retima) return tapFamily(family);
    go(family, () => tapFamily(family));
  }
  // walk to a point; if it's across the river, go over the bridge
  function walk(dest, then = null) {
    const route = [dest];
    if (bridge && !bridge.on(me.pos.x, me.pos.z) && !bridge.on(dest.x, dest.z) && sideOf(me.pos.x, me.pos.z) !== sideOf(dest.x, dest.z)) {
      const [a, c] = sideOf(me.pos.x, me.pos.z) > 0 ? bridge.ends : [bridge.ends[1], bridge.ends[0]];
      route.unshift(a.clone(), c.clone());
    }
    me.target = route.shift(); me.path = route; me.then = then; rig.follow = () => me.pos;
  }
  const scr = new THREE.Vector3();
  function nearFamily(px, py, w, h, reach = 48) {
    let best = null, bestD = reach;
    for (const Fm of R.families) for (const m of Fm.members) {
      scr.copy(m.sprite.position); scr.y += m.h * .4; scr.project(camera);
      if (scr.z > 1) continue;
      const d = Math.hypot((scr.x + 1) / 2 * w - px, (1 - scr.y) / 2 * h - py);
      if (d < bestD) { bestD = d; best = Fm; }
    }
    return best;
  }
  function tap(x, y) {
    if (R.onBoat) return;
    const r = dom.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
    const hit = ray.intersectObjects([...R.pick, ...R.snares.map(s => s.g)], true).find(hh => hh.object.userData.kind);
    closeMenu();
    if (hit) {
      const k = hit.object.userData.kind, ref = hit.object.userData.ref;
      if (k === 'plot') return go(ref, () => tapPlot(ref)); if (k === 'trough') return go(ref, tapTrough);
      if (k === 'family') return visitFamily(ref); if (k === 'beacon') return go(ref, () => tapBeacon(ref)); if (k === 'snare') return go(ref, () => removeSnare(ref));
    }
    // animals are small and keep moving: a tap close to one still counts as tapping it
    const near = nearFamily(x - r.left, y - r.top, r.width, r.height);
    if (near) return visitFamily(near);
    const onBridge = bridge && ray.intersectObject(bridge.group, true)[0];
    if (onBridge) return walk(onBridge.point.clone());
    const g = ray.intersectObject(ground)[0];
    if (!g) return;
    if (g.point.y < waterY + .2 && b.water !== 'none') return ui.toast(bridge ? 'Too deep to wade. Cross on the bridge.' : 'Too deep to wade. Walk round the water.');
    if (Math.abs(g.point.x) > PLAY || Math.abs(g.point.z) > PLAY) return ui.toast('That’s beyond your patrol area');
    walk(g.point.clone());
  }

  // ---------------------------------------------------------------- study-linked actions
  function tapPlot(P) {
    const d = P.data, live = liveFocus();
    if (d.state === 'empty') {
      if (!spend({ coins: 5 }, `Grass seed · ${region.name}`)) return ui.toast('Grass seed costs 5 coins');
      Object.assign(d, { state: 'growing', start: live, need: 25 }); set('plots', S.plots);
      ui.toast('Planted. It grows while you focus: 25 focus minutes to harvest');
    } else if (d.state === 'ripe') {
      Object.assign(d, { state: 'empty', start: 0 }); set('plots', S.plots); add({ hay: 3, xp: 5, harvests: 1 }); ui.float('+3 hay', P.group.position);
    } else { ui.toast(`${Math.max(1, Math.ceil(d.need - (live - d.start)))} more focus minutes to harvest`); if (F.T.state !== 'running') openPanel('timer'); }
  }
  function tapTrough() { S.troughs[key] = 1; set('troughs', S.troughs); add({ xp: 2 }); ui.float('Trough filled', R.trough.group.position); }
  // survey progress and its start / timer buttons, shared by the survey post, the Retima hippos and the survey list
  function surveyBlock(Bc) {
    const done = S.surveys[key][Bc.name] || 0, active = S.patrol && S.patrol.region === key && S.patrol.name === Bc.name;
    const running = active && F.T?.state === 'running';
    return `<div style="font-size:12px;color:#7A6A5E">Ranger assignment · fills with focus minutes</div>
      <div class="meter" style="width:100%"><i style="width:${Math.min(100, done / Bc.need * 100)}%"></i></div><div style="font-size:12px">${Math.floor(Math.min(done, Bc.need))} of ${Bc.need} focus minutes</div>
      ${done >= Bc.need ? '<div style="font-weight:700;color:#5E6E44">Complete</div>'
        : running ? '<div style="font-weight:700;color:#B8734E">Focusing on this survey now</div><button class="btn" data-a="focus">Open the timer</button>'
        : '<div style="font-size:12px;color:#7A6A5E">Focus sessions started from this survey count toward it.</div><button class="btn" data-a="start">Start focus for this survey</button>'}`;
  }
  // one tap: make it the patrol and start the timer (today.js provides F.game.startSurvey)
  function startSurvey(Bc) {
    if (typeof F.game?.startSurvey === 'function') return F.game.startSurvey(key, Bc.name);
    set('patrol', { region: key, name: Bc.name, regionName: region.name });
    ui.toast(`Patrol set: ${surveyLabel(Bc.name)}. Your focus sessions now count towards it.`);
  }
  function surveyAct(Bc, a) {
    if (a === 'start') { closeMenu(); closeSurveyList(); startSurvey(Bc); }
    if (a === 'focus') { closeMenu(); closeSurveyList(); openPanel('timer'); }
  }
  function tapBeacon(Bc) {
    openMenu(Bc, `<div style="font:600 15px Georgia,serif">${escapeHTML(surveyLabel(Bc.name))}</div>${surveyBlock(Bc)}`, (a) => surveyAct(Bc, a));
  }
  // the same survey actions as a plain list of buttons, for anyone who can't find or tap a 3D post
  let surveyList = null, surveyButton = null;
  function openSurveyList() {
    closeMenu(); closeSurveyList();
    const el = document.createElement('div');
    el.className = 'bubble menu'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `Surveys in ${region.name}`);
    // centred above the region buttons, and above the map's own controls (Reset, rank card) so nothing covers it
    el.style.cssText = 'position:fixed;left:50%;top:auto;bottom:calc(var(--appnav, 88px) + 64px);transform:translateX(-50%);width:min(440px, calc(100% - 24px));z-index:34;cursor:default';
    el.innerHTML = `<div class="b" style="flex-direction:column;align-items:stretch;gap:8px;padding:12px 14px;max-height:calc(100vh - env(safe-area-inset-top) - var(--appnav, 88px) - 150px);overflow:auto">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h2 style="margin:0;font:600 15px Georgia,serif">Surveys in ${escapeHTML(region.name)}</h2><button class="btn ghost" type="button" data-a="close" aria-label="Close the survey list">Close</button></div>
      ${R.beacons.map((Bc, i) => `<section aria-label="${escapeHTML(surveyLabel(Bc.name))}" style="display:flex;flex-direction:column;gap:4px;border-top:1px solid rgba(58,36,24,.12);padding-top:6px">
        <h3 style="margin:0;font-weight:600;font-size:13px">${escapeHTML(surveyLabel(Bc.name))}</h3>${surveyBlock(Bc).replace(/data-a="/g, `type="button" data-i="${i}" data-a="`)}</section>`).join('')}</div>`;
    el.addEventListener('pointerdown', e => e.stopPropagation());
    el.addEventListener('click', e => {
      const btn = e.target.closest('button'); if (!btn) return;
      if (btn.dataset.a === 'close') return closeSurveyList(true);
      const Bc = R.beacons[+btn.dataset.i]; if (Bc) surveyAct(Bc, btn.dataset.a);
    });
    el.addEventListener('keydown', e => { if (e.key === 'Escape') closeSurveyList(true); });
    document.body.appendChild(el); surveyList = el;
    surveyButton?.setAttribute('aria-expanded', 'true');
    (el.querySelector('[data-a="start"],[data-a="focus"]') || el.querySelector('button'))?.focus();
  }
  function closeSurveyList(refocus = false) {
    if (!surveyList) return;
    surveyList.remove(); surveyList = null;
    surveyButton?.setAttribute('aria-expanded', 'false');
    if (refocus) surveyButton?.focus();
  }
  const sceneButtons = document.getElementById('scenebtns');
  if (R.beacons.length && sceneButtons) {
    surveyButton = document.createElement('button');
    Object.assign(surveyButton, { type: 'button', className: 'btn ghost', textContent: R.beacons.length > 1 ? `Surveys (${R.beacons.length})` : 'Survey' });
    surveyButton.setAttribute('aria-haspopup', 'dialog'); surveyButton.setAttribute('aria-expanded', 'false');
    surveyButton.onclick = () => surveyList ? closeSurveyList() : openSurveyList();
    sceneButtons.appendChild(surveyButton);
  }
  R.openSurveyList = openSurveyList;
  function tapFamily(Fm) {
    animalCall(Fm.sp);
    if (!demo) {
      const title = Fm.named?.name || (retima ? 'Retima hippo family' : NAMES[Fm.sp] + ' family');
      const about = Fm.named ? `${NAMES[Fm.sp]} · ${reserve.stage} · ${region.name}`
        : retima ? 'Hippos rest in the pool by day and come out to graze after dark.' : `${NAMES[Fm.sp]}s · ${region.name}`;
      const Bc = retima ? R.beacons[0] : null;
      return openMenu(Fm, `<div style="font:600 15px Georgia,serif">${escapeHTML(title)}</div>
        <div style="font-size:12px;color:#7A6A5E">${escapeHTML(about)}</div>
        ${Bc ? `<div style="font-weight:600;font-size:13px;margin-top:4px">${escapeHTML(surveyLabel(Bc.name))}</div>${surveyBlock(Bc)}` : ''}`,
      (a) => Bc && surveyAct(Bc, a));
    }
    const st = Fm.st;
    if (st.ready) { st.ready = false; set('fams', S.fams); add({ coins: 12, notes: 1, xp: 6 }, `Field notes · ${NAMES[Fm.sp]} family`); ui.float('+12 coins  +1 field note', Fm.members[0].sprite.position); return; }
    const producing = st.produce != null, left = producing ? Math.max(1, Math.ceil(10 - (liveFocus() - st.produce))) : 0;
    openMenu(Fm, `<div style="font:600 15px Georgia,serif">${NAMES[Fm.sp]} family</div>
      <div style="font-weight:500;color:#7A6A5E;font-size:12px">Fullness</div><div class="meter" style="width:100%"><i style="width:${st.hunger}%"></i></div>
      <button class="btn" data-a="feed" ${S.hay < 1 || producing || st.hunger > 92 ? 'disabled' : ''}>Feed · 1 hay</button>
      <button class="btn ghost" data-a="check" ${st.check > Date.now() ? 'disabled' : ''}>Check health</button>
      ${producing ? `<div style="font-size:12px;color:#7A6A5E">Field notes ready after ${left} more focus minutes</div>` : ''}`,
    (a) => {
      if (a === 'feed' && spend({ hay: 1 })) { st.hunger = 100; st.produce = liveFocus(); set('fams', S.fams); add({ xp: 8, feeds: 1 }); ui.toast('Fed. They’ll write field notes during your next 10 focus minutes'); closeMenu(); }
      if (a === 'check') { st.check = Date.now() + 6e4; set('fams', S.fams); add({ xp: 3 }); ui.toast(st.hunger > 50 ? `The ${NAMES[Fm.sp].toLowerCase()}s look healthy and calm` : `The ${NAMES[Fm.sp].toLowerCase()}s are hungry. Bring hay.`); closeMenu(); }
    });
  }
  function openMenu(obj, inner, onAct) {
    closeMenu();
    const m = document.createElement('div'); m.className = 'bubble menu'; m.style.zIndex = 3;
    m.innerHTML = `<div class="b" style="flex-direction:column;align-items:stretch;gap:6px;padding:10px 12px;min-width:190px">${inner}</div>`;
    m.addEventListener('pointerup', e => { e.stopPropagation(); const a = e.target.closest('button')?.dataset.a; if (a) onAct(a); });
    layer.appendChild(m); R.menu = { el: m, obj };
  }
  function closeMenu() { if (R.menu) { R.menu.el.remove(); R.menu = null; } }
  function spawnSnare() {
    const Fm = R.families[Math.floor(rand() * R.families.length)]; if (!Fm) return;
    const g = new THREE.Group();
    const wire = new THREE.Mesh(new THREE.TorusGeometry(.9, .07, 6, 24), mat(0x6B6B70)); wire.rotation.x = Math.PI / 2.4; wire.position.y = .6; g.add(wire);
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 1.4, 6), mat(C.barkD)); stake.position.set(.9, .7, 0); g.add(stake);
    const x = Fm.cx + (rand() - .5) * 24, z = Fm.cz + 8 + rand() * 8; g.position.set(x, rawH(x, z), z); scene.add(g);
    const Sn = { g, x, z, kind: 'snare' }; g.traverse(o => { o.userData.kind = 'snare'; o.userData.ref = Sn; });
    Sn.el = bubble(() => go(Sn, () => removeSnare(Sn))); Sn.el.classList.add('pop'); R.snares.push(Sn);
  }
  function removeSnare(Sn) {
    if (!R.snares.includes(Sn)) return;
    scene.remove(Sn.g); Sn.el.remove(); R.snares = R.snares.filter(s => s !== Sn);
    add({ xp: 15, coins: 5, snares: 1 }, `Snare cleared · ${region.name}`); ui.toast('Snare removed. The families are safer.');
  }
  R.nextSnare = 40;
  R.closeMenu = closeMenu; R.walk = walk; R.bridge = bridge;
  R.clearSnares = () => { const n = R.snares.length; [...R.snares].forEach(removeSnare); R.nextSnare = 120; return n >= 0; };

  // ---------------------------------------------------------------- per frame
  const v = new THREE.Vector3();
  const place = (el, p, w, hh, dy = 0, maxD = 160) => {
    v.copy(p).project(camera);
    const d = camera.position.distanceTo(p);
    let x = (v.x + 1) / 2 * w;
    let y = (1 - v.y) / 2 * hh + dy;
    // detail cards stay fully on screen and clear of the coin and rank badges at the top
    if (el.classList.contains('menu')) {
      const half = el.offsetWidth / 2; x = Math.min(Math.max(x, half + 16), w - half - 16);
      const top = (document.getElementById('rankcard')?.getBoundingClientRect().bottom || 0) + 12;
      y = Math.max(y, top + el.offsetHeight);
    }
    el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-100%)`;
    el.style.display = v.z < 1 && d < maxD && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2 ? '' : 'none';
  };
  R.nextCall = 12;
  R.update = (dt, t, w, hh) => {
    const live = liveFocus(), raining = sky.cur.rain > .3;
    // now and then a family calls in the distance
    if ((R.nextCall -= dt) <= 0) { R.nextCall = 25 + rand() * 35; const fm = R.families[Math.floor(rand() * R.families.length)]; if (fm) animalCall(fm.sp, .35); }
    if (voyage) {
      const returning = voyage.returning === true;
      voyage.index = Math.min(voyage.route.length - 1, Math.max(0, voyage.index + dt * (returning ? -7 : 6)));
      const index = Math.floor(voyage.index);
      const a = voyage.route[index], next = voyage.route[Math.min(index + 1, voyage.route.length - 1)];
      boat.position.copy(a).lerp(next, voyage.index - index);
      boat.rotation.y = Math.atan2(a.z - next.z, next.x - a.x) + (returning ? Math.PI : 0);
      if (returning && voyage.index === 0) {
        scene.remove(boat); boat.geometry.dispose(); boat.material.dispose();
        boat = null; voyage = null; R.onBoat = false;
        me.sprite.visible = true; me.shadow.visible = true;
        me.pos.set(dock.x, rawH(dock.x, dock.z), dock.z);
        ui.onTravel();
      }
    }
    if (me.target) {
      const d = new THREE.Vector3(me.target.x - me.pos.x, 0, me.target.z - me.pos.z), L = d.length();
      if (L < .4) { if (me.path && me.path.length) me.target = me.path.shift(); else { me.target = null; const f = me.then; me.then = null; f && f(); } }
      else {
        const nx = me.pos.x + d.x / L * Math.min(L, dt * (rover ? 23 : 11)), nz = me.pos.z + d.z / L * Math.min(L, dt * (rover ? 23 : 11));
        if (walkH(nx, nz) < waterY + .3 && b.water !== 'none') { me.target = null; me.then = null; me.path = null; ui.toast('Too deep to wade. Walk round the water.'); }
        else { me.pos.x = nx; me.pos.z = nz; }
      }
    }
    me.pos.y = walkH(me.pos.x, me.pos.z);
    me.sprite.position.set(me.pos.x, me.pos.y + (me.target ? Math.abs(Math.sin(t * 9)) * .3 : 0), me.pos.z);
    me.shadow.position.set(me.pos.x, me.pos.y + .06, me.pos.z);
    if (rover) { rover.visible = !R.onBoat; rover.position.set(me.pos.x + 2.5, me.pos.y, me.pos.z); }
    // trough: drains as the families drink, rain fills it
    if (demo) {
    const lvl = S.troughs[key] = Math.min(1, Math.max(0, S.troughs[key] - dt * .0009 * R.families.length + (raining ? dt * .02 : 0)));
    R.trough.water.scale.y = Math.max(.05, lvl); R.trough.water.position.y = .2 + lvl * .5;
    html(R.trough.el, lvl < .3 ? `<div class="b">${ICON.drop}Refill</div>` : ''); R.trough.el.classList.toggle('pop', lvl < .3);
    place(R.trough.el, new THREE.Vector3(12, 3.4, 10), w, hh);
    }
    // plots grow with focus minutes
    for (const P of R.plots) {
      const d = P.data;
      if (d.state === 'growing') { const k = Math.min(1, (live - d.start) / d.need); P.grass.visible = true; P.grass.scale.set(1, Math.max(.05, k), 1); if (k >= 1) { d.state = 'ripe'; set('plots', S.plots); } }
      else { P.grass.visible = d.state === 'ripe'; P.grass.scale.set(1, 1, 1); }
      const k = d.state === 'growing' ? Math.min(1, (live - d.start) / d.need) : 0;
      html(P.el, d.state === 'empty' ? `<div class="b">${ICON.seed}Plant grass</div>` : d.state === 'ripe' ? `<div class="b">${ICON.hay}Harvest</div>`
        : `<div class="b">${ICON.clock}${Math.max(1, Math.ceil(d.need - (live - d.start)))} focus min</div><div class="meter"><i style="width:${Math.round(k * 20) * 5}%"></i></div>`);
      P.el.classList.toggle('pop', d.state === 'ripe');
      place(P.el, new THREE.Vector3(P.x, 2.6, P.z), w, hh);
    }
    // families wander near their spot; fed families write notes as you focus
    for (const Fm of R.families) {
      const st = Fm.st;
      if (demo) st.hunger = Math.max(0, st.hunger - dt * .02);
      if (demo && st.produce != null && !st.ready && live - st.produce >= 10) { st.produce = null; st.ready = true; set('fams', S.fams); }
      for (const A of Fm.members) {
        A.wait -= dt;
        const dx = A.tx - A.x, dz = A.tz - A.z, dist = Math.hypot(dx, dz);
        if (dist > .1) { const sp = Math.min(dist, dt * 1.6); A.x += dx / dist * sp; A.z += dz / dist * sp; const want = dx > 0 ? -1 : 1; if (want !== A.face && Math.abs(dx) > .05) { A.face = want; A.flipT = .25; } }
        else if (A.wait <= 0 && !(S.settings && S.settings.reduceMotion)) {
          for (let k = 0; k < 20; k++) { const nx = Fm.cx + (rand() - .5) * 24, nz = Fm.cz + (rand() - .5) * 16; if (dry(nx, nz)) { A.tx = nx; A.tz = nz; break; } }
          A.wait = 3 + rand() * 7;
        }
        if (A.flipT > 0) A.flipT -= dt;
        const sq = A.flipT > 0 ? Math.sin((A.flipT / .25) * Math.PI) : 0, br = 1 + Math.sin(t * 2.2 + A.h) * .012;
        A.flip += (A.face - A.flip) * Math.min(1, dt * 14);
        const y = rawH(A.x, A.z);
        A.sprite.scale.set(A.h * A.flip * (1 - sq * .15), A.h * br * (1 + sq * .08), 1);
        A.sprite.position.set(A.x, y + (dist > .1 ? Math.abs(Math.sin(t * 7 + A.h)) * .12 : 0), A.z);
        A.shadow.position.set(A.x, y + .05, A.z);
      }
      const hungry = st.hunger < 35 && st.produce == null && !st.ready, lead = Fm.members[retima ? 1 : 0];
      if (!demo) {
        const label = retima ? 'Hippo family' : Fm.named?.name;
        html(Fm.el, label ? '<div class="b">' + escapeHTML(label) + '</div>' : '');
        place(Fm.el, new THREE.Vector3(lead.x, rawH(lead.x, lead.z) + lead.h * 1.02, lead.z), w, hh);
        continue;
      }
      html(Fm.el, st.ready ? `<div class="b">${ICON.note}Collect notes</div>` : hungry ? `<div class="b">${ICON.hay}Hungry</div>`
        : st.produce != null ? `<div class="b">${ICON.clock}Notes in ${Math.max(1, Math.ceil(10 - (live - st.produce)))} focus min</div>` : `<div class="meter"><i style="width:${Math.round(st.hunger / 5) * 5}%"></i></div>`);
      Fm.el.classList.toggle('pop', st.ready || hungry);
      place(Fm.el, new THREE.Vector3(lead.x, rawH(lead.x, lead.z) + lead.h * 1.02, lead.z), w, hh);
    }
    for (const Bc of R.beacons) {
      const done = S.surveys[key][Bc.name] || 0, active = S.patrol && S.patrol.region === key && S.patrol.name === Bc.name;
      Bc.ring.material.color.set(done >= Bc.need ? 0x7C8558 : active ? 0xB8734E : 0xE8B04A);
      Bc.ring.scale.setScalar(1 + Math.sin(t * 2 + Bc.i) * .06); Bc.flag.rotation.x = Math.sin(t * 3 + Bc.i) * .2;
      html(Bc.el, `<div class="b">${ICON.flag}${escapeHTML(surveyLabel(Bc.name))} · ${surveyProgressText(done, Bc.need)}</div>`);
      place(Bc.el, new THREE.Vector3(Bc.x, rawH(Bc.x, Bc.z) + 8, Bc.z), w, hh, 0, 260);
    }
    for (const Sn of R.snares) place(Sn.el, new THREE.Vector3(Sn.x, rawH(Sn.x, Sn.z) + 2.4, Sn.z), w, hh);
    if (demo && R.snares.length < 2 && (R.nextSnare -= dt) <= 0) { spawnSnare(); R.nextSnare = 70 + rand() * 50; }
    if (R.menu) { const o = R.menu.obj, mx = o.cx ?? o.x, mz = o.cz ?? o.z; place(R.menu.el, new THREE.Vector3(mx, rawH(mx, mz) + 9, mz), w, hh, -8, 400); }
    if (R.flag) R.flag.rotation.x = Math.sin(t * 3) * .15;
    if (R.water) R.water.position.y = waterY + Math.sin(t * .8) * .03;
    if (boat) rig.follow = () => boat?.position || me.pos;
    rig.update(dt);
    sky.fogNear = Math.max(120, rig.dist * 1.25); sky.fogFar = Math.max(900, rig.dist * 3.6);
    sky.update(dt, t, rig.target);
  };
  R.dispose = () => { closeSurveyList(); surveyButton?.remove(); layer.remove(); closeMenu(); rig.enabled = false; rig.detach(); R.disposed = true; };
  R.bounds = [-PLAY, -PLAY, PLAY, PLAY];
  return R;
}
