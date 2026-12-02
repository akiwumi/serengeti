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

// ---------------------------------------------------------------- flora
// Instanced vegetation for the map and the regions. Each kind is one merged geometry
// with baked vertex colours, drawn as one InstancedMesh with a per-instance tint, so a
// whole landscape of trees, grass, reeds and rocks costs a dozen draw calls.
// The material sways in the wind (aSway per vertex) and can fade to grey (map locks).
export const WIND = { value: 0 };
const LOCK_GREY = new THREE.Color(0xC9C0B2);
export function floraMaterial({ lock = null, doubleSide = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: doubleSide ? THREE.DoubleSide : THREE.FrontSide });
  const lockU = lock || { value: 1 };
  m.userData.lock = lockU;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = WIND; sh.uniforms.uLock = lockU; sh.uniforms.uGrey = { value: LOCK_GREY };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSway;\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec2 wp = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
#else
  vec2 wp = vec2(0.0);
#endif
  transformed.x += (sin(uWind * 1.6 + wp.x * .31 + wp.y * .17) + .35 * sin(uWind * 3.3 + wp.x * .9 - wp.y * .4)) * aSway;
  transformed.z += sin(uWind * 1.2 + wp.x * .13 - wp.y * .29 + 1.7) * aSway * .6;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLock;\nuniform vec3 uGrey;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = mix(uGrey, diffuseColor.rgb, uLock);')
      // blades keep their up-facing normal on both sides, so the back of a blade isn't dark
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n  normal = normalize(vNormal);\n#endif');
  };
  m.customProgramCacheKey = () => 'flora' + (doubleSide ? 'D' : 'F');
  return m;
}

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _eu = new THREE.Euler(), _sv = new THREE.Vector3(), _pv = new THREE.Vector3();
// one coloured part of a merged plant: geometry, colour (hex or [bottom, top]), placement, sway
function part(geo, color, { pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0], sway = 0, up = false } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  _eu.set(...rot); _q.setFromEuler(_eu); _m4.compose(_pv.set(...pos), _q, _sv.set(...scale)); g.applyMatrix4(_m4);
  const pa = g.attributes.position, n = pa.count, col = new Float32Array(n * 3), sw = new Float32Array(n);
  const ca = new THREE.Color(Array.isArray(color) ? color[0] : color), cb = new THREE.Color(Array.isArray(color) ? color[1] : color), cc = new THREE.Color();
  g.computeBoundingBox(); const y0 = g.boundingBox.min.y, yh = Math.max(1e-3, g.boundingBox.max.y - y0);
  for (let i = 0; i < n; i++) {
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
    cc.copy(ca).lerp(cb, (y - y0) / yh); col.set([cc.r, cc.g, cc.b], i * 3);
    sw[i] = typeof sway === 'function' ? sway(x, y, z) : sway;
  }
  if (up) { const na = g.attributes.normal; for (let i = 0; i < n; i++) na.setXYZ(i, 0, 1, 0); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSway', new THREE.BufferAttribute(sw, 1));
  return g;
}
function merge(parts) {
  const names = [['position', 3], ['normal', 3], ['color', 3], ['aSway', 1]];
  const out = new THREE.BufferGeometry();
  for (const [nm, size] of names) {
    const a = new Float32Array(parts.reduce((s, p) => s + p.attributes.position.count, 0) * size); let o = 0;
    for (const p of parts) { a.set(p.attributes[nm].array, o); o += p.attributes[nm].array.length; }
    out.setAttribute(nm, new THREE.BufferAttribute(a, size));
  }
  out.computeBoundingSphere();
  return out;
}
// thin grass or reed blades: a triangle each, normals up so they light like the ground
function blades(n, { h = 1, hv = .4, w = .09, lean = .35, spread = .25, base, tip, seed = 1, sway = .14 }) {
  const r = rng(seed), pos = [], col = [], sw = [], nor = [], cb = new THREE.Color(base), ct = new THREE.Color(tip);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = r() * spread, x = Math.cos(a) * d, z = Math.sin(a) * d, hh = h * (1 - hv / 2 + r() * hv);
    const la = a + (r() - .5), l = lean * (.4 + r() * .6) * hh, px = Math.cos(la + Math.PI / 2) * w / 2, pz = Math.sin(la + Math.PI / 2) * w / 2;
    pos.push(x - px, 0, z - pz, x + px, 0, z + pz, x + Math.cos(la) * l, hh, z + Math.sin(la) * l);
    col.push(cb.r, cb.g, cb.b, cb.r, cb.g, cb.b, ct.r, ct.g, ct.b);
    sw.push(0, 0, sway * hh);
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(sw, 1));
  return g;
}

