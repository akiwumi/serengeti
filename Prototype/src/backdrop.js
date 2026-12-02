// The 3D wallpaper behind every page outside the map. Each section is set in one of the
// reserve's regions, built from the same low-poly pieces as the map (props.js): rolling
// red-gold ground, acacias, kopjes, rivers and lakes, grass that moves in the wind, the
// region's animals out on the plain, drifting clouds and shafts of sunlight.
// It renders slowly (about 30 frames a second, lower pixel ratio) and stops when hidden.
import * as THREE from 'three';
import { acacia, sausageTree, kopje, rng } from './props.js?v=6';

const KIND_ENV = {
  today: 'seronera', menu: 'seronera', reserve: 'seronera', family: 'seronera', patrol: 'seronera', default: 'seronera',
  plan: 'moru', profile: 'moru', history: 'west', copatrol: 'west', report: 'south', settings: 'south', backup: 'south',
  weekly: 'lobo', store: 'lobo', wallet: 'lobo', stats: 'north', badges: 'north',
};

// Each region: sky, ground colours, water, vegetation counts and who is out on the plain.
const ENVS = {
  seronera: { top: 0x7FB3D6, horizon: 0xF7DDA6, fog: 0xF1D9A8, ground: 0xD7B066, lush: 0xA9A45E, far: 0xC4A06A,
    water: 'river', acacia: 22, sausage: 3, bush: 26, kopje: 1, euphorbia: 2, hills: 4, sun: [.55, .30, -1],
    animals: [['masai-giraffe', 5.2, 3], ['plains-zebra', 1.6, 6], ['elephant', 3.3, 2], ['blue-wildebeest', 1.5, 4]] },
  moru: { top: 0x86B4CF, horizon: 0xF5D9A0, fog: 0xEED4A2, ground: 0xD4A863, lush: 0xA79A58, far: 0xB79568,
    water: 'pool', acacia: 14, sausage: 0, bush: 22, kopje: 7, euphorbia: 6, hills: 6, sun: [-.5, .34, -1],
    animals: [['elephant', 3.3, 3], ['rhino', 1.8, 1], ['lion', 1.2, 2]] },
  south: { top: 0x8EC2DE, horizon: 0xF9E6B8, fog: 0xF4E2B6, ground: 0xC9B56E, lush: 0x9FAD62, far: 0xB8A877,
    water: 'lake', acacia: 6, sausage: 0, bush: 10, kopje: 0, euphorbia: 0, hills: 2, sun: [.2, .26, -1],
    animals: [['blue-wildebeest', 1.5, 14], ['plains-zebra', 1.6, 6], ['cheetah', 1.0, 1], ['ostrich', 2.2, 2]] },
  west: { top: 0x7DAFCF, horizon: 0xF2DCA4, fog: 0xE8D6A4, ground: 0xC0A660, lush: 0x8E9A52, far: 0x9C9463,
    water: 'river', acacia: 12, sausage: 10, bush: 34, kopje: 0, euphorbia: 1, hills: 3, sun: [-.6, .28, -1],
    animals: [['hippopotamus', 1.6, 3], ['elephant', 3.3, 2], ['vervet-monkey', .7, 2], ['warthog', .9, 2]] },
  lobo: { top: 0x7AA9CC, horizon: 0xF4D6A0, fog: 0xECD1A0, ground: 0xCFA45E, lush: 0x9E9654, far: 0xA98D62,
    water: 'none', acacia: 18, sausage: 2, bush: 24, kopje: 5, euphorbia: 4, hills: 9, sun: [.45, .36, -1],
    animals: [['elephant', 3.3, 4], ['masai-giraffe', 5.2, 2], ['springbok', 1.0, 3]] },
  north: { top: 0x82B6D4, horizon: 0xF6E0AE, fog: 0xF0DCAA, ground: 0xC6AE64, lush: 0x92A45A, far: 0xA49A66,
    water: 'wide', acacia: 16, sausage: 5, bush: 22, kopje: 0, euphorbia: 1, hills: 5, sun: [-.35, .3, -1],
    animals: [['blue-wildebeest', 1.5, 12], ['plains-zebra', 1.6, 5], ['masai-giraffe', 5.2, 2]] },
};

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let canvas, renderer, camera, clock, raf = 0, current = null, wanted = null, visible = false, lastFrame = 0, scrollY = 0;
let failed = false;
const built = new Map();
const textures = new Map();
const loader = new THREE.TextureLoader();

