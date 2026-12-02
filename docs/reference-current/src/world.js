// The 3D world map: real Serengeti geography as a soft relief board.
import * as THREE from 'three';
import { C, mat, ribbon, standee, blobShadow, pointInPoly, rng, cloud, kopje, hut } from './props.js?v=2';
import { S, isOpen } from './state.js?v=2';

const BEVEL = .45;
const GREY = new THREE.Color(0xC9C0B2);

function extrude(poly, top, material, base = 0) {
  const sh = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: Math.max(.05, top - base - 2 * BEVEL), bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL * 1.4, bevelSegments: 3, curveSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, material);
  m.position.y = base + BEVEL;
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// Instanced batches with materials that can fade between grey (locked) and colour.
class Batch {
  constructor() { this.items = new Map(); this.mats = []; }
  add(geo, color, pos, scale, rotY = 0) {
    const key = geo.uuid + color;
    if (!this.items.has(key)) this.items.set(key, { geo, color, list: [] });
    this.items.get(key).list.push([pos, scale, rotY]);
  }
  build(group) {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (const { geo, color, list } of this.items.values()) {
      const mt = new THREE.MeshStandardMaterial({ color, roughness: 1 });
      mt.userData.colour = new THREE.Color(color);
      this.mats.push(mt);
      const im = new THREE.InstancedMesh(geo, mt, list.length);
      list.forEach(([p, s, r], i) => { q.setFromAxisAngle(up, r); m4.compose(new THREE.Vector3(...p), q, new THREE.Vector3(...s)); im.setMatrixAt(i, m4); });
      im.castShadow = true; im.receiveShadow = true;
      group.add(im);
    }
  }
}

const GEO = {
  sphere: new THREE.SphereGeometry(1, 14, 10),
  trunk: new THREE.CylinderGeometry(.5, .8, 1, 6).translate(0, .5, 0),
  tuft: new THREE.ConeGeometry(.5, 1, 5).translate(0, .5, 0),
};

function tree(b, x, y, z, r, s = 1, round = false) {
  b.add(GEO.trunk, C.bark, [x, y, z], [.18 * s, 1.3 * s, .18 * s]);
  if (round) {
    b.add(GEO.sphere, C.sageD, [x, y + 1.7 * s, z], [.95 * s, .8 * s, .95 * s], r);
    b.add(GEO.sphere, C.sage, [x - .2 * s, y + 2 * s, z - .1 * s], [.6 * s, .45 * s, .6 * s], r);
  } else {
    b.add(GEO.sphere, C.sageD, [x, y + 1.35 * s, z], [1.25 * s, .24 * s, 1.05 * s], r);
    b.add(GEO.sphere, C.sage, [x, y + 1.5 * s, z], [1.15 * s, .26 * s, .95 * s], r);
  }
}
function boulders(b, x, y, z, s, r) {
  const k = [[0, .5, 0, 1.1, .8], [-1, .35, .4, .8, .55], [.9, .35, -.3, .85, .6], [.1, 1.2, .1, .7, .55]];
  k.forEach(([dx, dy, dz, rr, h], i) => b.add(GEO.sphere, [C.granite, C.graniteL, 0xC2B4A2][(i + Math.floor(r * 3)) % 3], [x + dx * s, y + dy * s, z + dz * s], [rr * s, h * s, rr * .9 * s], r * 6));
}

function scatter(poly, n, rand, test = () => true) {
  const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const out = []; let tries = 0;
  while (out.length < n && tries++ < n * 40) {
    const x = x0 + rand() * (x1 - x0), z = z0 + rand() * (z1 - z0);
    if (pointInPoly(x, z, poly) && test(x, z)) out.push([x, z]);
  }
  return out;
}

const BIOME = {
  seronera: { color: 0xDDB46C, trees: 90, round: .3, tufts: 260 },
  kopjes: { color: 0xD8B172, trees: 30, kopjes: 26, tufts: 220 },
  plains: { color: 0xE6D099, trees: 6, tufts: 520, herd: 420 },
  woodland: { color: 0xB0B27E, trees: 360, round: .4 },
  hills: { color: 0xA9B27A, trees: 70, hills: 34, kopjes: 6 },
  riverine: { color: 0x9EAC72, trees: 190, round: .5, hills: 14 },
};

