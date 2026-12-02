// Soft, rounded 3D props in the African 2.5D style: plump forms, muted earth
// colours, no sharp edges. Shared by the world map and the region scenes.
import * as THREE from 'three';

export const C = {
  ochre: 0xD9AE64, ochreL: 0xE8C98C, ochreD: 0xB98A44, sage: 0x9FA676, sageL: 0xB9BE8E, sageD: 0x7C8558,
  terra: 0xB8734E, terraD: 0x8E5236, water: 0x8FA9B4, waterL: 0xB4C8CE, waterD: 0x6F8D9A,
  granite: 0xB7A795, graniteL: 0xD3C6B5, graniteD: 0x8E7E6E, bark: 0x7A5A44, barkD: 0x5A4030,
  cream: 0xF6E8CB, thatch: 0xD9B062, wall: 0xC98A5E, umber: 0x4E2A1A, land: 0xE2D2B2, ncaa: 0xCDBF8A,
};

const mats = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0, ...opts }));
  return mats.get(key);
}

const G = {
  sphere: new THREE.SphereGeometry(1, 20, 14),
  sphereLo: new THREE.SphereGeometry(1, 12, 8),
  cyl: new THREE.CylinderGeometry(.6, 1, 1, 10),
  cone: new THREE.ConeGeometry(1, 1, 8),
  tuft: new THREE.ConeGeometry(.07, .42, 5).translate(0, .21, 0),
};

function mesh(geo, m, { pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0], shadow = true } = {}) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(...pos); o.scale.set(...scale); o.rotation.set(...rot);
  o.castShadow = shadow; o.receiveShadow = true;
  return o;
}

export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Flat-topped cushion acacia with a petal fringe and bead dots (Tingatinga)
export function acacia(s = 1, seed = 1) {
  const r = rng(seed), g = new THREE.Group();
  const lean = (r() - .5) * .25;
  g.add(mesh(G.cyl, mat(C.bark), { pos: [0, .8 * s, 0], scale: [.11 * s, 1.6 * s, .11 * s], rot: [0, 0, lean] }));
  g.add(mesh(G.cyl, mat(C.bark), { pos: [-.35 * s, 1.5 * s, 0], scale: [.06 * s, .8 * s, .06 * s], rot: [0, 0, .8] }));
  g.add(mesh(G.cyl, mat(C.bark), { pos: [.4 * s, 1.45 * s, 0], scale: [.06 * s, .8 * s, .06 * s], rot: [0, 0, -.9] }));
  const top = 1.85 * s, w = (1.5 + r() * .4) * s;
  g.add(mesh(G.sphere, mat(C.sageD), { pos: [0, top - .08 * s, 0], scale: [w * .97, .2 * s, w * .78] }));
  g.add(mesh(G.sphere, mat(C.sage), { pos: [0, top, 0], scale: [w, .26 * s, w * .8] }));
  g.add(mesh(G.sphere, mat(C.sageL), { pos: [-.15 * s, top + .1 * s, -.05 * s], scale: [w * .78, .16 * s, w * .6], shadow: false }));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.add(mesh(G.cone, mat(C.sageD), { pos: [Math.cos(a) * w * .92, top - .2 * s, Math.sin(a) * w * .74], scale: [.13 * s, .3 * s, .13 * s], rot: [Math.PI, 0, 0], shadow: false }));
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.add(mesh(G.sphereLo, mat(C.cream), { pos: [Math.cos(a) * w * .66, top + .18 * s, Math.sin(a) * w * .52], scale: [.045 * s, .045 * s, .045 * s], shadow: false }));
  }
  return g;
}