function riverX(z, env) {
  if (env.water === 'wide') return Math.sin(z * .045) * 9 - 6;
  return Math.sin(z * .06 + 1.2) * 7 - 3;
}
function waterDist(x, z, env) {
  if (env.water === 'river' || env.water === 'wide') return Math.abs(x - riverX(z, env)) - (env.water === 'wide' ? 4.5 : 2.2);
  if (env.water === 'lake') return Math.hypot(x + 6, (z + 48) * .55) - 20;
  if (env.water === 'pool') return Math.hypot(x - 7, z + 14) - 3.2;
  return 99;
}
function height(x, z, env) {
  const d = waterDist(x, z, env);
  let h = Math.sin(x * .11) * Math.cos(z * .09) * .9 + Math.sin(x * .031 + z * .027) * 1.6;
  // a low, broken ridge of hills along the horizon
  const far = Math.min(1, Math.max(0, (-z - 70) / 60));
  const ridge = 3 + Math.sin(x * .045 + 1) * 2.4 + Math.sin(x * .13) * 1.3 + Math.max(0, Math.sin(x * .021 - 2)) * 3;
  h += far * far * ridge * (.4 + env.hills / 9);
  if (d < 2) h -= (2 - d) * .55;
  return h;
}

// Merge a prop's many small meshes into one mesh per material, so a whole forest is a few draw calls.
function merge(groups) {
  const byMat = new Map();
  for (const g of groups) {
    g.updateMatrixWorld(true);
    g.traverse(o => {
      if (!o.isMesh) return;
      let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      geo.applyMatrix4(o.matrixWorld);
      if (!geo.attributes.normal) geo.computeVertexNormals();
      const key = o.material.color.getHex();
      if (!byMat.has(key)) byMat.set(key, []);
      byMat.get(key).push(geo);
    });
  }
  const out = new THREE.Group();
  for (const [color, geos] of byMat) {
    let n = 0;
    for (const g of geos) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    let o = 0;
    for (const g of geos) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; g.dispose(); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: false })));
  }
  return out;
}

function euphorbia(s, seed) {
  const r = rng(seed), g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x6F8A4A });
  const cyl = new THREE.CylinderGeometry(.12, .16, 1, 6);
  const trunk = new THREE.Mesh(cyl, new THREE.MeshStandardMaterial({ color: 0x7A5A44 }));
  trunk.scale.set(s, 1.4 * s, s); trunk.position.y = .7 * s; g.add(trunk);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + r(), d = (.35 + r() * .3) * s, h = (1 + r() * 1.2) * s;
    const arm = new THREE.Mesh(cyl, m); arm.scale.set(s * .8, h, s * .8);
    arm.position.set(Math.cos(a) * d, 1.4 * s + h / 2, Math.sin(a) * d); g.add(arm);
    const link = new THREE.Mesh(cyl, m); link.scale.set(s * .7, d * 1.6, s * .7);
    link.position.set(Math.cos(a) * d / 2, 1.4 * s, Math.sin(a) * d / 2); link.rotation.set(Math.sin(a) * 1.57, 0, -Math.cos(a) * 1.57); g.add(link);
  }
  return g;
}
function bush(s, seed, tone) {
  const r = rng(seed), g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: tone[i % tone.length] }));
    const rr = (.5 + r() * .5) * s;
    m.scale.set(rr, rr * .75, rr); m.position.set((r() - .5) * s * 1.3, rr * .55, (r() - .5) * s); g.add(m);
  }
  return g;
}