const FG = {};
// primitives: full detail for the regions, a coarser set for the map where a tree is a few pixels
const PRIM = {
  hi: { sph: [10, 7], cyl: 6, cone: 5, fringe: true },
  lo: { sph: [7, 5], cyl: 4, cone: 4, fringe: false },
};
let prim, primKey;
function usePrim(key) {
  const d = PRIM[key], c = FG['_' + key] || (FG['_' + key] = {
    sph: new THREE.SphereGeometry(1, ...d.sph), ico: new THREE.IcosahedronGeometry(1, 0), cyl: new THREE.CylinderGeometry(.6, 1, 1, d.cyl),
    cone: new THREE.ConeGeometry(1, 1, d.cone), coneOpen: new THREE.ConeGeometry(1, 1, d.cone, 1, true), fringe: d.fringe,
  });
  prim = c; primKey = key;
}
usePrim('hi');
const canopySway = (k) => (x, y) => k * Math.max(0, y - 1) * .35;
const BUILD = {
  // flat-topped umbrella acacia (Acacia tortilis), the classic savanna silhouette
  umbrella() {
    const p = [], sw = canopySway(.05);
    p.push(part(prim.cyl, C.bark, { pos: [0, .95, 0], scale: [.13, 1.9, .13], rot: [0, 0, .05] }));
    p.push(part(prim.cyl, C.bark, { pos: [-.38, 1.55, 0], scale: [.06, .85, .06], rot: [0, 0, .85] }));
    p.push(part(prim.cyl, C.bark, { pos: [.42, 1.5, .05], scale: [.06, .85, .06], rot: [0, 0, -.9] }));
    p.push(part(prim.sph, C.sageD, { pos: [0, 1.95, 0], scale: [1.6, .24, 1.28], sway: sw }));
    p.push(part(prim.sph, C.sage, { pos: [0, 2.1, 0], scale: [1.52, .26, 1.24], sway: sw }));
    p.push(part(prim.sph, C.sageL, { pos: [-.2, 2.22, -.08], scale: [1.15, .15, .9], sway: sw }));
    if (prim.fringe) for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; p.push(part(prim.coneOpen, C.sageD, { pos: [Math.cos(a) * 1.42, 1.8, Math.sin(a) * 1.13], scale: [.16, .34, .16], rot: [Math.PI, 0, 0], sway: .04 })); }
    return merge(p);
  },
  // an old, wind-shaped acacia with two canopy tiers off a leaning trunk
  tiered() {
    const p = [], sw = canopySway(.05);
    p.push(part(prim.cyl, C.barkD, { pos: [.15, 1.2, 0], scale: [.14, 2.4, .14], rot: [0, 0, -.12] }));
    p.push(part(prim.cyl, C.bark, { pos: [-.45, 1.35, .1], scale: [.07, 1.1, .07], rot: [0, 0, .7] }));
    p.push(part(prim.sph, C.sageD, { pos: [-.85, 1.75, .1], scale: [.95, .18, .8], sway: sw }));
    p.push(part(prim.sph, C.sage, { pos: [-.85, 1.86, .1], scale: [.9, .17, .76], sway: sw }));
    p.push(part(prim.sph, C.sageD, { pos: [.35, 2.45, 0], scale: [1.75, .22, 1.35], sway: sw }));
    p.push(part(prim.sph, C.sage, { pos: [.35, 2.6, 0], scale: [1.66, .24, 1.3], sway: sw }));
    p.push(part(prim.sph, C.sageL, { pos: [.2, 2.72, -.1], scale: [1.2, .13, .9], sway: sw }));
    return merge(p);
  },
  // whistling thorn: a low multi-stemmed shrub studded with dark ant galls
  thorn() {
    const p = [], r = rng(41), sw = canopySway(.06);
    for (let k = 0; k < 3; k++) p.push(part(prim.cyl, C.barkD, { pos: [(k - 1) * .12, .45, 0], scale: [.04, .9, .04], rot: [0, 0, (k - 1) * .3] }));
    [[-.3, 1, 0, .6], [.3, 1.05, .1, .55], [0, 1.3, -.1, .5]].forEach(([x, y, z, s]) => p.push(part(prim.sph, 0x6F7A55, { pos: [x, y, z], scale: [s, s * .7, s], sway: sw })));
    for (let k = 0; k < 9; k++) { const a = r() * Math.PI * 2, e = .2 + r() * .6; p.push(part(prim.ico, 0x3A2A22, { pos: [Math.cos(a) * .62 * Math.cos(e), 1.05 + Math.sin(e) * .4, Math.sin(a) * .6 * Math.cos(e)], scale: [.07, .07, .07], sway: sw })); }
    return merge(p);
  },
  // a rounded shrub, tinted per instance
  bush() {
    const p = [];
    [[0, .45, 0, .75, 0xFFFFFF], [-.55, .35, .2, .55, 0xE4E8D8], [.5, .32, -.15, .6, 0xF2F4EA], [.1, .75, .1, .5, 0xFFFFF4]].forEach(([x, y, z, s, c]) => p.push(part(prim.sph, c, { pos: [x, y, z], scale: [s, s * .78, s], sway: (xx, yy) => yy * .02 })));
    return merge(p);
  },
  // candelabra euphorbia: a stout trunk and upturned succulent arms
  euphorbia() {
    const p = [], g = 0x7E9A5A, gd = 0x667E48;
    p.push(part(prim.cyl, 0x8A7A5A, { pos: [0, .8, 0], scale: [.16, 1.6, .16] }));
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * Math.PI * 2 + .3, d = .35 + (k % 3) * .12, hh = .9 + (k % 2) * .35;
      p.push(part(prim.cyl, gd, { pos: [Math.cos(a) * d / 2, 1.65, Math.sin(a) * d / 2], scale: [.07, d + .1, .07], rot: [Math.sin(a) * 1.3, 0, -Math.cos(a) * 1.3] }));
      p.push(part(prim.cyl, g, { pos: [Math.cos(a) * d, 1.7 + hh / 2, Math.sin(a) * d], scale: [.09, hh, .09] }));
      p.push(part(prim.sph, g, { pos: [Math.cos(a) * d, 1.7 + hh, Math.sin(a) * d], scale: [.08, .1, .08] }));
    }
    p.push(part(prim.cyl, g, { pos: [0, 2.4, 0], scale: [.1, 1.4, .1] }));
    return merge(p);
  },
  // yellow fever tree (Vachellia xanthophloea) by water: lime trunk, airy layered crown
  fever() {
    const p = [], bark = 0xC9C27A, sw = canopySway(.04);
    p.push(part(prim.cyl, bark, { pos: [0, 1.6, 0], scale: [.13, 3.2, .13] }));
    p.push(part(prim.cyl, bark, { pos: [-.5, 2.7, 0], scale: [.06, 1.3, .06], rot: [0, 0, .6] }));
    p.push(part(prim.cyl, bark, { pos: [.5, 3, .1], scale: [.06, 1.2, .06], rot: [0, 0, -.55] }));
    [[-.9, 3.2, 0, 1.0], [.8, 3.55, .1, 1.05], [0, 3.9, -.1, 1.2]].forEach(([x, y, z, s]) => {
      p.push(part(prim.sph, 0x9DA866, { pos: [x, y, z], scale: [s, .2, s * .85], sway: sw }));
      p.push(part(prim.sph, 0xB9C27C, { pos: [x - .1, y + .1, z], scale: [s * .8, .14, s * .7], sway: sw }));
    });
    return merge(p);
  },
  // dense riverine tree (fig, mahogany) for gallery forest
  riverine() {
    const p = [], sw = canopySway(.03);
    p.push(part(prim.cyl, C.barkD, { pos: [0, 1.1, 0], scale: [.3, 2.2, .3] }));
    [[-.8, 2.7, .1, 1.1, 0x5F7044], [.8, 2.6, -.1, 1.15, 0x66784A], [0, 3.1, .3, 1.3, 0x6E7F4E], [-.3, 3.7, -.2, .95, 0x7C8A58], [.45, 3.75, .1, .85, 0x87955E]].forEach(([x, y, z, s, c]) =>
      p.push(part(prim.sph, c, { pos: [x, y, z], scale: [s, s * .82, s], sway: sw })));
    return merge(p);
  },
  // tall golden grass clump (red oat grass), tinted per instance
  grass() { return blades(12, { h: 1.15, w: .11, base: 0xA8935C, tip: 0xFFFFFF, seed: 5, spread: .22, sway: .16 }); },
  // reeds and sedges at the water's edge
  reeds() { return blades(12, { h: 2.1, hv: .5, w: .08, lean: .18, spread: .45, base: 0x6E7E46, tip: 0xC9B27A, seed: 9, sway: .12 }); },
  // the plump three-cone grass tuft of the original look, tinted per instance
  tuft() {
    const p = [];
    [[-.06, -.28], [.07, .3], [0, 0]].forEach(([x, lean], k) => p.push(part(prim.coneOpen, [0xD8D8D8, 0xFFFFFF], { pos: [x, .46, (k - 1) * .05], scale: [.16, .92, .16], rot: [(k - 1) * .25, 0, lean], sway: (xx, y) => Math.max(0, y) * .1 })));
    return merge(p);
  },
  // termite mound: a lumpy red-earth spire with a buttress
  mound() {
    const p = [], c = 0xB27650;
    p.push(part(prim.sph, [0x9C6444, c], { pos: [0, .2, 0], scale: [.95, .5, .85] }));
    p.push(part(prim.cone, [0xA86C48, 0xC08A62], { pos: [0, 1.2, 0], scale: [.55, 2.2, .5] }));
    p.push(part(prim.cone, [0xA86C48, 0xC08A62], { pos: [.4, .85, .15], scale: [.3, 1.4, .3], rot: [0, 0, -.12] }));
    p.push(part(prim.cone, c, { pos: [-.3, .7, -.2], scale: [.25, 1.1, .25], rot: [.1, 0, .15] }));
    return merge(p);
  },
  // a scatter of small blooms, tinted per instance
  flowers() {
    const p = [], r = rng(17);
    for (let k = 0; k < 7; k++) { const a = r() * Math.PI * 2, d = r() * .55, y = .18 + r() * .18; p.push(part(prim.ico, 0xFFFFFF, { pos: [Math.cos(a) * d, y, Math.sin(a) * d], scale: [.09, .07, .09], sway: y * .1 })); }
    for (let k = 0; k < 3; k++) { const a = r() * Math.PI * 2, d = r() * .4; p.push(part(prim.ico, 0x9FA66E, { pos: [Math.cos(a) * d, .05, Math.sin(a) * d], scale: [.16, .06, .16] })); }
    return merge(p);
  },
  // one weathered granite boulder; kopjes are stacks of these
  boulder() {
    const g = primKey === 'lo' ? new THREE.SphereGeometry(1, 7, 5) : new THREE.SphereGeometry(1, 11, 8), pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
      const k = 1 + .09 * Math.sin(x * 3.1 + 1) * Math.sin(y * 2.7 + .5) + .06 * Math.sin(z * 4.3 + y * 2) - (y < -.4 ? (-.4 - y) * .5 : 0);
      pa.setXYZ(i, x * k, y * k, z * k);
    }
    g.computeVertexNormals();
    return merge([part(g, 0xFFFFFF)]);
  },
  hill() { return merge([part(prim.sph, 0xFFFFFF)]); },
  dot() { return merge([part(prim.ico, 0xFFFFFF)]); },
  patch() { return merge([part(new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2), 0xFFFFFF, { up: true })]); },
};
export function floraGeo(kind, detail = 'hi') {
  const id = kind + ':' + detail;
  if (!FG[id]) { usePrim(detail); FG[id] = BUILD[kind](); usePrim('hi'); }
  return FG[id];
}
const BLADES = new Set(['grass', 'reeds']);
const FLAT = new Set(['patch']);
const CASTS = new Set(['umbrella', 'tiered', 'thorn', 'bush', 'euphorbia', 'fever', 'riverine', 'mound', 'boulder', 'hill']);

