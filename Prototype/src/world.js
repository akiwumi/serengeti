// The 3D world map: real Serengeti geography as a soft relief board.
import * as THREE from 'three';
import { C, mat, ribbon, standee, blobShadow, pointInPoly, rng, cloud, kopje, hut, Flora, kopjeStones } from './props.js?v=6';
import { S, isOpen } from './state.js?v=3';
// Rangers are the largest figures on the map; animal markers sit below them.
export const MAP_RANGER = 6.5, MAP_ANIMAL = 4.6;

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

// join indexed geometries (position + normal) into one
function mergeIndexed(list) {
  const pos = [], nor = [], idx = []; let base = 0;
  for (const g of list) {
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (const i of g.index.array) idx.push(i + base);
    base += g.attributes.position.count; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setIndex(idx);
  return out;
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

// What grows in each region of the map (counts of instances). Trees by water: fever trees and
// riverine trees line rivers and lakes; reeds stand at the edge. Patches tint the ground
// greener near water and gold where it is dry.
const BIOME = {
  // tree totals and grass match the original map; only the mix of tree kinds differs
  seronera: { color: 0xDDB46C, umbrella: 52, tiered: 12, thorn: 4, fever: 12, riverine: 10, kopjes: 3, tufts: 260, green: 30, dry: 20 },
  kopjes: { color: 0xD8B172, umbrella: 18, tiered: 6, euphorbia: 6, kopjes: 26, tufts: 220, green: 10, dry: 30 },
  plains: { color: 0xE6D099, umbrella: 4, tiered: 1, fever: 1, kopjes: 2, tufts: 520, herd: 420, green: 20, dry: 50 },
  woodland: { color: 0xB0B27E, umbrella: 170, tiered: 50, thorn: 10, riverine: 100, fever: 30, green: 50, sage: true },
  hills: { color: 0xA9B27A, umbrella: 44, tiered: 16, thorn: 4, euphorbia: 6, hills: 34, kopjes: 6, green: 30, sage: true },
  riverine: { color: 0x9EAC72, umbrella: 60, tiered: 15, riverine: 90, fever: 25, hills: 14, green: 50, sage: true },
};
// on the map only trees and hills cast shadows; bushes, rocks and grass are too small to show one
const MAP_CASTS = new Set(['umbrella', 'tiered', 'riverine', 'fever', 'hill']);
const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const TREE_TINT = [0xFFFFFF, 0xF2F5E6, 0xE4EAD2, 0xFFF4DC, 0xEDEFDD];
const BLOOMS = [0xF2D04A, 0xB07CC6, 0xFFFFFF, 0xE0703A, 0xE9A3C0];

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
  // the land carries on past the park: flat savanna to the horizon, distant hills, and fog
  // (no table edge, so tilting the view shows a horizon rather than a cliff)
  const bcx = (bx0 + bx1) / 2, bcz = (bz0 + bz1) / 2;
  const outer = new THREE.PlaneGeometry(5200, 5200, 60, 60).rotateX(-Math.PI / 2), op = outer.attributes.position, ocol = [];
  const nearC = new THREE.Color(C.land), midC = new THREE.Color(0xD9C493), farC = new THREE.Color(0xC4B07E), greenC = new THREE.Color(0xB9B47E), oc = new THREE.Color();
  for (let i = 0; i < op.count; i++) {
    const x = op.getX(i) + bcx, z = op.getZ(i) + bcz;
    const edge = Math.max(0, Math.max(bx0 - x, x - bx1, bz0 - z, z - bz1));
    oc.copy(nearC).lerp(midC, Math.min(1, edge / 60)).lerp(farC, Math.min(1, Math.max(0, edge - 60) / 500));
    oc.lerp(greenC, (Math.sin(x * .013) * Math.sin(z * .017) * .5 + .5) * .35 * Math.min(1, edge / 40));
    ocol.push(oc.r, oc.g, oc.b);
  }
  outer.setAttribute('color', new THREE.Float32BufferAttribute(ocol, 3));
  const land = new THREE.Mesh(outer, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  land.position.set(bcx, -.15, bcz); land.receiveShadow = true; scene.add(land);
  W.outerLand = land;
  const outside = new Flora({ detail: 'lo', casts: new Set() }), orand = rng(77);   // far beyond the shadow camera: no shadows
  const offBoard = (x, z, m = 4) => x < bx0 - m || x > bx1 + m || z < bz0 - m || z > bz1 + m;
  for (let i = 0; i < 90; i++) {
    const a = i / 90 * Math.PI * 2 + orand() * .08, d = 330 + orand() * 800, x = bcx + Math.cos(a) * d, z = bcz + Math.sin(a) * d * .9;
    const w = 40 + orand() * 110 * (d / 700);
    const hh = w * (.16 + orand() * .14);
    outside.add('hill', x, -hh * .3, z, { sx: w, sy: hh, sz: w * (.6 + orand() * .4), rot: orand() * 6, tint: pick(orand, [0xA4AA80, 0x9CA27C, 0xAFA986, 0x99A08A]) });
  }
  // savanna beyond the park edge: trees, bush and grass thinning with distance
  for (let i = 0, k = 0; i < 420 && k < 8000; k++) {
    const m = 30 + Math.pow(orand(), 2.2) * 280, x = bx0 - m + orand() * (bx1 - bx0 + 2 * m), z = bz0 - m + orand() * (bz1 - bz0 + 2 * m);
    if (!offBoard(x, z) || pointInPoly(x, z, map.victoria)) continue;
    const s2 = .6 + orand() * .5, roll = orand(); i++;
    if (roll < .35) outside.add(orand() < .8 ? 'umbrella' : 'tiered', x, -.15, z, { s: s2, sx: s2 * (.8 + orand() * .5), rot: orand() * 6, tint: pick(orand, TREE_TINT) });
    else outside.add('patch', x, -.05, z, { sx: 4 + orand() * 8, sy: 1, sz: 3 + orand() * 6, rot: orand() * 6, tint: pick(orand, [0xC9C08A, 0xB9B47E, 0xD8C690]) });
  }
  const outsideG = new THREE.Group(); outside.build(outsideG); scene.add(outsideG);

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

  // ---- distance to the nearest river or lake (map units), for what grows by water
  const segs = [];
  for (const lines of Object.values(map.rivers)) for (const l of lines) for (let k = 1; k < l.length; k++) segs.push([...l[k - 1], ...l[k]]);
  const lakeList = Object.values(map.lakes).map(([[x, z], rx, rz]) => [x, z, Math.max(rx, 1.2), Math.max(rz, .9)]);
  function waterDist(x, z) {
    let d = Infinity;
    for (const [ax, az, bx, bz] of segs) {
      const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    for (const [lx, lz, rx, rz] of lakeList) d = Math.min(d, (Math.hypot((x - lx) / rx, (z - lz) / rz) - 1) * Math.min(rx, rz));
    return d;
  }
  W.waterDist = waterDist;

  // ---- park regions
  map.regions.forEach((r, i) => {
    const b = BIOME[r.biome];
    const tileMat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 1 });
    tileMat.userData.colour = new THREE.Color(b.color);
    const tile = extrude(r.poly, r.height, tileMat);
    tile.userData.region = r;
    scene.add(tile); W.ground.push(tile);
    const group = new THREE.Group(), rand = rng(100 + i * 17), y = r.height, lockU = { value: 1 }, fl = new Flora({ lock: lockU, detail: 'lo', casts: MAP_CASTS });
    const wd = waterDist;
    const inside = (x, z, rad) => [0, 1, 2, 3].every(k => pointInPoly(x + Math.cos(k * 1.57) * rad, z + Math.sin(k * 1.57) * rad, r.poly));
    const put = (kind, n, test, opts) => { for (const [x, z] of scatter(r.poly, n || 0, rand, test || undefined)) opts(x, z); };
    const tree = (kind, sMin, sVar) => (x, z) => { const s2 = sMin + rand() * sVar; fl.add(kind, x, y, z, { s: s2, sx: s2 * (.8 + rand() * .45), sz: s2 * (.8 + rand() * .45), sy: s2 * (.85 + rand() * .35), rot: rand() * 6, tilt: (rand() - .5) * .08, tint: pick(rand, TREE_TINT) }); };
    // ground tint patches: greener near water, gold where it is dry
    put('patch', b.green, (x, z) => wd(x, z) < 9 && wd(x, z) > 1 && inside(x, z, 3), (x, z) => fl.add('patch', x, y + .05, z, { sx: 2 + rand() * 2.5, sy: 1, sz: 1.5 + rand() * 2, rot: rand() * 6, tint: pick(rand, [0xA9B27A, 0x9EAC72, 0xB4B57E]) }));
    put('patch', b.dry, (x, z) => wd(x, z) > 6 && inside(x, z, 4), (x, z) => fl.add('patch', x, y + .05, z, { sx: 2.5 + rand() * 3, sy: 1, sz: 2 + rand() * 2.5, rot: rand() * 6, tint: pick(rand, [0xEBD49A, 0xE2C27E, 0xD8B06A]) }));
    put('umbrella', b.umbrella, (x, z) => wd(x, z) > 1.4, tree('umbrella', .62, .42));
    put('tiered', b.tiered, (x, z) => wd(x, z) > 1.4, tree('tiered', .6, .35));
    put('thorn', b.thorn, (x, z) => wd(x, z) > 1.4, tree('thorn', .7, .4));
    put('bush', b.bush, (x, z) => wd(x, z) > 1, (x, z) => { const s2 = .55 + rand() * .5; fl.add('bush', x, y, z, { s: s2, rot: rand() * 6, tint: pick(rand, [C.sage, C.sageD, 0xA6AE7A, 0x8E9A62]) }); });
    put('fever', b.fever, (x, z) => wd(x, z) > 1 && wd(x, z) < 4.5, tree('fever', .5, .3));
    put('riverine', b.riverine, (x, z) => wd(x, z) > .9 && wd(x, z) < 3.5, tree('riverine', .55, .35));
    put('euphorbia', b.euphorbia, (x, z) => wd(x, z) > 2, tree('euphorbia', .55, .35));
    put('reeds', b.reeds, (x, z) => wd(x, z) > .55 && wd(x, z) < 1.6, (x, z) => fl.add('reeds', x, y, z, { s: .5 + rand() * .3, rot: rand() * 6, tint: pick(rand, [0xFFFFFF, 0xE8F0D8]) }));
    put('mound', b.mound, (x, z) => wd(x, z) > 2, (x, z) => { const s2 = .3 + rand() * .25; fl.add('mound', x, y, z, { s: s2, rot: rand() * 6, tint: pick(rand, [0xFFFFFF, 0xF0DCC8, 0xE8D0B8]) }); });
    put('kopjes', b.kopjes, (x, z) => wd(x, z) > 3, (x, z) => kopjeStones(fl, x, y, z, 1 + rand() * .9, rand));
    put('hills', b.hills, null, (x, z) => fl.add('hill', x, y, z, { sx: 4.5 + rand() * 3, sy: 2 + rand() * 1.6, sz: 4 + rand() * 3, rot: rand() * 6, tint: pick(rand, [0x98A46C, 0x8C9A62, 0xA7AF78]) }));
    put('tufts', b.tufts, (x, z) => wd(x, z) > .8, (x, z) => fl.add('tuft', x, y, z, { s: .5 + rand() * .3, rot: rand() * 6, tint: pick(rand, b.sage ? [C.sageD, C.sageL, 0xA6AE7A] : [C.ochreD, C.ochreL, 0xCDA65E]) }));
    put('grass', b.grass, (x, z) => wd(x, z) > .8, (x, z) => fl.add('grass', x, y, z, { s: .7 + rand() * .5, rot: rand() * 6, tint: pick(rand, wd(x, z) < 6 ? [0xC8C98A, 0xB9C07E] : [0xF1D79A, 0xE6C27A, 0xD9B46A]) }));
    put('flowers', b.flowers, (x, z) => wd(x, z) > .8, (x, z) => fl.add('flowers', x, y, z, { s: .9 + rand() * .5, rot: rand() * 6, tint: pick(rand, BLOOMS) }));
    put('herd', b.herd, (x, z) => z > 20 && z < 55, (x, z) => fl.add('dot', x, y + .25, z, { sx: .35, sy: .3, sz: .55, rot: (rand() - .5) * .6, tint: C.umber }));
    fl.build(group);
    scene.add(group);
    const reg = { ...r, tile, tileMat, lockU, group, open: null };
    W.regions.push(reg);

    // clouds over the region (shown while locked)
    const cg = new THREE.Group(), cr2 = rng(500 + i);
    for (const [x, z] of scatter(r.poly, 8, cr2)) {
      const c = cloud(1.5 + cr2() * 1, i * 10 + x);
      c.position.set(x, r.height + 26 + cr2() * 12, z); if (c.userData.mat) c.userData.mat.opacity = .82;
      c.userData.base = c.position.clone(); c.userData.phase = cr2() * 6;
      cg.add(c);
    }
    scene.add(cg);
    W.clouds.set(r.key, cg);

    // families standing on the map
    r.families.forEach((sp, k) => {
      const [x, z] = r.spawn[k % r.spawn.length];
      // Map markers stay smaller than the rangers walking among them.
      const s = standee(sp, MAP_ANIMAL);
      s.position.set(x, r.height, z);
      s.userData = { species: sp, region: r.key, h: MAP_ANIMAL };
      const sh = blobShadow(1.5, .28); sh.position.set(x, r.height + .06, z);
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.8, 2.2, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.terra, transparent: true, opacity: .6, depthWrite: false }));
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
  const retima = {
    name: 'Retima Hippo Pool', biome: 'retima', families: ['hippopotamus'],
    survey: 'Check the Retima hippo pool',
  };
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), water);
  const rp = L[retima.name];
  pool.userData.retima = true;
  pool.scale.set(3.4, 1, 2.4); pool.position.set(rp[0], W.heightAt(...rp) + .12, rp[1]); scene.add(pool);
  const hippoHead = new THREE.Group();
  [[0, .35, 0, .9, .45, .7], [-.55, .75, -.25, .22, .22, .22], [.55, .75, -.25, .22, .22, .22]].forEach(([x, y, z, a, b2, c2]) => {
    const m = new THREE.Mesh(GEO.sphere, mat(0x8C7380)); m.position.set(x, y, z); m.scale.set(a, b2, c2); m.userData.retima = true; hippoHead.add(m);
  });
  hippoHead.position.copy(pool.position); hippoHead.scale.setScalar(1.6); scene.add(hippoHead);
  W.retima = { detail: retima, targets: [pool, hippoHead] };
  for (const [name, s] of [['Moru Kopjes', 2.6], ['Lobo', 2.8]]) {
    const k = kopje(s, name.length); const p = L[name]; k.position.set(p[0], W.heightAt(...p), p[1]); scene.add(k);
  }

  // ---- rivers on their real courses
  const widths = { Mara: 1.5, Grumeti: 1.3, Mbalageti: .9, Orangi: .9, Seronera: .8 };
  const under = mat(C.waterD), riv = mat(C.water, { roughness: .5 });
  // all river ribbons merged into two meshes (banks and water): two draw calls instead of ~180
  const banks = [], flows = [];
  for (const [name, lines] of Object.entries(map.rivers)) for (const l of lines) {
    banks.push(ribbon(l, widths[name] + .7, under, W.heightAt, .09).geometry);
    flows.push(ribbon(l, widths[name], riv, W.heightAt, .13).geometry);
  }
  for (const [list, m] of [[banks, under], [flows, riv]]) { const rm = new THREE.Mesh(mergeIndexed(list), m); rm.receiveShadow = true; scene.add(rm); }

  // ---- labels (HTML, projected each frame)
  const lab = (html, cls, x, z, y = null, extra = {}) => W.labels.push({ html, cls, pos: new THREE.Vector3(x, y ?? W.heightAt(x, z) + 3, z), ...extra });
  map.regions.forEach((r, i) => {
    const inner = scatter(r.poly, 80, rng(9 + i));
    const ax = inner.reduce((a, p) => a + p[0], 0) / inner.length, az = inner.reduce((a, p) => a + p[1], 0) / inner.length;
    lab('', 'region', ax, az, r.height + 12, { region: r.key, n: i + 1 });
  });
  const lm = (name, k, dz = -6) => { const p = L[k]; lab(name, 'mark', p[0], p[1] + dz, W.heightAt(...p) + 5); };
  lab(retima.name, 'mark', rp[0], rp[1] - 5, W.heightAt(...rp) + 5, { retima: true });
  lm('Seronera field camp', 'Seronera', 7); lm('Moru Kopjes', 'Moru Kopjes', 7); lm('Lobo Valley', 'Lobo', 8);
  lab('Ngorongoro Crater', 'mark', ccx, ccz + R + 5, ncaaTop + 4); lab('Olduvai Gorge', 'mark', ...(() => { const l = map.olduvai[0][Math.floor(map.olduvai[0].length / 2)]; return [l[0], l[1] - 6]; })(), ncaaTop + 4);
  lab('Lake Ndutu', 'mark', map.lakes['Lake Ndutu'][0][0] - 8, map.lakes['Lake Ndutu'][0][1] + 4, ncaaTop + 3);
  lab('Ngorongoro Conservation Area', 'mark', 72, 110, ncaaTop + 4);
  const rl = (name, l, f) => { const p = l[Math.floor((l.length - 1) * f)]; lab(name, 'river', p[0], p[1] - 3, W.heightAt(...p) + 2); };
  rl('Grumeti River', map.rivers.Grumeti.reduce((a, b) => b.length > a.length ? b : a), .35);
  rl('Mara River', map.rivers.Mara.reduce((a, b) => b.length > a.length ? b : a), .5);
  lab('KENYA', 'country', 70, -125, 1); lab('TANZANIA', 'country', -55, 125, 1); lab('Lake Victoria', 'river', -118, 30, 1);

  // ---- ranger
  const ranger = standee('ranger', MAP_RANGER, { center: [.5, .03] });
  ranger.scale.set(MAP_RANGER * 480 / 584, MAP_RANGER, 1);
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
      familyMarker = standee(art, MAP_ANIMAL);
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
        r.tileMat.color.copy(GREY).lerp(r.tileMat.userData.colour, k); r.lockU.value = k;
        const cg = W.clouds.get(r.key);
        cg.children.forEach(c => { c.scale.setScalar(Math.max(.001, 1 - k)); c.userData.mat.opacity = .82 * (1 - k); });
        cg.visible = k < .99;
      }
      W.clouds.get(r.key).children.forEach(c => { c.position.x = c.userData.base.x + Math.sin(t * .15 + c.userData.phase) * 3; c.position.y = c.userData.base.y + Math.sin(t * .4 + c.userData.phase) * .6; });
    }
    for (const a of W.animals) {
      const open = W.regions.find(r => r.key === a.region).open;
      a.sprite.visible = a.shadow.visible = a.ring.visible = open;
      const b = 1 + Math.sin(t * 2 + a.phase) * .02;
      a.sprite.scale.set(MAP_ANIMAL * (2 - b), MAP_ANIMAL * b, 1);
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