function glowTexture(stops) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const x = c.getContext('2d'), grd = x.createLinearGradient(0, 0, 0, 256);
  stops.forEach(([o, col]) => grd.addColorStop(o, col));
  x.fillStyle = grd; x.fillRect(0, 0, 64, 256);
  // soften the sides so each shaft is a feathered beam
  const side = x.createLinearGradient(0, 0, 64, 0);
  side.addColorStop(0, 'rgba(0,0,0,1)'); side.addColorStop(.5, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,1)');
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = side; x.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function sprite(name, h) {
  if (!textures.has(name)) {
    const entry = { waiting: [] };
    entry.tex = loader.load(`assets/${name}.png`, () => { entry.waiting.forEach(fn => fn()); entry.waiting = []; });
    entry.tex.colorSpace = THREE.SRGBColorSpace;
    textures.set(name, entry);
  }
  const entry = textures.get(name), map = entry.tex;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, alphaTest: .35, fog: true }));
  s.center.set(.5, 0);
  s.userData.flip = 1;
  const fit = () => { const img = map.image; if (img?.width) s.scale.set(s.userData.flip * h * img.width / img.height, h, 1); };
  s.userData.fit = fit;
  if (map.image?.width) fit(); else entry.waiting.push(fit);
  return s;
}

function build(key) {
  const env = ENVS[key];
  const r = rng(key.length * 97 + key.charCodeAt(0));
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(env.fog, 40, 220);
  const sunDir = new THREE.Vector3(...env.sun).normalize();

  // sky dome: horizon glow, blue overhead and a soft sun
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(env.top) }, horizon: { value: new THREE.Color(env.horizon) }, sun: { value: sunDir } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sun; varying vec3 vDir;
      void main(){ float h = clamp(vDir.y * 2.2, 0.0, 1.0); vec3 c = mix(horizon, top, pow(h, .7));
        float s = max(dot(vDir, sun), 0.0); c += vec3(1.0,.86,.6) * (pow(s, 28.0) * .22 + pow(s, 260.0) * .7) + vec3(1.0,.97,.9) * smoothstep(.9994,.9997,s);
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  sky.renderOrder = -10;
  scene.add(sky);

  scene.add(new THREE.HemisphereLight(0xFFF1D6, 0x9A6A3E, 1.15));
  const sunLight = new THREE.DirectionalLight(0xFFE2B0, 2.1);
  sunLight.position.copy(sunDir).multiplyScalar(50);
  scene.add(sunLight);

  // ground: rolling terrain coloured greener near water and paler in the distance
  const geo = new THREE.PlaneGeometry(320, 260, 110, 90).rotateX(-Math.PI / 2).translate(0, 0, -100);
  const p = geo.attributes.position, cols = [];
  const cg = new THREE.Color(env.ground), cl = new THREE.Color(env.lush), cf = new THREE.Color(env.far), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, height(x, z, env));
    const wet = Math.max(0, 1 - waterDist(x, z, env) / 7);
    const patch = (Math.sin(x * .21 + z * .13) * Math.sin(z * .17 - x * .07) + 1) / 2;
    tmp.copy(cg).lerp(cl, Math.min(1, wet * .9 + patch * .25)).lerp(cf, Math.min(1, Math.max(0, -z - 40) / 90));
    tmp.offsetHSL(0, 0, (r() - .5) * .03);
    cols.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  scene.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true })));

  // water
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x7FA8B8, roughness: .35, metalness: .1, emissive: 0x31566A, emissiveIntensity: .15 });
  if (env.water === 'river' || env.water === 'wide') {
    const pts = [], w = env.water === 'wide' ? 4.6 : 2.3;
    for (let z = 14; z > -190; z -= 2) pts.push(z);
    const pos = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const z0 = pts[i], z1 = pts[i + 1], x0 = riverX(z0, env), x1 = riverX(z1, env);
      pos.push(x0 - w, 0, z0, x0 + w, 0, z0, x1 - w, 0, z1, x0 + w, 0, z0, x1 + w, 0, z1, x1 - w, 0, z1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    for (let i = 0; i < g.attributes.position.count; i++) {
      const x = g.attributes.position.getX(i), z = g.attributes.position.getZ(i);
      g.attributes.position.setY(i, Math.min(height(riverX(z, env), z, { ...env, water: 'none' }) - .55, height(x, z, env) + .02) + .12);
    }
    g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, waterMat));
  } else if (env.water === 'lake' || env.water === 'pool') {
    const lake = env.water === 'lake';
    const m = new THREE.Mesh(new THREE.CircleGeometry(lake ? 20 : 3.4, 40).rotateX(-Math.PI / 2), waterMat);
    m.scale.set(1, 1, lake ? 1 / .55 : 1);
    m.position.set(lake ? -6 : 7, (lake ? -.35 : -.55), lake ? -48 : -14);
    scene.add(m);
  }

  // vegetation, kept clear of the water and of the near middle so the view stays open
  const props = [];
  const place = (min = -150, max = 6, clear = 2.5) => {
    for (let k = 0; k < 40; k++) {
      const z = min + r() * (max - min), spread = 14 + Math.max(0, -z) * .9;
      const x = (r() - .5) * 2 * spread;
      if (waterDist(x, z, env) < clear) continue;
      if (z > -6 && Math.abs(x) < 4) continue;
      return [x, height(x, z, env), z];
    }
    return null;
  };
  const put = (obj, at, s = 1) => { if (!at) return; obj.position.set(...at); obj.rotation.y = r() * 6.28; obj.scale.multiplyScalar(s); props.push(obj); };
  for (let i = 0; i < env.acacia; i++) put(acacia(1, i + 3), place(i % 3 ? -110 : -40, i % 3 ? -8 : -6), 1.5 + r() * 1.4);
  for (let i = 0; i < env.sausage; i++) {   // riverine trees hug the water
    const z = -10 - r() * 90, side = r() < .5 ? -1 : 1, x = (env.water === 'river' || env.water === 'wide') ? riverX(z, env) + side * (4 + r() * 4) : (r() - .5) * 40;
    put(sausageTree(1, i + 11), [x, height(x, z, env), z], 1.1 + r() * .6);
  }
  for (let i = 0; i < env.kopje; i++) put(kopje(1, i + 5), place(-120, -12, 4), 1.2 + r() * 1.8);
  for (let i = 0; i < env.euphorbia; i++) put(euphorbia(1, i + 9), place(-60, -6), 1.3 + r() * .8);
  for (let i = 0; i < env.bush; i++) put(bush(1, i + 21, [0x7C8558, 0x8E9A5C, 0x6B7A48]), place(-90, 8, 1.2), .6 + r() * .7);
  // termite mounds
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(.5, 1.6, 7), new THREE.MeshStandardMaterial({ color: 0xA8653C }));
    m.position.y = .8; const g = new THREE.Group(); g.add(m); put(g, place(-50, 2), .6 + r() * .8);
  }
  scene.add(merge(props));

  // grass tufts that sway in the wind
  const tuftGeo = new THREE.ConeGeometry(.035, .5, 3).translate(0, .25, 0);
  const tuftMat = new THREE.MeshStandardMaterial({ color: 0xD2A452, roughness: 1 });
  const wind = { value: 0 };
  tuftMat.onBeforeCompile = shader => {
    shader.uniforms.uTime = wind;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       vec4 wp = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
       float sway = sin(uTime * 1.6 + wp.x * .35 + wp.z * .22) * .5 + sin(uTime * 3.1 + wp.x) * .15;
       transformed.x += sway * position.y * .45; transformed.z += sway * position.y * .2;`);
  };
  const N = 900, tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, N), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const tint = new THREE.Color();
  let n = 0;
  for (let i = 0; i < N * 2 && n < N; i++) {
    const z = 2 - Math.pow(r(), 1.3) * 60, x = (r() - .5) * (16 + Math.max(0, -z) * 1.4);
    if (waterDist(x, z, env) < .4) continue;
    const s = .6 + r() * .8;
    e.set((r() - .5) * .5, r() * 6.28, (r() - .5) * .5); q.setFromEuler(e);
    m4.compose(new THREE.Vector3(x, height(x, z, env) - .05, z), q, new THREE.Vector3(s, s * (.8 + r() * .8), s));
    tufts.setMatrixAt(n, m4);
    tufts.setColorAt(n, tint.setHex([0xE2BE6E, 0xD6AC58, 0xC2B866, 0xEACB82][n % 4]));
    n++;
  }
  tufts.count = n;
  scene.add(tufts);

  // clouds
  const clouds = new THREE.Group();
  const puff = new THREE.IcosahedronGeometry(1, 2), cloudMat = new THREE.MeshStandardMaterial({ color: 0xFFFBF2, emissive: 0xFFF4DE, emissiveIntensity: .45, transparent: true, opacity: .92, fog: false });
  for (let i = 0; i < 9; i++) {
    const c = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const m = new THREE.Mesh(puff, cloudMat); const s = 5 + r() * 6;
      m.scale.set(s * 1.5, s * .55, s); m.position.set(k * 6 - 9 + r() * 3, r() * 2, r() * 3); c.add(m);
    }
    c.position.set((r() - .5) * 360, 95 + r() * 45, -200 - r() * 140);
    c.userData.speed = .4 + r() * .6;
    clouds.add(c);
  }
  scene.add(clouds);

  // shafts of sunlight: feathered beams fanning down from the sun; they brighten when the camera faces it
  const shaftTex = glowTexture([[0, 'rgba(255,236,190,.0)'], [.08, 'rgba(255,236,190,.85)'], [.55, 'rgba(255,226,170,.28)'], [1, 'rgba(255,226,170,0)']]);
  const shafts = new THREE.Group();
  const beamGeo = new THREE.PlaneGeometry(1, 1).translate(0, -.5, 0);
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, depthWrite: false, depthTest: false,
      blending: THREE.AdditiveBlending, fog: false, opacity: .0 }));
    const a = -.95 + i * .24 + (r() - .5) * .12;
    m.rotation.z = a; m.scale.set(14 + r() * 18, 260 + r() * 80, 1);
    m.userData = { base: .07 + r() * .08, phase: r() * 6.28, speed: .15 + r() * .2 };
    m.renderOrder = 5;
    shafts.add(m);
  }
  shafts.position.copy(sunDir).multiplyScalar(300);
  scene.add(shafts);

  // the region's animals out on the plain; herds wander slowly
  const animals = [];
  for (const [name, h, count] of env.animals) {
    const herdX = (r() - .5) * 30, herdZ = -16 - r() * 40;
    for (let i = 0; i < count; i++) {
      const s = sprite(name, h * (.9 + r() * .2));
      let x = herdX + (r() - .5) * (6 + count), z = herdZ + (r() - .5) * 10;
      if (waterDist(x, z, env) < 1 && name !== 'hippopotamus') x += 6;
      if (name === 'hippopotamus' && env.water !== 'none') { z = -14 - i * 6; x = riverX(z, env) + (r() - .5) * 2; }
      s.position.set(x, height(x, z, env) - .1, z);
      s.userData.walk = name === 'hippopotamus' ? 0 : (r() < .5 ? -1 : 1) * (.15 + r() * .25);
      s.userData.phase = r() * 6.28;
      s.userData.flip = s.userData.walk > 0 ? -1 : 1; s.userData.fit();
      animals.push(s); scene.add(s);
    }
  }
  return { scene, env, sunDir, shafts, clouds, animals, wind, sky };
}

function size() {
  if (!renderer) return;
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < .7 ? 62 : 50;
  camera.updateProjectionMatrix();
}

function init() {
  if (renderer || failed) return !failed;
  canvas = document.createElement('canvas');
  canvas.id = 'backdrop';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
  } catch (error) {
    failed = true; canvas.remove(); document.body.classList.add('no-backdrop'); return false;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  camera = new THREE.PerspectiveCamera(55, 1, .5, 900);   // near at .5: enough depth precision for rivers lying on the ground
  clock = new THREE.Clock();
  size();
  addEventListener('resize', size);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (visible) loop(); });
  document.addEventListener('scroll', e => {
    const el = e.target;
    if (el instanceof Element && (el.id === 'study-shell' || el.matches?.('.hb-b, .wp-b, .sp-b, .wp, .hb'))) scrollY = el.scrollTop;
  }, { capture: true, passive: true });
  return true;
}

const fwd = new THREE.Vector3(), look = new THREE.Vector3();
let enterT = 0;
function frame(now) {
  const s = current; if (!s) return;
  const t = clock.getElapsedTime(), still = reduce();
  const k = still ? 1 : Math.min(1, (t - enterT) / 1.6), ease = 1 - Math.pow(1 - k, 3);
  const drift = still ? 0 : t;
  const lift = Math.min(1, scrollY / 600);
  // the camera stands in the grass, drifts slowly and settles in when a page opens
  camera.position.set(Math.sin(drift * .045) * 2.2, 2.1 + lift * 2.2 + Math.sin(drift * .3) * .04, 11 + (1 - ease) * 4);
  const tall = camera.aspect < .7;
  look.set(Math.sin(drift * .035 + 1) * 4 + s.sunDir.x * 3, (tall ? -3.6 : 3.4) - lift * 2.4, -30);
  camera.lookAt(look);
  if (!still) {
    s.wind.value = t;
    for (const c of s.clouds.children) { c.position.x += c.userData.speed * .03; if (c.position.x > 180) c.position.x = -180; }
    for (const a of s.animals) {
      if (a.userData.walk) {
        a.position.x += a.userData.walk * .012;
        if (Math.abs(a.position.x) > 45) { a.userData.walk *= -1; a.userData.flip *= -1; a.userData.fit(); }
      }
      a.position.y += Math.sin(t * 2 + a.userData.phase) * .0015;
    }
  }
  // the shafts face the camera and brighten when it looks toward the sun
  camera.getWorldDirection(fwd);
  const facing = Math.max(0, fwd.dot(s.sunDir) + .25) / 1.25;
  s.shafts.lookAt(camera.position);
  for (const m of s.shafts.children) {
    const u = m.userData;
    m.material.opacity = (u.base + (still ? 0 : Math.sin(t * u.speed + u.phase) * .04)) * (.25 + facing * .9) * ease * (camera.aspect < .7 ? .55 : 1);
  }
  renderer.render(s.scene, camera);
}

function loop() {
  cancelAnimationFrame(raf);
  if (!visible || document.hidden) return;
  raf = requestAnimationFrame(now => {
    if (reduce()) { frame(now); return; }   // one still frame, redrawn on change
    if (now - lastFrame > 32) { lastFrame = now; frame(now); }
    loop();
  });
}
function stop() { cancelAnimationFrame(raf); raf = 0; }

/** Show the wallpaper for a section. layer: 'page' sits behind the study pages, 'panel' behind full-screen panels. */
export function showBackdrop(kind = 'default', layer = 'page') {
  wanted = KIND_ENV[kind] || KIND_ENV.default;
  if (!init()) return;
  if (canvas.dataset.layer !== layer) canvas.dataset.layer = layer;
  if (!document.body.classList.contains('has-backdrop')) document.body.classList.add('has-backdrop');
  if (!current || current.key !== wanted) {
    const key = wanted;
    const swap = () => {
      if (wanted !== key) return;
      if (!built.has(key)) built.set(key, { key, ...build(key) });
      current = built.get(key);
      enterT = clock.getElapsedTime();
      canvas.classList.remove('bd-out');
      frame(performance.now());
    };
    if (current && !reduce()) { canvas.classList.add('bd-out'); setTimeout(swap, 260); } else swap();
  }
  if (!visible) { visible = true; canvas.classList.add('bd-on'); loop(); }
}

export function hideBackdrop() {
  if (!canvas) return;
  visible = false;
  if (!visible && !canvas.classList.contains('bd-on')) return;
  canvas.classList.remove('bd-on');
  document.body.classList.remove('has-backdrop');
  stop();
}

/** Re-render once, e.g. after a scroll with reduced motion on. */
export function nudgeBackdrop() { if (visible && current && reduce()) frame(performance.now()); }