// Collects instances by kind, then builds one InstancedMesh per kind.
export class Flora {
  // detail: 'hi' for the regions, 'lo' for the map. casts: kinds that cast shadows (default: trees, rocks, mounds)
  constructor({ lock = null, detail = 'hi', casts = CASTS } = {}) { this.lists = new Map(); this.lock = lock || { value: 1 }; this.meshes = []; this.detail = detail; this.casts = casts; }
  add(kind, x, y, z, { s = 1, sx = s, sy = s, sz = s, rot = 0, tilt = 0, tint = 0xFFFFFF } = {}) {
    if (!this.lists.has(kind)) this.lists.set(kind, []);
    this.lists.get(kind).push([x, y, z, sx, sy, sz, rot, tilt, tint]);
  }
  count(kind) { return this.lists.get(kind)?.length || 0; }
  build(parent, { shadows = true } = {}) {
    const solid = floraMaterial({ lock: this.lock }), thin = floraMaterial({ lock: this.lock, doubleSide: true });
    // Ground patches are flat paint lying on the land, and they overlap each other at the same height.
    // Drawn as solid surfaces they fight over depth with the land and with each other, which breaks the
    // ground into flickering blocks. So they test depth (trees and animals still hide them) but never
    // write it, sit just in front of the land, and draw after it in a fixed order: one always wins.
    const flat = floraMaterial({ lock: this.lock });
    Object.assign(flat, { depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color();
    for (const [kind, list] of this.lists) {
      const im = new THREE.InstancedMesh(floraGeo(kind, this.detail), BLADES.has(kind) ? thin : FLAT.has(kind) ? flat : solid, list.length);
      list.forEach(([x, y, z, sx, sy, sz, rot, tilt, tint], i) => {
        e.set(tilt, rot, tilt * .6); q.setFromEuler(e); m4.compose(p.set(x, y, z), q, sc.set(sx, sy, sz)); im.setMatrixAt(i, m4);
        im.setColorAt(i, typeof tint === 'number' ? c.setHex(tint) : c.copy(tint));
      });
      im.castShadow = shadows && this.casts.has(kind); im.receiveShadow = !BLADES.has(kind);
      im.computeBoundingSphere();
      im.userData.flora = kind;
      if (FLAT.has(kind)) { im.renderOrder = 1; im.receiveShadow = true; im.castShadow = false; }
      parent.add(im); this.meshes.push(im);
    }
    this.mats = [solid, thin, flat];
    return this.meshes;
  }
}

// A kopje as instanced granite: a ring of boulders with a few stacked on top.
export const GRANITE = [C.granite, C.graniteL, 0xC2B4A2, 0xA89886];
export function kopjeStones(fl, x, y, z, s, rand, { ring = 3 + Math.floor(rand() * 3), stack = 1 + Math.floor(rand() * 2), heightAt = null } = {}) {
  const pick = () => GRANITE[Math.floor(rand() * GRANITE.length)];
  for (let k = 0; k < ring; k++) {
    const a = k / ring * Math.PI * 2 + rand(), d = (.6 + rand() * .5) * s, r = (.55 + rand() * .45) * s, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    fl.add('boulder', px, (heightAt ? heightAt(px, pz) : y) + r * .25, pz, { sx: r, sy: r * (.6 + rand() * .3), sz: r * .9, rot: rand() * 6, tint: pick() });
  }
  for (let k = 0; k < stack; k++) {
    const r = (.45 + rand() * .3) * s;
    fl.add('boulder', x + (rand() - .5) * s * .5, y + s * (.75 + k * .55), z + (rand() - .5) * s * .5, { sx: r, sy: r * .7, sz: r * .85, rot: rand() * 6, tint: pick() });
  }
}