// Kigelia: dense round canopy with hanging sausage fruit
export function sausageTree(s = 1, seed = 2) {
  const r = rng(seed), g = new THREE.Group();
  g.add(mesh(G.cyl, mat(C.bark), { pos: [0, 1.1 * s, 0], scale: [.28 * s, 2.2 * s, .28 * s] }));
  const blobs = [[-.7, 2.6, .1, .8, C.sageD], [.7, 2.6, -.1, .85, C.sageD], [0, 2.9, .3, .95, 0x8A9462], [-.3, 3.3, -.2, .75, C.sage], [.4, 3.35, .1, .7, C.sage], [0, 3.7, 0, .6, C.sageL]];
  for (const [x, y, z, rr, c] of blobs) g.add(mesh(G.sphere, mat(c), { pos: [x * s, y * s, z * s], scale: [rr * s, rr * .85 * s, rr * s] }));
  for (let i = 0; i < 9; i++) {
    const a = r() * Math.PI * 2, d = .6 + r() * .6, len = .4 + r() * .6;
    const x = Math.cos(a) * d * s, z = Math.sin(a) * d * s, y = 2.2 * s;
    g.add(mesh(G.cyl, mat(0x6A5A3A), { pos: [x, y - len * s / 2, z], scale: [.015 * s, len * s, .015 * s], shadow: false }));
    g.add(mesh(G.sphere, mat(0x9C7A4E), { pos: [x, y - len * s - .2 * s, z], scale: [.09 * s, .24 * s, .09 * s] }));
  }
  return g;
}

// Stacked granite boulders
export function kopje(s = 1, seed = 3) {
  const r = rng(seed), g = new THREE.Group();
  const stones = [[-1.2, .45, .2, 1, .6], [.1, .55, -.1, 1.2, .75], [1.25, .4, .3, .9, .55], [-.6, 1.25, 0, .75, .55], [.55, 1.35, .1, .85, .6], [0, 2, 0, .6, .45], [1.8, .25, -.6, .55, .35], [-1.9, .25, -.4, .5, .3]];
  for (const [x, y, z, rr, h] of stones) {
    const k = .85 + r() * .3, col = [C.granite, C.graniteL, 0xC2B4A2][Math.floor(r() * 3)];
    g.add(mesh(G.sphere, mat(col), { pos: [x * s, y * s, z * s], scale: [rr * k * s, h * k * s, rr * .9 * k * s], rot: [0, r() * 3, 0] }));
  }
  return g;
}

export function hill(s = 1, color = C.sage) {
  const g = new THREE.Group();
  g.add(mesh(G.sphere, mat(color), { pos: [0, 0, 0], scale: [s, s * .42, s * .9] }));
  return g;
}

// Instanced plump grass tufts in two tones
export function tufts(points, { s = 1, colors = [C.ochreD, C.ochreL] } = {}) {
  const g = new THREE.Group(), r = rng(7);
  colors.forEach((col, ci) => {
    const n = points.length * 3;
    const im = new THREE.InstancedMesh(G.tuft, mat(col), n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    let k = 0;
    for (const [x, y, z] of points) for (let j = 0; j < 3; j++) {
      e.set((r() - .5) * .9, r() * 6, (r() - .5) * .9 + (ci ? .25 : -.25));
      q.setFromEuler(e);
      const sc = s * (.7 + r() * .6);
      m4.compose(new THREE.Vector3(x + (r() - .5) * .25 * s, y, z + (r() - .5) * .25 * s), q, new THREE.Vector3(sc, sc * (1 + r() * .5), sc));
      im.setMatrixAt(k++, m4);
    }
    im.receiveShadow = true;
    g.add(im);
  });
  return g;
}

// Ranger outpost banda: painted mud wall, thatched cone, bead band, pennant
export function hut(s = 1) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(1.4, 1.5, 1.6, 24), mat(C.wall), { pos: [0, .8 * s, 0], scale: [s, s, s] }));
  g.add(mesh(new THREE.CylinderGeometry(1.43, 1.53, .3, 24), mat(C.terraD), { pos: [0, .55 * s, 0], scale: [s, s, s], shadow: false }));
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    g.add(mesh(G.sphereLo, mat(C.cream), { pos: [Math.cos(a) * 1.46 * s, 1.05 * s, Math.sin(a) * 1.46 * s], scale: [.06 * s, .06 * s, .06 * s], shadow: false }));
  }
  g.add(mesh(new THREE.ConeGeometry(2.1, 1.9, 24), mat(C.thatch), { pos: [0, 2.5 * s, 0], scale: [s, s, s] }));
  g.add(mesh(new THREE.TorusGeometry(1.45, .06, 6, 24), mat(0xA8803E), { pos: [0, 2.2 * s, 0], rot: [Math.PI / 2, 0, 0], scale: [s, s, s], shadow: false }));
  g.add(mesh(new THREE.BoxGeometry(.6, 1, .1), mat(0x4A3426), { pos: [0, .55 * s, 1.47 * s], scale: [s, s, s], shadow: false }));
  g.add(mesh(G.cyl, mat(C.barkD), { pos: [2.4 * s, 1.8 * s, .3 * s], scale: [.05 * s, 3.6 * s, .05 * s] }));
  const flag = mesh(new THREE.ConeGeometry(.35, 1.1, 3), mat(C.terra), { pos: [2.95 * s, 3.3 * s, .3 * s], rot: [0, 0, -Math.PI / 2], scale: [s, s, s] });
  flag.name = 'flag';
  g.add(flag);
  return g;
}

