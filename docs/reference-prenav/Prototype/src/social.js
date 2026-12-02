// Avatars that change with rank and achievements, and other rangers on the map.
// Other rangers here are simulated; the shape of FRIEND objects is what a live
// friends service would send (name, avatar, rank, badges, in-game position).
// Positions are places on the game map, never real-world locations.
import * as THREE from 'three';
import { mat, standee, blobShadow, pointInPoly, rng } from './props.js?v=2';

// Visible change per rank, from the design doc's rank table.
export const RANK_LOOK = [
  { ring: '#C9B79A', stars: 0, item: 'binoculars', look: 'Plain uniform and bush hat' },
  { ring: '#B8734E', stars: 1, item: 'radio', look: 'Shoulder flash and radio' },
  { ring: '#A8613E', stars: 2, item: 'bicycle', look: 'Rank stripe and a bicycle' },
  { ring: '#7C8558', stars: 3, item: 'vehicle', look: 'Hat badge and a Land Rover' },
  { ring: '#5E6E44', stars: 4, item: 'jacket', look: 'Field jacket and a second outpost' },
  { ring: '#C99A3A', stars: 5, item: 'plane', look: "Warden's insignia and an airstrip" },
  { ring: '#E8B04A', stars: 6, item: 'crest', look: 'Full dress uniform and headquarters' },
];

export const BADGES = {
  harvest: { name: 'First harvest', color: '#C49A4E' },
  snares3: { name: 'Snare sweeper', color: '#C0533A' },
  notes10: { name: 'Field notes ×10', color: '#7C8558' },
  promoted: { name: 'Promoted', color: '#E8B04A' },
  explorer: { name: 'Explorer', color: '#6F8D9A' },
};
export function badgesFor(st, rankIdx) {
  const b = [];
  if ((st.harvests || 0) > 0) b.push('harvest');
  if ((st.snares || 0) >= 3) b.push('snares3');
  if ((st.notes || 0) >= 10) b.push('notes10');
  if (rankIdx > 0) b.push('promoted');
  if ((st.visited || []).length >= 3) b.push('explorer');
  return b;
}

const ITEM_SVG = {
  binoculars: '<circle cx="8" cy="13" r="4" fill="#3A3A40"/><circle cx="16" cy="13" r="4" fill="#3A3A40"/><rect x="9" y="7" width="6" height="5" rx="1.5" fill="#55555E"/>',
  radio: '<rect x="7" y="7" width="10" height="13" rx="2" fill="#3A3A40"/><rect x="13" y="2" width="2" height="6" fill="#3A3A40"/><circle cx="12" cy="15" r="2" fill="#8FA9B4"/>',
  bicycle: '<circle cx="6.5" cy="15" r="4" fill="none" stroke="#3A3A40" stroke-width="2"/><circle cx="17.5" cy="15" r="4" fill="none" stroke="#3A3A40" stroke-width="2"/><path d="M6.5 15 L11 8 L17.5 15 M11 8 h4" stroke="#B8734E" stroke-width="2" fill="none"/>',
  vehicle: '<rect x="3" y="9" width="18" height="7" rx="2" fill="#7C8558"/><rect x="6" y="5" width="11" height="5" rx="1.5" fill="#9FA676"/><circle cx="7.5" cy="17" r="2.4" fill="#3A3A40"/><circle cx="16.5" cy="17" r="2.4" fill="#3A3A40"/>',
  jacket: '<path d="M6 6 L10 4 L12 7 L14 4 L18 6 L20 20 H4 Z" fill="#5E6E44"/><path d="M12 7 V20" stroke="#E8B04A" stroke-width="1.5"/>',
  plane: '<path d="M2 13 L22 11 L22 13 L2 15 Z M10 12 L6 4 H8 L14 12 M10 13 L6 21 H8 L14 13" fill="#6F8D9A"/>',
  crest: '<path d="M12 3 L14.5 9 L21 9 L16 13 L18 20 L12 16 L6 20 L8 13 L3 9 L9.5 9 Z" fill="#E8B04A"/>',
};

const MALE_SVG = (ring) => `<svg viewBox="0 0 64 64" width="100%" height="100%"><rect width="64" height="64" fill="#E9DCC4"/>
  <ellipse cx="32" cy="70" rx="24" ry="22" fill="#C8B58C"/><circle cx="32" cy="34" r="13" fill="#6B4630"/>
  <ellipse cx="32" cy="23" rx="20" ry="5" fill="#8C8A5E"/><path d="M20 23 Q32 6 44 23 Z" fill="#9C9A6A"/>
</svg>`;