export function buildWorld(map) {
  const scene = new THREE.Scene();

  const W = { scene, regions: [], animals: [], ground: [], labels: [], clouds: new Map(), map };

  // ---- the board on the table
  const [bx0, bz0, bx1, bz1] = map.board, rr = 14;
  const rect = [];
  for (let a = 0; a < 4; a++) {
    const cx = a === 0 || a === 3 ? bx1 - rr : bx0 + rr, cz = a < 2 ? bz1 - rr : bz0 + rr;
    for (let k = 0; k <= 6; k++) { const t = (a * Math.PI) / 2 + (k / 6) * (Math.PI / 2); rect.push([cx + Math.cos(t) * rr, cz + Math.sin(t) * rr]); }
  }
  const board = extrude(rect, 0, mat(C.land), -5);
  scene.add(board); W.ground.push(board);
  const side = extrude(rect.map(([x, z]) => [x, z + 2]), -4.6, mat(C.terra), -9);
  scene.add(side);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), mat(0xDCC9A8));
  table.rotation.x = -Math.PI / 2; table.position.y = -9.2; table.receiveShadow = true;
  scene.add(table);

  const water = mat(C.water, { roughness: .55 });
  const vic = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(map.victoria.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), water);
  vic.position.y = .08; vic.receiveShadow = true;
  scene.add(vic);
  W.victoria = map.victoria;

  // ---- heights
  const ncaaTop = 1.0;
  W.regionAt = (x, z) => W.regions.find(r => pointInPoly(x, z, r.poly)) || null;
  W.heightAt = (x, z) => {
    const r = W.regionAt(x, z);
    if (r) return r.height;
    if (pointInPoly(x, z, map.ncaa)) return ncaaTop;
    return 0;
  };
  W.inLake = (x, z) => pointInPoly(x, z, map.victoria);

  // ---- Ngorongoro Conservation Area (neighbouring)
  const ncaa = extrude(map.ncaa, ncaaTop, mat(C.ncaa));
  scene.add(ncaa); W.ground.push(ncaa);
  const nb = new Batch(), nr = rng(31);
  for (const [x, z] of scatter(map.ncaa, 160, nr)) {
    const east = x > 50 && z > 55;
    if (east) nb.add(GEO.sphere, [0x8E9A62, 0x98A46C, 0x86935A][Math.floor(nr() * 3)], [x, ncaaTop, z], [3 + nr() * 1.6, 1.4 + nr() * 1, 2.8 + nr() * 1.6]);
    else nb.add(GEO.tuft, 0xA99660, [x, ncaaTop, z], [.6, 1.1, .6], nr() * 6);
  }
  const ng = new THREE.Group(); nb.build(ng); scene.add(ng);
  // crater
  const cr = map.crater, ccx = cr.reduce((a, p) => a + p[0], 0) / cr.length, ccz = cr.reduce((a, p) => a + p[1], 0) / cr.length;
  const R = cr.reduce((a, p) => a + Math.hypot(p[0] - ccx, p[1] - ccz), 0) / cr.length;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 2.4, 12, 48), mat(0x6E7E4C));
  rim.rotation.x = Math.PI / 2; rim.scale.set(1, 1, .7); rim.position.set(ccx, ncaaTop + 1.2, ccz); rim.castShadow = rim.receiveShadow = true;
  scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(R - 1.2, R - 1.2, .6, 40), mat(0xD2C48C));
  floor.position.set(ccx, ncaaTop + .1, ccz); floor.receiveShadow = true; scene.add(floor);
  const soda = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), water);
  soda.scale.set(3.2, 1, 2.2); soda.position.set(ccx - 2.5, ncaaTop + .45, ccz + 1); scene.add(soda);
  const rimTrees = new Batch();
  for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2; tree(rimTrees, ccx + Math.cos(a) * (R + 1.6), ncaaTop + 1.2, ccz + Math.sin(a) * (R + 1.6), i, .9, true); }
  const rtg = new THREE.Group(); rimTrees.build(rtg); scene.add(rtg);
  W.craterPos = new THREE.Vector3(ccx, ncaaTop, ccz);
  // Olduvai Gorge
  for (const l of map.olduvai) {
    scene.add(ribbon(l, 2.2, mat(0x8A4E30), W.heightAt, .07));
    scene.add(ribbon(l, .9, mat(0xD69A6A), W.heightAt, .1));
  }
  for (const [name, [[x, z], rx, rz]] of Object.entries(map.lakes)) {
    const lk = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), water);
    lk.scale.set(Math.max(rx, 1.2), 1, Math.max(rz, .9)); lk.position.set(x, W.heightAt(x, z) + .08, z); scene.add(lk);
  }

  // ---- park regions
  map.regions.forEach((r, i) => {
    const b = BIOME[r.biome];
    const tileMat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 1 });
    tileMat.userData.colour = new THREE.Color(b.color);
    const tile = extrude(r.poly, r.height, tileMat);
    tile.userData.region = r;
    scene.add(tile); W.ground.push(tile);
    const group = new THREE.Group(), batch = new Batch(), rand = rng(100 + i * 17), y = r.height;
    const nearRiver = () => true;
    for (const [x, z] of scatter(r.poly, b.trees || 0, rand, nearRiver)) tree(batch, x, y, z, rand() * 6, .9 + rand() * .5, rand() < (b.round || 0));
    for (const [x, z] of scatter(r.poly, b.kopjes || 0, rand)) boulders(batch, x, y, z, 1 + rand() * .9, rand());
    for (const [x, z] of scatter(r.poly, b.hills || 0, rand)) batch.add(GEO.sphere, [0x98A46C, 0x8C9A62, 0xA7AF78][Math.floor(rand() * 3)], [x, y, z], [4.5 + rand() * 3, 2 + rand() * 1.6, 4 + rand() * 3]);
    for (const [x, z] of scatter(r.poly, b.tufts || 0, rand)) batch.add(GEO.tuft, [C.ochreD, C.ochreL][Math.floor(rand() * 2)], [x, y, z], [.45, .9, .45], rand() * 6);
    for (const [x, z] of scatter(r.poly, b.herd || 0, rand, (x, z) => z > 20 && z < 55)) batch.add(GEO.sphere, C.umber, [x, y + .25, z], [.35, .3, .55]);
    batch.build(group);
    scene.add(group);
    const reg = { ...r, tile, tileMat, mats: batch.mats, group, open: null };
    W.regions.push(reg);

    // clouds over the region (shown while locked)
    const cg = new THREE.Group(), cr2 = rng(500 + i);
    for (const [x, z] of scatter(r.poly, 8, cr2)) {
      const c = cloud(2.4 + cr2() * 1.6, i * 10 + x);
      c.position.set(x, r.height + 3 + cr2() * 2, z);
      c.userData.base = c.position.clone(); c.userData.phase = cr2() * 6;
      cg.add(c);
    }
    scene.add(cg);
    W.clouds.set(r.key, cg);

    // families standing on the map
    r.families.forEach((sp, k) => {
      const [x, z] = r.spawn[k % r.spawn.length];
      const s = standee(sp, 6);
      s.position.set(x, r.height, z);
      s.userData = { species: sp, region: r.key, h: 6 };
      const sh = blobShadow(2.3, .28); sh.position.set(x, r.height + .06, z);
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.terra, transparent: true, opacity: .6, depthWrite: false }));
      ring.position.set(x, r.height + .1, z);
      scene.add(s, sh, ring);
      W.animals.push({ sprite: s, shadow: sh, ring, region: r.key, species: sp, phase: k * 1.3 });
    });
  });

  // ---- landmark models (for close-ups)
  const L = map.landmarks;
  const stations = new Map(map.regions.map(region => {
    const [x, z] = region.key === 'seronera' ? L.Seronera : region.spawn[0];
    const station = hut(1.1);
    station.position.set(x + 2, W.heightAt(x + 2, z + 1.5), z + 1.5);
    scene.add(station);
    return [region.key, station];
  }));
  W.updateCamp = () => {
    for (const [region, station] of stations) station.visible = Boolean(S.earnedRewards?.['station:' + region]?.plot);
  };
  W.updateCamp();
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), water);
  const rp = L['Retima Hippo Pool'];
  pool.scale.set(3.4, 1, 2.4); pool.position.set(rp[0], W.heightAt(...rp) + .12, rp[1]); scene.add(pool);
  const hippoHead = new THREE.Group();
  [[0, .35, 0, .9, .45, .7], [-.55, .75, -.25, .22, .22, .22], [.55, .75, -.25, .22, .22, .22]].forEach(([x, y, z, a, b2, c2]) => {
    const m = new THREE.Mesh(GEO.sphere, mat(0x8C7380)); m.position.set(x, y, z); m.scale.set(a, b2, c2); hippoHead.add(m);
  });
  hippoHead.position.copy(pool.position); hippoHead.scale.setScalar(1.6); scene.add(hippoHead);
  for (const [name, s] of [['Moru Kopjes', 2.6], ['Lobo', 2.8]]) {
    const k = kopje(s, name.length); const p = L[name]; k.position.set(p[0], W.heightAt(...p), p[1]); scene.add(k);
  }

  // ---- rivers on their real courses
  const widths = { Mara: 1.5, Grumeti: 1.3, Mbalageti: .9, Orangi: .9, Seronera: .8 };
  const under = mat(C.waterD), riv = mat(C.water, { roughness: .5 });
  for (const [name, lines] of Object.entries(map.rivers)) for (const l of lines) {
    scene.add(ribbon(l, widths[name] + .7, under, W.heightAt, .09));
    scene.add(ribbon(l, widths[name], riv, W.heightAt, .13));
  }

  // ---- labels (HTML, projected each frame)
  const lab = (html, cls, x, z, y = null, extra = {}) => W.labels.push({ html, cls, pos: new THREE.Vector3(x, y ?? W.heightAt(x, z) + 3, z), ...extra });
  map.regions.forEach((r, i) => {
    const inner = scatter(r.poly, 80, rng(9 + i));
    const ax = inner.reduce((a, p) => a + p[0], 0) / inner.length, az = inner.reduce((a, p) => a + p[1], 0) / inner.length;
    lab('', 'region', ax, az, r.height + 12, { region: r.key, n: i + 1 });
  });
  const lm = (name, k, dz = -6) => { const p = L[k]; lab(name, 'mark', p[0], p[1] + dz, W.heightAt(...p) + 5); };
  lm('Retima Hippo Pool', 'Retima Hippo Pool', -5); lm('Seronera field camp', 'Seronera', 7); lm('Moru Kopjes', 'Moru Kopjes', 7); lm('Lobo Valley', 'Lobo', 8);
  lab('Ngorongoro Crater', 'mark', ccx, ccz + R + 5, ncaaTop + 4); lab('Olduvai Gorge', 'mark', ...(() => { const l = map.olduvai[0][Math.floor(map.olduvai[0].length / 2)]; return [l[0], l[1] - 6]; })(), ncaaTop + 4);
  lab('Lake Ndutu', 'mark', map.lakes['Lake Ndutu'][0][0] - 8, map.lakes['Lake Ndutu'][0][1] + 4, ncaaTop + 3);
  lab('Ngorongoro Conservation Area', 'mark', 72, 110, ncaaTop + 4);
  const rl = (name, l, f) => { const p = l[Math.floor((l.length - 1) * f)]; lab(name, 'river', p[0], p[1] - 3, W.heightAt(...p) + 2); };
  rl('Grumeti River', map.rivers.Grumeti.reduce((a, b) => b.length > a.length ? b : a), .35);
  rl('Mara River', map.rivers.Mara.reduce((a, b) => b.length > a.length ? b : a), .5);
  lab('KENYA', 'country', 70, -125, 1); lab('TANZANIA', 'country', -55, 125, 1); lab('Lake Victoria', 'river', -118, 30, 1);

  // ---- ranger
  const ranger = standee('ranger', 5.5, { center: [.5, .03] });
  ranger.scale.set(5.5 * 480 / 584, 5.5, 1);
  const rsh = blobShadow(1.6, .32);
  scene.add(ranger, rsh);
  W.ranger = { sprite: ranger, shadow: rsh, pos: new THREE.Vector3(L.Seronera[0] - 6, 0, L.Seronera[1] + 4), target: null, onArrive: null };
  let familyMarker;
  let familyArt;
  let familyMove;
  let lastMigration;
  W.updateFamily = ({ family, stage, migrations }) => {
    if (!family) {
      if (familyMarker) familyMarker.visible = false;
      return;
    }
    const region = map.regions.find(item => item.key === family.region);
    if (!region) return;
    const species = { zebra: 'plains-zebra', giraffe: 'masai-giraffe', elephant: 'elephant' }[family.species];
    const stageArt = { Calf: '01-baby', Juvenile: '04-teenager', Adult: '05-mom' }[stage];
    const art = `families/${species}/${stageArt}`;
    if (familyArt !== art) {
      if (familyMarker) {
        scene.remove(familyMarker);
        familyMarker.material.dispose();
      }
      familyMarker = standee(art, 7.5);
      scene.add(familyMarker);
      familyArt = art;
    }
    familyMarker.visible = true;
    const destination = region.spawn[0];
    const migration = migrations.at(-1);
    if (migration && migration.id !== lastMigration && !S.settings.reduceMotion) {
      const start = map.regions.find(item => item.key === migration.from)?.spawn[0];
      if (start) familyMove = { start, destination, progress: 0 };
    }
    lastMigration = migration?.id;
    if (!familyMove) familyMarker.position.set(destination[0], W.heightAt(...destination) + 1, destination[1]);
  };

  W.applyLocks = (instant = false) => {
    for (const r of W.regions) {
      const open = isOpen(r);
      if (r.open === open) continue;
      r.open = open;
      r.fade = { from: open ? 0 : 1, to: open ? 1 : 0, t: instant ? 1 : 0 };
    }
  };

  W.update = (dt, t) => {
    if (familyMove) {
      familyMove.progress = Math.min(1, familyMove.progress + dt / 3);
      const { start, destination, progress } = familyMove;
      const x = THREE.MathUtils.lerp(start[0], destination[0], progress);
      const z = THREE.MathUtils.lerp(start[1], destination[1], progress);
      familyMarker.position.set(x, W.heightAt(x, z) + 1 + .3 * Math.sin(progress * Math.PI), z);
      if (progress === 1) familyMove = null;
    }
    for (const r of W.regions) {
      if (r.fade && r.fade.t <= 1) {
        r.fade.t = Math.min(1.01, r.fade.t + dt / 2.2);
        const k = r.fade.from + (r.fade.to - r.fade.from) * Math.min(1, r.fade.t);
        for (const m of [r.tileMat, ...r.mats]) m.color.copy(GREY).lerp(m.userData.colour, k);
        const cg = W.clouds.get(r.key);
        cg.children.forEach(c => { c.scale.setScalar(Math.max(.001, 1 - k)); c.userData.mat.opacity = .94 * (1 - k); });
        cg.visible = k < .99;
      }
      W.clouds.get(r.key).children.forEach(c => { c.position.x = c.userData.base.x + Math.sin(t * .15 + c.userData.phase) * 3; c.position.y = c.userData.base.y + Math.sin(t * .4 + c.userData.phase) * .6; });
    }
    for (const a of W.animals) {
      const open = W.regions.find(r => r.key === a.region).open;
      a.sprite.visible = a.shadow.visible = a.ring.visible = open;
      const b = 1 + Math.sin(t * 2 + a.phase) * .02;
      a.sprite.scale.set(9 * (2 - b), 9 * b, 1);
      a.ring.scale.setScalar(1 + ((t * .6 + a.phase) % 1) * .5);
      a.ring.material.opacity = .6 * (1 - ((t * .6 + a.phase) % 1));
    }
    const R2 = W.ranger;
    if (R2.target) {
      const d = new THREE.Vector3().subVectors(R2.target, R2.pos); d.y = 0;
      const step = Math.min(d.length(), (S.earnedRewards?.rover?.equipped ? 54 : 32) * dt);
      if (d.length() < .3) { R2.target = null; const f = R2.onArrive; R2.onArrive = null; f && f(); }
      else {
        const nx = R2.pos.x + d.x / d.length() * step, nz = R2.pos.z + d.z / d.length() * step;
        const reg = W.regionAt(nx, nz);
        if ((reg && !reg.open) || W.inLake(nx, nz) || nx < bx0 + 3 || nx > bx1 - 3 || nz < bz0 + 3 || nz > bz1 - 3) {
          R2.target = null; R2.onArrive = null; W.onBlocked && W.onBlocked(reg);
        } else { R2.pos.x = nx; R2.pos.z = nz; }
      }
    }
    R2.pos.y = W.heightAt(R2.pos.x, R2.pos.z);
    const walking = !!R2.target;
    R2.sprite.position.set(R2.pos.x, R2.pos.y + (walking ? Math.abs(Math.sin(t * 10)) * .3 : 0), R2.pos.z);
    R2.shadow.position.set(R2.pos.x, R2.pos.y + .08, R2.pos.z);
  };
  W.applyLocks(true);
  return W;
}