export function trough(s = 1) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(2.4, .7, 1, 1, 1, 1), mat(C.bark), { pos: [0, .35 * s, 0], scale: [s, s, s] }));
  const w = mesh(new THREE.BoxGeometry(2.1, .1, .75), mat(C.water, { roughness: .4 }), { pos: [0, .62 * s, 0], scale: [s, s, s], shadow: false });
  w.name = 'water';
  g.add(w);
  return g;
}

export function plot(s = 1) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(1.3, 1.4, .25, 20), mat(0x9C6A48), { pos: [0, .12 * s, 0], scale: [s, s, s * .8] }));
  const r = rng(11), pts = [];
  for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 1.05; pts.push([Math.cos(a) * d * s, .24 * s, Math.sin(a) * d * .8 * s]); }
  const grass = tufts(pts, { s: 1.6 * s, colors: [C.sage, C.sageL] });
  grass.name = 'grass';
  g.add(grass);
  return g;
}

export function cloud(s = 1, seed = 5) {
  const r = rng(seed), g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0xFFFBF2, roughness: 1, transparent: true, opacity: .94 });
  const blobs = [[-1.2, 0, 0, .9], [-.4, .35, .1, 1.2], [.6, .25, -.1, 1.05], [1.4, 0, .1, .75], [0, -.1, .4, 1]];
  for (const [x, y, z, rr] of blobs) {
    const k = .85 + r() * .3;
    const o = mesh(G.sphere, m, { pos: [x * s, y * s, z * s], scale: [rr * k * s, rr * .7 * k * s, rr * k * s], shadow: false });
    o.castShadow = true;
    g.add(o);
  }
  g.userData.mat = m;
  return g;
}

// Flat ribbon along a polyline (rivers, gorges, tracks). heightAt(x,z) lifts it onto the ground.
export function ribbon(points, width, material, heightAt = () => 0, lift = .06) {
  const pos = [], idx = [];
  for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i];
    const [ax, az] = points[Math.max(0, i - 1)], [bx, bz] = points[Math.min(points.length - 1, i + 1)];
    let dx = bx - ax, dz = bz - az; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const nx = -dz * width / 2, nz = dx * width / 2, y = heightAt(x, z) + lift;
    pos.push(x + nx, y, z + nz, x - nx, y, z - nz);
    if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.receiveShadow = true;
  return m;
}

// A sprite that stands on the ground: the art's ground line sits at the anchor.
const texCache = new Map();
const loader = new THREE.TextureLoader();
export function spriteTex(name) {
  if (!texCache.has(name)) {
    const t = loader.load(`assets/${name}.png`);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    texCache.set(name, t);
  }
  return texCache.get(name);
}
export function standee(name, height, { center = [.55, .1] } = {}) {
  const m = new THREE.SpriteMaterial({ map: spriteTex(name), transparent: true, alphaTest: .25, depthWrite: true });
  const sp = new THREE.Sprite(m);
  sp.center.set(...center);
  sp.scale.set(height, height, 1);
  sp.userData.h = height;
  return sp;
}

// Soft round contact shadow decal
let shadowTex;
export function blobShadow(r = 1, opacity = .3) {
  if (!shadowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(58,36,24,1)'); gr.addColorStop(1, 'rgba(58,36,24,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    shadowTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.scale.set(r * 2, r * .9, 1);
  return m;
}

export function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi) inside = !inside;
  }
  return inside;
}