// A ranger's picture: their profile photo if they have one, otherwise the ranger art.
// Either way it carries the rank ring, stars and item, so friends can read the rank.
export function portrait(avatar, rankIdx, size = 44, photo = null) {
  const look = RANK_LOOK[rankIdx] || RANK_LOOK[0];
  const inner = photo ? `<img src="${photo}" alt="" style="width:100%;height:100%;object-fit:cover;display:block">` : `<div style="width:100%;height:100%;background:#E9DCC4 url(assets/${avatar === 'male' ? 'ranger-male' : 'ranger'}.png) no-repeat;background-size:230%;background-position:50% 6%"></div>`;
  const stars = Array.from({ length: look.stars }, (_, i) => {
    const a = (-90 + (i - (look.stars - 1) / 2) * 26) * Math.PI / 180, r = size / 2 + 1;
    return `<span style="position:absolute;left:${size / 2 + Math.cos(a) * r - 5}px;top:${size / 2 + Math.sin(a) * r - 5}px;width:10px;height:10px;border-radius:50%;background:#E8B04A;border:1.5px solid #FFF8EC"></span>`;
  }).join('');
  return `<span style="position:relative;display:inline-block;width:${size}px;height:${size}px;flex:none">
    <span style="position:absolute;inset:0;border-radius:50%;overflow:hidden;border:3px solid ${look.ring};box-shadow:0 2px 0 rgba(58,36,24,.2)">${inner}</span>${stars}
    <span title="${look.look}" style="position:absolute;right:-6px;bottom:-4px;width:${size * .45}px;height:${size * .45}px;border-radius:50%;background:#FFF8EC;box-shadow:0 1px 0 rgba(58,36,24,.2);display:grid;place-items:center"><svg viewBox="0 0 24 24" width="${size * .32}" height="${size * .32}">${ITEM_SVG[look.item]}</svg></span></span>`;
}

export function badgeRow(keys) {
  return keys.map(k => `<span title="${BADGES[k].name}" style="display:inline-flex;align-items:center;gap:4px;background:#F4EADB;border-radius:999px;padding:2px 8px 2px 4px;font-size:12px;font-weight:600"><i style="width:12px;height:12px;border-radius:50%;background:${BADGES[k].color}"></i>${BADGES[k].name}</span>`).join(' ');
}

// Placeholder standee for the male ranger until the illustrators' art exists: no face is drawn.
let maleTex;
export function maleTexture() {
  if (maleTex) return maleTex;
  const c = document.createElement('canvas'); c.width = 240; c.height = 292;
  const x = c.getContext('2d');
  x.fillStyle = '#5E6A44'; x.beginPath(); x.roundRect(78, 150, 84, 120, 18); x.fill();          // trousers
  x.fillStyle = '#5A3A26'; x.fillRect(84, 268, 30, 18); x.fillRect(126, 268, 30, 18);           // boots
  x.fillStyle = '#C8B58C'; x.beginPath(); x.roundRect(66, 86, 108, 92, 26); x.fill();           // shirt
  x.fillStyle = '#6B4630'; x.beginPath(); x.roundRect(52, 96, 20, 70, 10); x.roundRect(168, 96, 20, 70, 10); x.fill();
  x.beginPath(); x.arc(120, 62, 30, 0, Math.PI * 2); x.fill();                                  // head, no features
  x.fillStyle = '#8C8A5E'; x.beginPath(); x.ellipse(120, 40, 50, 12, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#9C9A6A'; x.beginPath(); x.ellipse(120, 34, 30, 18, 0, Math.PI, 0); x.fill();
  maleTex = new THREE.CanvasTexture(c); maleTex.colorSpace = THREE.SRGBColorSpace;
  return maleTex;
}
export function rangerStandee(avatar, h = 10) {
  const s = standee(avatar === 'male' ? 'ranger-male' : 'ranger', h, { center: [.5, .03] });
  s.scale.set(h * 480 / 584, h, 1);
  return s;
}

// Land Rover that appears beside the ranger from Head Ranger up
export function vehicle(s = 1) {
  const g = new THREE.Group(), box = (w, h, d, c, p) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(...p); m.castShadow = m.receiveShadow = true; g.add(m); };
  box(4.4, 1.3, 2.2, 0x7C8558, [0, 1.1, 0]); g.children[0].name = 'paint'; box(2.6, 1, 2, 0x9FA676, [-.5, 2.2, 0]); box(2.4, .2, 2.1, 0x5A4030, [-.5, 2.8, 0]);
  box(.1, .6, 1.8, 0xB4C8CE, [.82, 2.2, 0]);
  for (const [x, z] of [[-1.4, 1.1], [1.4, 1.1], [-1.4, -1.1], [1.4, -1.1]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, .4, 14), mat(0x3A3A40)); w.rotation.x = Math.PI / 2; w.position.set(x, .55, z); w.castShadow = true; g.add(w);
  }
  g.scale.setScalar(s);
  return g;
}

const FRIEND_SEED = [
  { name: 'Amani', initial: 'K', avatar: 'male', rank: 3, region: 'west', st: { harvests: 9, snares: 6, notes: 22, visited: ['seronera', 'moru', 'south', 'west'] } },
  { name: 'Neema', initial: 'O', avatar: 'female', rank: 2, region: 'south', st: { harvests: 4, snares: 2, notes: 11, visited: ['seronera', 'moru', 'south'] } },
  { name: 'Baraka', initial: 'M', avatar: 'male', rank: 1, region: 'moru', st: { harvests: 2, snares: 3, notes: 4, visited: ['seronera', 'moru'] } },
  { name: 'Zuri', initial: 'N', avatar: 'female', rank: 5, region: 'north', st: { harvests: 30, snares: 14, notes: 60, visited: ['seronera', 'moru', 'south', 'west', 'lobo', 'north'] } },
  { name: 'Juma', initial: 'T', avatar: 'male', rank: 0, region: 'seronera', st: { harvests: 1, snares: 0, notes: 1, visited: ['seronera'] } },
  { name: 'Imani', initial: 'W', avatar: 'female', rank: 4, region: 'lobo', st: { harvests: 16, snares: 8, notes: 31, visited: ['seronera', 'moru', 'south', 'west', 'lobo'] } },
];
// Other rangers who aren't your friends yet. They appear in search only, never on your map,
// until they accept a friend request.
const DIRECTORY_SEED = [
  { name: 'Rehema', initial: 'S', avatar: 'female', rank: 2, region: 'seronera', st: { harvests: 5, snares: 2, notes: 9, visited: ['seronera', 'moru'] } },
  { name: 'Tumaini', initial: 'L', avatar: 'male', rank: 1, region: 'moru', st: { harvests: 2, snares: 1, notes: 3, visited: ['seronera', 'moru'] } },
  { name: 'Asha', initial: 'B', avatar: 'female', rank: 3, region: 'west', st: { harvests: 12, snares: 5, notes: 20, visited: ['seronera', 'moru', 'south', 'west'] } },
  { name: 'Kito', initial: 'R', avatar: 'male', rank: 0, region: 'seronera', st: { harvests: 0, snares: 0, notes: 1, visited: ['seronera'] } },
  { name: 'Juma', initial: 'H', avatar: 'male', rank: 2, region: 'south', st: { harvests: 6, snares: 3, notes: 8, visited: ['seronera', 'moru', 'south'] } },
  { name: 'Nia', initial: 'J', avatar: 'female', rank: 4, region: 'lobo', st: { harvests: 18, snares: 9, notes: 34, visited: ['seronera', 'moru', 'south', 'west', 'lobo'] } },
];
export const DEFAULT_FRIENDS = FRIEND_SEED.map(f => f.id || f.name);
const ACTIVITY = ['on foot patrol', 'checking the water', 'feeding a family', 'clearing snares', 'writing field notes', 'watching the herds'];

// Anyone can use their own name. When a friend's name matches yours or another
// friend's, they are shown with their surname initial ("Juma T.") so people stay distinct.
export function displayName(f, all, myName = '') {
  const n = f.name.trim().toLowerCase();
  const clash = (myName && myName.trim().toLowerCase() === n) || all.some(o => o !== f && o.name.trim().toLowerCase() === n);
  return clash && f.initial ? `${f.name} ${f.initial}.` : f.name;
}

export function makeFriends(W) {
  const r = rng(77), list = [];
  for (const f0 of [...FRIEND_SEED, ...DIRECTORY_SEED]) {
    const f = { ...f0, id: f0.id || (DIRECTORY_SEED.includes(f0) ? `${f0.name}-${f0.initial}` : f0.name) };
    const reg = W.regions.find(x => x.key === f.region);
    const pick = () => { const xs = reg.poly.map(p => p[0]), zs = reg.poly.map(p => p[1]); for (let k = 0; k < 200; k++) { const x = Math.min(...xs) + r() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + r() * (Math.max(...zs) - Math.min(...zs)); if (pointInPoly(x, z, reg.poly)) return new THREE.Vector3(x, 0, z); } return new THREE.Vector3(); };
    const sprite = rangerStandee(f.avatar, 5.5);
    const shadow = blobShadow(1.5, .28);
    W.scene.add(sprite, shadow);
    let car = null;
    if (f.rank >= 3) { car = vehicle(.6); W.scene.add(car); }
    const F = { ...f, badges: badgesFor(f.st, f.rank), pos: pick(), target: pick(), wait: r() * 4, sprite, shadow, car, regionName: reg.name, activity: ACTIVITY[Math.floor(r() * ACTIVITY.length)], pick };
    sprite.userData = { kind: 'friend', ref: F };
    list.push(F);
  }
  return list;
}

export function updateFriends(list, W, dt, t) {
  for (const F of list) {
    const d = new THREE.Vector3().subVectors(F.target, F.pos); d.y = 0;
    if (d.length() < .5) { if ((F.wait -= dt) <= 0) { F.target = F.pick(); F.wait = 4 + Math.random() * 8; F.activity = ACTIVITY[Math.floor(Math.random() * ACTIVITY.length)]; } }
    else F.pos.addScaledVector(d.normalize(), Math.min(d.length(), dt * (F.car ? 9 : 5)));
    F.pos.y = W.heightAt(F.pos.x, F.pos.z);
    const moving = d.length() >= .5;
    F.sprite.position.set(F.pos.x, F.pos.y + (moving ? Math.abs(Math.sin(t * 9 + F.name.length)) * .25 : 0), F.pos.z);
    F.shadow.position.set(F.pos.x, F.pos.y + .07, F.pos.z);
    if (F.car) { F.car.position.set(F.pos.x + 3, F.pos.y, F.pos.z + 1); F.car.rotation.y = Math.atan2(-d.z, d.x || 1e-3) * .0; }
  }
}
