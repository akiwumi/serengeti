// Serengeti prototype: focus timer and study planner, set in a 3D Serengeti.
// The world map and the region landscapes are fully navigable in 3D (pan, pinch,
// twist, tilt). Friends on the map, friend chat, weather and time of day.
import * as THREE from 'three';
import { buildWorld } from './world.js?v=2';
import { buildRegion, NAMES } from './scene.js?v=2';
import { S, set, onChange, rankIndex, isOpen, regionLock, RANKS } from './state.js?v=2';
import { portrait, badgeRow, RANK_LOOK, rangerStandee, vehicle, makeFriends, updateFriends, displayName, DEFAULT_FRIENDS } from './social.js?v=2';
import { initHub, ask } from './hub.js?v=2';
import { F, openPanel, activeTimer } from './focus.js?v=2';
import { CameraRig } from './rig.js?v=2';
import { Sky, WEATHER_NAMES, TIME_NAMES } from './sky.js?v=2';
import { badgeLevels, progressToNext, TIER, TIER_COL } from './achievements.js?v=2';
import { native } from './native.js?v=2';
import { initShop, openShop, equipped } from './shop.js?v=2';

const $ = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const map = await (await fetch('data/map.json')).json();
const demo = Q.has('demo');

// ---------------------------------------------------------------- renderer
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: Q.has('shot') });
// Phones get cheaper shadows, and the resolution adapts so the map stays smooth (see frame())
const TOUCH = matchMedia('(pointer: coarse)').matches;
let pixelRatio = Math.min(devicePixelRatio, TOUCH ? 1.25 : 2);
renderer.setPixelRatio(pixelRatio);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = TOUCH ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const camera = new THREE.PerspectiveCamera(30, 1, .5, 4000);
let W_ = innerWidth, H_ = innerHeight;
function resize() { W_ = innerWidth; H_ = innerHeight; renderer.setSize(W_, H_, false); camera.aspect = W_ / H_; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const world = buildWorld(map);
const mapSky = new Sky(world.scene, { radius: 1800, cloudHeight: 46, cloudSpread: 230, cloudScale: 5.5, rainArea: 260, rainHeight: 90, dropLen: 3.2, fogNear: 420, fogFar: 1700, shadowSpan: 175 });
const friends = demo ? makeFriends(world) : [];
let mode = 'map', region = null, hub = null, titleT = 0, sceneTransition;
friends.forEach((f, i) => { f.focusLeft = [0, 14 * 60, 0, 22 * 60, 0, 7 * 60][i] || 0; });
let myTimer = { T: null, left: 0 };

// ---------------------------------------------------------------- your ranger
const me = world.ranger;
if (S.ranger) me.pos.set(S.ranger[0], 0, S.ranger[1]);
let myCar = null;
function refreshAvatar() {
  world.scene.remove(me.sprite);
  me.sprite = rangerStandee(S.avatar || 'female', 5.5);
  me.sprite.userData.avatar = S.avatar;
  world.scene.add(me.sprite);
  const needCar = !!S.earnedRewards?.rover?.equipped;
  if (needCar && !myCar) { myCar = vehicle(.65); world.scene.add(myCar); paintCar(); }
  if (!needCar && myCar) { world.scene.remove(myCar); myCar = null; }
}
refreshAvatar();

// ---------------------------------------------------------------- map camera (full 3D)
const mapRig = new CameraRig(camera, canvas, { target: [me.pos.x, 0, me.pos.z], dist: +(Q.get('dist') || 150), pitch: +(Q.get('pitch') || .92), az: +(Q.get('az') || 0),
  minDist: 16, maxDist: 460, minPitch: .16, maxPitch: 1.48, bounds: map.board, heightAt: world.heightAt, fov: 30, onTap: (x, y, e, el) => el && el._tap ? el._tap() : mapTap(x, y) });
mapRig.follow = () => me.pos;
if (Q.get('focus')) { const lab = world.labels.find(l => l.region === Q.get('focus')); if (lab) { mapRig.target.set(lab.pos.x, 0, lab.pos.z); mapRig.follow = null; } }
function flyTo(pos, dist = 70, extra = {}) { mapRig.flyTo(pos, { dist, ...extra }); }

// ---------------------------------------------------------------- weather and time of day
const AUTO_TIME = () => { const h = new Date().getHours(); return h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'golden' : 'night'; };
// Time of day follows the phone's clock. Weather is decided by the app: it works
// through every condition in a shuffled round, so clear, cloudy, rain, thunderstorm,
// dry-season dust and morning mist all come up before any repeats. The current
// spell is saved, so it carries on across launches. (?time= and ?weather= in the
// address fix them for screenshots only; there is no player control.)
const WX_ALL = ['clear', 'cloudy', 'rain', 'storm', 'dust', 'mist'];
const WX_MIN = { clear: 6, cloudy: 5, rain: 4, storm: 2.5, dust: 4, mist: 3 };     // minutes per spell
const FIXED = { time: Q.get('time'), weather: Q.get('weather') };
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
if (!S.sky || !S.sky.deck) S.sky = { weather: 'clear', until: Date.now() + WX_MIN.clear * 6e4, deck: shuffle(WX_ALL.filter(w => w !== 'clear')) };
function nextWeather() {
  // a new round holds every other condition, so all six appear before any repeats
  if (!S.sky.deck.length) S.sky.deck = shuffle(WX_ALL.filter(w => w !== S.sky.weather));
  const w = S.sky.deck.shift();
  S.sky = { ...S.sky, weather: w, until: Date.now() + WX_MIN[w] * 6e4 * (.8 + Math.random() * .4) };
  set('sky', S.sky); applySky();
}
function currentSky() { return { time: FIXED.time || AUTO_TIME(), weather: FIXED.weather || S.sky.weather }; }
function applySky(instant = false) {
  const { time, weather } = currentSky();
  mapSky.set(time, weather, instant); region && region.sky.set(time, weather, instant);
}
function tickSky() {
  if (!FIXED.weather && Date.now() >= S.sky.until) nextWeather();
  applySky();
}

// ---------------------------------------------------------------- UI helpers
const labelsEl = $('labels');
let toastT;
function toast(text) { const t = $('toast'); t.textContent = text; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400); }
const v3 = new THREE.Vector3();
function screenOf(pos) { v3.copy(pos).project(camera); return [(v3.x + 1) / 2 * W_, (1 - v3.y) / 2 * H_, v3.z]; }
function float(html, pos, dx = 0) {
  const [x, y] = screenOf(pos.clone().setY((pos.y || 0) + 4));
  const el = document.createElement('div'); el.className = 'float'; el.innerHTML = html; el.style.left = (x + dx) + 'px'; el.style.top = y + 'px';
  labelsEl.appendChild(el); setTimeout(() => el.remove(), 1400);
}
const ui = { toast, float, reserveState: () => F.game.reserveState(), onTravel: () => refreshTravelControls() };

function refreshTravelControls() {
  const control = $('reserve-boat');
  if (!control) return;
  control.hidden = !region?.launchBoat;
  control.textContent = region?.onBoat ? 'Return to dock' : 'Launch river patrol';
  control.onclick = () => region?.onBoat ? region.returnBoat() : region?.launchBoat();
}

function updateHud() {
  $('coins').textContent = S.coins; $('seeds').textContent = S.seeds || 0; $('hay').textContent = S.hay; $('notes').textContent = S.notes;
  const i = rankIndex(), p = progressToNext(S);
  $('rankname').textContent = RANKS[i].name;
  if (p) {
    const k = (([a, b]) => Math.min(1, a / Math.max(1, b)));
    $('ranknext').textContent = `Next: ${RANKS[i + 1].name}`;
    $('rankreq').innerHTML = `<span>Focus ${Math.min(p.focus[0], p.focus[1])}/${p.focus[1]}</span><span>Care ${Math.min(p.care[0], p.care[1])}/${p.care[1]}</span><span>Badges ${Math.min(p.badges[0], p.badges[1])}/${p.badges[1]}</span>`;
    $('xpbar').style.width = ((k(p.focus) + k(p.care) + k(p.badges)) / 3 * 100) + '%';
  } else { $('ranknext').textContent = 'Top rank'; $('rankreq').innerHTML = ''; $('xpbar').style.width = '100%'; }
}
$('rankcard').onclick = () => openPanel('badges');
onChange(ev => {
  updateHud(); if (demo) buildFriendsBar();
  world.updateCamp();
  if (me.sprite.userData.avatar !== S.avatar || Boolean(myCar) !== Boolean(S.earnedRewards?.rover?.equipped)) refreshAvatar();
  if (ev.promoted != null) {
    const r = map.regions.find(x => x.rank === ev.promoted), look = RANK_LOOK[ev.promoted], L = r && regionLock(r);
    $('m-title').textContent = `Promoted to ${RANKS[ev.promoted].name}`;
    $('m-text').textContent = `${look.look} for your ranger.` + (!r ? '' : L.open ? ` ${r.name} is now open on the map.`
      : ` Finish the ${L.surveys.need - L.surveys.done} remaining surveys in ${L.prev.name} to open ${r.name}.`);
    $('modal').classList.add('show'); native.haptic('success');
    refreshAvatar();
  }
  const before = world.regions.filter(x => x.open).map(x => x.key);
  world.applyLocks();
  world.regions.filter(x => x.open && !before.includes(x.key)).forEach(x => toast(`${x.name} is now open`));
});
$('m-ok').onclick = () => $('modal').classList.remove('show');

// ---------------------------------------------------------------- choose your ranger
function chooser() {
  $('pf-female').innerHTML = portrait('female', 0, 88);
  $('pf-male').innerHTML = portrait('male', 0, 88);
  let pick = null;
  const ok = () => { $('choose-ok').disabled = !(pick && $('rname').value.trim()); };
  document.querySelectorAll('.choice').forEach(b => b.onclick = () => { pick = b.dataset.av; document.querySelectorAll('.choice').forEach(x => x.classList.toggle('on', x === b)); ok(); });
  $('rname').oninput = ok;
  $('choose-ok').onclick = () => { S.avatar = pick; set('name', $('rname').value.trim().slice(0, 16)); $('choose').classList.remove('show'); refreshAvatar(); buildFriendsBar(); };
  $('choose').classList.add('show');
}
// first launch: onboarding (after the timer module is ready, see below)

// ---------------------------------------------------------------- region sheet
let sheetRegion = null;
function openRegion(r) {
  sheetRegion = r;
  $('sh-name').textContent = r.name; $('sh-blurb').textContent = r.blurb;
  $('sh-fam').innerHTML = r.families.map(f => `<img src="assets/${f}.png" title="${NAMES[f]}" alt="${NAMES[f]}">`).join('');
  const L = regionLock(r), open = L.open;
  const tick = (ok, text) => `<div style="display:flex;gap:8px;align-items:center;font-size:13.5px;margin:3px 0"><span style="width:18px;height:18px;border-radius:50%;display:grid;place-items:center;font-size:11px;color:#fff;background:${ok ? '#7C8558' : '#C9B79A'}">${ok ? '✓' : ''}</span>${text}</div>`;
  $('sh-req').innerHTML = open ? '' : `<div style="font-weight:700;margin-bottom:4px">To open ${r.name}</div>`
    + tick(L.rankOk, `Reach ${RANKS[r.rank].name} (focus sessions, family care and badges)`)
    + (L.prev ? tick(L.surveys.done >= L.surveys.need, `Complete all ${L.surveys.need} surveys in ${L.prev.name} (${L.surveys.done} of ${L.surveys.need} done)`) : '');
  $('sh-enter').disabled = !open;
  $('sh-enter').textContent = open ? 'Enter the region' : 'Locked';
  $('sheet').classList.add('show'); $('fsheet').classList.remove('show');
}
$('sheetx').onclick = () => $('sheet').classList.remove('show');
$('sh-zoom').onclick = () => { const l = world.labels.find(x => x.region === sheetRegion.key); flyTo(l.pos, 55, { pitch: .62 }); };
$('sh-enter').onclick = () => {
  const r = sheetRegion; $('sheet').classList.remove('show');
  const a = world.animals.find(x => x.region === r.key);
  walkTo(a.sprite.position, () => enterRegion(r.key), 5);
};

// ---------------------------------------------------------------- walking and entering
function walkTo(p, then, stopShort = 0) {
  const d = new THREE.Vector3(p.x - me.pos.x, 0, p.z - me.pos.z), L = d.length();
  const t = L > stopShort ? new THREE.Vector3(me.pos.x + d.x / L * (L - stopShort), 0, me.pos.z + d.z / L * (L - stopShort)) : me.pos.clone();
  me.target = t; me.onArrive = () => { set('ranger', [me.pos.x, me.pos.z]); then && then(); };
  mapRig.follow = () => me.pos; mapRig.fly = null;
  if (L <= stopShort + .3) { me.target = null; me.onArrive = null; then && then(); }
}
world.onBlocked = (r) => { if (r && !r.open) { toast(`${r.name} is locked`); openRegion(r); } else toast('The ranger can’t walk there'); };

function enterRegion(key) {
  const r = map.regions.find(x => x.key === key);
  if (!r || !isOpen(r)) return;
  clearTimeout(sceneTransition);
  $('fade').classList.add('on');
  sceneTransition = setTimeout(() => {
    if (region) region.dispose();
    mapRig.enabled = false;
    region = buildRegion(r, ui, camera, canvas);
    applySky(true);
    mode = 'scene';
    if (!(S.visited || []).includes(key)) set('visited', [...(S.visited || []), key]);
    document.querySelectorAll('.lbl,.ftok').forEach(e => e.style.display = 'none');
    $('scenetitle').textContent = r.name; $('scenetitle').classList.remove('hidden', 'fade'); clearTimeout(titleT); titleT = setTimeout(() => $('scenetitle').classList.add('fade'), 2500);
    $('scenebtns').classList.remove('hidden'); $('mapbtns').classList.add('hidden'); $('friends').classList.add('hidden');
    $('hint').textContent = 'Drag to look around · pinch to zoom · twist to turn · two fingers up or down to tilt · tap to walk';
    $('sheet').classList.remove('show'); $('fsheet').classList.remove('show');
    $('fade').classList.remove('on');
    refreshTravelControls();
  }, 180);
}
function backToMap() {
  clearTimeout(sceneTransition);
  $('fade').classList.add('on');
  sceneTransition = setTimeout(() => {
    region && region.dispose(); region = null; mode = 'map'; mapRig.enabled = true;
    $('scenetitle').classList.add('hidden'); $('scenebtns').classList.add('hidden'); $('mapbtns').classList.remove('hidden'); $('friends').classList.remove('hidden');
    $('hint').textContent = 'Tap the land to walk · tap an animal to visit · pinch to zoom · twist to turn · two fingers up or down to tilt';
    $('fade').classList.remove('on');
    refreshTravelControls();
  }, 180);
}
$('backmap').onclick = backToMap;
// Reset the view: north up, normal tilt and zoom, centred on your ranger (the compass button)
function findRanger() {
  if (region) region.rig.reset(region.me.pos, () => region.me.pos);
  else mapRig.reset(me.pos, () => me.pos);
}
// The compass floats: drag it anywhere, tap it to reset. It snaps to the nearest side and remembers its place.
{
  const cp = $('compass'); let drag = null;
  const place = (x, y) => {
    const w = cp.offsetWidth, h = cp.offsetHeight, m = 8;
    x = Math.min(innerWidth - w - m, Math.max(m, x)); y = Math.min(innerHeight - h - m, Math.max(m, y));
    cp.style.left = x + 'px'; cp.style.top = y + 'px'; cp.style.right = 'auto';
  };
  const restore = () => { if (S.compassPos) place(S.compassPos.side === 'l' ? 0 : innerWidth, S.compassPos.y * innerHeight); };
  cp.addEventListener('pointerdown', e => { e.stopPropagation(); const r = cp.getBoundingClientRect(); drag = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top, x0: e.clientX, y0: e.clientY, moved: false }; try { cp.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ } });
  cp.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) return;
    drag.moved = true; cp.classList.add('drag'); place(e.clientX - drag.dx, e.clientY - drag.dy);
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; cp.classList.remove('drag');
    if (!d.moved) { if (e.type === 'pointerup') findRanger(); return; }
    const r = cp.getBoundingClientRect(), side = r.left + r.width / 2 < innerWidth / 2 ? 'l' : 'r';
    cp.classList.add('snap'); place(side === 'l' ? 0 : innerWidth, r.top); setTimeout(() => cp.classList.remove('snap'), 260);
    set('compassPos', { side, y: r.top / innerHeight }); native.haptic('light');
  };
  cp.addEventListener('pointerup', end); cp.addEventListener('pointercancel', end);
  addEventListener('resize', restore); restore();
}

// ---------------------------------------------------------------- friends bar, profile, chat
const QUICK = ['On patrol near Seronera', 'Need any hay?', 'Snare spotted!', 'Meet at the outpost', 'Want to focus together?'];
const REPLIES = {
  hay: ['I’ve got spare hay, come by!', 'Plant three plots, it grows while you study'], snare: ['On my way to help', 'Good catch. Report it to HQ too'],
  meet: ['See you at the outpost', 'Walking over now'], focus: ['Yes! Starting a 25 now', 'After this chapter, then I’m in'],
  default: ['Asante! Keep it up', 'The herds are moving south', 'Just fed my elephants', 'Nearly promoted!'],
};
const fname = (f) => displayName(f, friends, S.name);
// Your friends list (ids). Only friends see you on the map or can message you.
function friendIds() { return S.friendList || DEFAULT_FRIENDS; }
const isFriend = (f) => friendIds().includes(f.id);
const isBlocked = (f) => (S.blocked || []).includes(f.id);
function visibleFriends() { return friends.filter(f => isFriend(f) && !isBlocked(f)); }
const myFace = (size) => portrait(S.avatar || 'female', rankIndex(), size, S.photo);
const face = (f, size) => f ? portrait(f.avatar, f.rank, size, f.photo) : myFace(size);
function unread(key) { return ((S.chats || {})[key] || []).filter(m => m.from === 'them' && !m.read).length; }
function buildFriendsBar() {
  const bar = $('friends');
  const mine = `<button class="f me" data-me="1">${myFace(34)}${S.name || 'You'}${S.ghost ? ' · ghost' : ''}</button>`;
  bar.innerHTML = mine + visibleFriends().map(f => `<button class="f" data-f="${f.id}">${face(f, 34)}${fname(f)}${unread(f.id) ? ` <span style="background:#C0533A;color:#fff;border-radius:999px;padding:0 6px;font-size:11px">${unread(f.id)}</span>` : ''}</button>`).join('');
  bar.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { const f = friends.find(x => x.id === b.dataset.f); flyTo(f.pos, 70); openFriend(f); });
  bar.querySelector('[data-me]').onclick = () => { mapRig.fly = null; mapRig.follow = () => me.pos; openFriend(null); };
  hub && hub.refresh();
}
let openF = null;
function myBadges() {
  const got = badgeLevels(S).filter(b => b.level);
  return got.map(b => `<span style="display:inline-flex;align-items:center;gap:4px;background:#F4EADB;border-radius:999px;padding:2px 8px 2px 4px;font-size:12px;font-weight:600"><i style="width:12px;height:12px;border-radius:50%;background:${TIER_COL[b.level - 1]}"></i>${b.name} · ${TIER[b.level - 1]}</span>`).join(' ');
}
function openFriend(f) {
  openF = f;
  const isMe = !f, rk = isMe ? rankIndex() : f.rank, av = isMe ? (S.avatar || 'female') : f.avatar;
  const reg = isMe ? world.regionAt(me.pos.x, me.pos.z) : null;
  $('fs-pic').innerHTML = isMe ? myFace(64) : face(f, 64);
  $('fs-name').textContent = isMe ? `${S.name || 'You'} (you)` : fname(f);
  $('fs-rank').textContent = `${RANKS[rk].name} · ${RANK_LOOK[rk].look}`;
  $('fs-where').textContent = isMe ? `In ${reg ? reg.name : 'the wider Serengeti'}${S.ghost ? ' · hidden from friends' : ''}` : f.focusLeft > 0 ? `Focusing now, ${Math.ceil(f.focusLeft / 60)} minutes left, in ${f.regionName}.` : `In ${f.regionName}, ${f.activity}.`;
  const bh = isMe ? myBadges() : badgeRow(f.badges);
  $('fs-badges').innerHTML = bh || '<span style="color:var(--muted);font-size:13px">No badges yet. Focus sessions, streaks and finished topics earn them.</span>';
  $('fs-chat').classList.toggle('hidden', isMe); $('fs-walk').classList.toggle('hidden', isMe); $('fs-remove').classList.toggle('hidden', isMe); $('fs-edit').classList.toggle('hidden', !isMe);
  $('fsheet').classList.add('show'); $('sheet').classList.remove('show');
}
$('fsheetx').onclick = () => $('fsheet').classList.remove('show');
$('fs-walk').onclick = () => { const f = openF; $('fsheet').classList.remove('show'); walkTo(f.pos, () => toast(`You met ${fname(f)}`), 6); };
$('fs-chat').onclick = () => openChat(openF);
$('fs-remove').onclick = () => removeFriend(openF);
$('fs-edit').onclick = () => { $('fsheet').classList.remove('show'); hub.open('profile'); };
async function removeFriend(f) {
  if (!await ask(`Remove ${fname(f)}?`, 'You stop seeing each other on the map, your chat is deleted and they leave your study groups. You can add them again from search.', 'Remove friend')) return false;
  set('friendList', friendIds().filter(id => id !== f.id));
  if (S.chats) delete S.chats[f.id];
  (S.groups || []).forEach(g => { g.members = g.members.filter(m => m.id !== f.id); }); set('groups', S.groups || []);
  $('fsheet').classList.remove('show'); if (chatF && chatF.key === f.id) closeChat();
  toast(`${fname(f)} is no longer a friend`); buildFriendsBar(); return true;
}

// One chat window for friends and study groups. A conversation is { key, title, pic, people, group }.
let chatF = null;
const escH = (t) => String(t).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
function chatLog(key) { S.chats = S.chats || {}; return (S.chats[key] = S.chats[key] || []); }
function convFor(f) { return { key: f.id, title: fname(f), pic: () => face(f, 34), people: [f], group: null }; }
function convForGroup(g) { return { key: 'group:' + g.id, title: g.name, pic: () => groupPic(g, 34), people: g.members.filter(m => m.joined).map(m => friends.find(x => x.id === m.id)).filter(Boolean), group: g }; }
function groupPic(g, size) { const ms = g.members.slice(0, 3).map(m => friends.find(x => x.id === m.id)).filter(Boolean); return `<span style="display:inline-flex;align-items:center">${[null, ...ms].slice(0, 3).map((f, i) => `<span style="margin-left:${i ? -size * .35 : 0}px">${face(f, size * .8)}</span>`).join('')}</span>`; }
function renderChat() {
  const c = chatF, log = chatLog(c.key);
  log.forEach(m => m.read = true);
  $('ch-log').innerHTML = log.map(m => {
    if (m.from === 'sys') return `<div class="msg sys">${escH(m.text)}</div>`;
    const who = m.from === 'me' ? null : friends.find(x => x.id === (m.who || c.key));
    return `<div class="mrow ${m.from}">${m.from === 'me' ? '' : `<span class="mface">${face(who, 28)}</span>`}<div class="msg ${m.from}">${c.group && who ? `<small class="mwho">${escH(fname(who))}</small>` : ''}${escH(m.text)}</div>${m.from === 'me' ? `<span class="mface">${myFace(28)}</span>` : ''}</div>`;
  }).join('') + (c.typing ? `<div class="msg sys">${c.group ? 'someone is typing…' : 'typing…'}</div>` : '');
  $('ch-log').scrollTop = 1e6;
  set('chats', S.chats); buildFriendsBar();
}
function showChat(c) {
  chatF = c; $('fsheet').classList.remove('show'); hub && hub.close();
  $('ch-pic').innerHTML = c.pic(); $('ch-name').textContent = c.title;
  $('ch-block').classList.toggle('hidden', !!c.group);
  $('ch-quick').innerHTML = QUICK.map(q => `<button type="button">${q}</button>`).join('');
  $('ch-quick').querySelectorAll('button').forEach(b => b.onclick = () => send(b.textContent));
  $('ch-form').classList.toggle('hidden', !!S.chatPresetOnly);
  $('chat').querySelector('.chat-note').textContent = S.chatPresetOnly ? 'Younger rangers send preset messages only. Only friends can message you or see you on the map.'
    : c.group ? `${c.people.length + 1} rangers in this group. Only members can read it.` : 'Only rangers you have added as friends can message you or see you on the map.';
  $('chat').classList.add('show'); renderChat();
}
function openChat(f) { showChat(convFor(f)); }
function openGroupChat(g) { showChat(convForGroup(g)); }
function closeChat() { $('chat').classList.remove('show'); chatF = null; }
function send(text) {
  text = text.trim(); if (!text || !chatF) return;
  const c = chatF; chatLog(c.key).push({ from: 'me', text, t: Date.now() }); renderChat();
  const key = /hay/i.test(text) ? 'hay' : /snare/i.test(text) ? 'snare' : /focus/i.test(text) ? 'focus' : /meet|outpost/i.test(text) ? 'meet' : 'default';
  const responders = c.people.length ? c.people.slice().sort(() => Math.random() - .5).slice(0, c.group ? Math.min(2, c.people.length) : 1) : [];
  responders.forEach((who, k) => {
    setTimeout(() => { c.typing = true; if (chatF === c) renderChat(); }, k * 1600);
    setTimeout(() => { c.typing = false; const r = REPLIES[key]; chatLog(c.key).push({ from: 'them', who: who.id, text: r[Math.floor(Math.random() * r.length)], t: Date.now(), read: chatF === c }); if (chatF === c) renderChat(); else buildFriendsBar(); }, 1200 + k * 1600 + Math.random() * 1400);
  });
}
$('ch-form').onsubmit = (e) => { e.preventDefault(); send($('ch-text').value); $('ch-text').value = ''; };
$('ch-x').onclick = closeChat;
$('ch-report').onclick = () => { chatLog(chatF.key).push({ from: 'sys', text: 'You reported this chat. A moderator will review it.' }); renderChat(); toast('Reported for review'); };
$('ch-block').onclick = async () => {
  const f = chatF.people[0], shown = fname(f);
  if (!await ask(`Block ${shown}?`, 'They can no longer see you on the map or message you.', 'Block')) return;
  set('blocked', [...(S.blocked || []), f.id]); closeChat(); toast(`${shown} is blocked and can no longer see or message you`); buildFriendsBar();
};
$('ch-del').onclick = async () => {
  if (!await ask('Delete this conversation?', 'The messages are removed from this phone. This can’t be undone.', 'Delete')) return;
  delete S.chats[chatF.key]; set('chats', S.chats); renderChat(); toast('Conversation deleted');
};
if (demo && !S.chatSeeded) { S.chatSeeded = true; if (!chatLog('Amani').length) chatLog('Amani').push({ from: 'them', who: 'Amani', text: 'Habari! There’s a hippo pool on the Grumeti worth seeing.', t: Date.now() }); }
buildFriendsBar();

// Labels and badges sit above the canvas. A tap on one opens it; a drag that starts on one
// still moves the map. They are positioned with transforms so the page never re-lays out per frame.
function passDrags(el) { el._pass = true; el.addEventListener('pointerdown', e => { if (mode !== 'map') return; e.stopPropagation(); mapRig.down(e, el); }); }
function at(el, x, y) { const t = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; if (el._t !== t) { el._t = t; el.style.transform = t + (el.classList.contains('ftok') ? ' translate(-50%,-100%)' : ' translate(-50%,-50%)'); } }
const tokens = new Map();
function token(key, html, onTap) {
  if (!tokens.has(key)) { const el = document.createElement('div'); el.className = 'ftok'; passDrags(el); labelsEl.appendChild(el); tokens.set(key, { el, html: '' }); }
  const t = tokens.get(key); t.el._tap = onTap; if (t.html !== html) { t.el.innerHTML = html; t.html = html; }
  return t.el;
}

// ---------------------------------------------------------------- map labels
const labelEls = world.labels.map(l => { const el = document.createElement('div'); el.className = 'lbl ' + l.cls; el.innerHTML = l.html; labelsEl.appendChild(el); return el; });
function updateLabels() {
  const dd = mapRig.dist;
  world.labels.forEach((l, i) => {
    const el = labelEls[i];
    if (l.region) {
      const r = world.regions.find(x => x.key === l.region), open = r.open;
      const L = open ? null : regionLock(r), need = !L ? '' : !L.rankOk ? `Opens at ${RANKS[r.rank].name}` : `Finish ${L.prev.name} surveys`;
      const html = `<span class="n">${l.n}</span><span>${r.name}${open ? '' : `<small>${need}</small>`}</span>`;
      // zoomed in on a region: you know where you are, so its name fades out
      el.classList.toggle('here', dd < 75 && world.regionAt(mapRig.target.x, mapRig.target.z) === r);
      if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; el.classList.toggle('locked', !open); el.style.pointerEvents = 'auto'; el.style.cursor = 'pointer'; el._tap = () => openRegion(r); if (!el._pass) passDrags(el); }
    }
    const [x, y, z] = screenOf(l.pos);
    const far = (l.cls === 'mark' && dd > 260) || (l.cls === 'river' && dd > 340);
    el.style.display = z < 1 && !far ? '' : 'none';
    at(el, x, y);
  });
  for (const f of visibleFriends()) {
    const el = token(f.id, `${face(f, 24)}<span class="nm">${fname(f)}</span><span class="act">${f.focusLeft > 0 ? `focusing · ${Math.ceil(f.focusLeft / 60)} min left` : f.activity}</span>`, () => openFriend(f));
    const [x, y, z] = screenOf(f.pos.clone().setY(f.pos.y + 6.6));
    el.style.display = z < 1 ? '' : 'none'; at(el, x, y);
  }
  // only friends appear on your map
  friends.forEach(f => { const v = isFriend(f) && !isBlocked(f); f.sprite.visible = f.shadow.visible = v; if (f.car) f.car.visible = v; if (!v && tokens.get(f.id)) tokens.get(f.id).el.style.display = 'none'; });
  const foc = myTimer.T && myTimer.T.state === 'running' && myTimer.T.mode === 'focus' ? `<span class="act">focusing · ${Math.ceil(myTimer.left / 60)} min</span>` : '';
  const mel = token('__me', `${myFace(28)}<span class="nm">${S.name || 'You'}${S.ghost ? ' · ghost' : ''}</span>${foc}`, () => openFriend(null));
  const [x, y, z] = screenOf(me.pos.clone().setY(me.pos.y + 6.8));
  mel.style.display = z < 1 ? '' : 'none'; at(mel, x, y); mel.style.opacity = S.ghost ? .55 : 1;
}

// ---------------------------------------------------------------- tapping the map
const ray = new THREE.Raycaster();
function mapTap(x, y) {
  ray.setFromCamera(new THREE.Vector2(x / W_ * 2 - 1, -(y / H_) * 2 + 1), camera);
  $('sheet').classList.remove('show'); $('fsheet').classList.remove('show');
  const sprites = [...world.animals.filter(a => a.sprite.visible).map(a => a.sprite), ...visibleFriends().map(f => f.sprite)];
  const hs = ray.intersectObjects(sprites, false)[0];
  if (hs && hs.object.userData.kind === 'friend') return openFriend(hs.object.userData.ref);
  if (hs && hs.object.userData.species) {
    const a = hs.object.userData; toast(`Walking to the ${NAMES[a.species].toLowerCase()} family`);
    return walkTo(hs.object.position, () => enterRegion(a.region), 5);
  }
  const hg = ray.intersectObjects(world.ground, false)[0];
  if (!hg) return;
  const r = world.regionAt(hg.point.x, hg.point.z);
  if (r && !r.open) { toast(`${r.name} is locked`); return openRegion(r); }
  if (world.inLake(hg.point.x, hg.point.z)) return toast('That’s Lake Victoria');
  walkTo(hg.point);
}

// ---------------------------------------------------------------- focus timer, planner, stats, badges, settings
const updateStudyClock = F.game.onTimer;
F.game.onTimer = (T, left) => {
  myTimer = { T, left };
  updateStudyClock(T, left);
};
F.game.friends = friends;
F.game.visibleFriends = visibleFriends;
F.game.fname = fname;

// ---------------------------------------------------------------- wallet and store
function paintCar(c = equipped('rover')) { const p = myCar && myCar.getObjectByName('paint'); if (p) { p.material = p.material.clone(); p.material.color.setHex(c ?? 0x7C8558); } }
initShop({
  toast,
  clearSnares: () => region && region.clearSnares(),
  cosmetics(c) { paintCar(c.rover); mapSky.starTheme(c.stars); region && region.cosmetics && region.cosmetics(c); },
});
$('coinpill').onclick = () => openShop('wallet');
$('seedpill').onclick = () => openShop('store');
if (Q.get('shop')) openShop(Q.get('shop'));

// ---------------------------------------------------------------- menu, profile, friends and study groups
hub = initHub({ friends, fname, face, myFace, portraitArt: (a, i) => portrait(a, i, 28), isFriend, isBlocked, friendIds, visibleFriends, openFriend, openChat, openGroupChat, groupPic, removeFriend,
  findRanger, backToMap, inRegion: () => !!region, openShop, openPanel, toast, refreshAvatar, buildFriendsBar, unread, chatLog });
buildFriendsBar();
if (Q.get('menu')) hub.open(Q.get('menu'));

// ---------------------------------------------------------------- loop
updateHud(); tickSky(); applySky(true);
if (Q.get('scene') && isOpen(map.regions.find(r => r.key === Q.get('scene')))) enterRegion(Q.get('scene'));
if (Q.has('hidehint')) $('hint').classList.add('hidden');
let hintT; const showHint = () => { $('hint').classList.remove('fade'); clearTimeout(hintT); hintT = setTimeout(() => $('hint').classList.add('fade'), 7000); };
showHint(); new MutationObserver(showHint).observe($('hint'), { childList: true });
if (Q.get('chat')) setTimeout(() => openChat(friends.find(f => f.id === Q.get('chat'))), 300);
if (Q.get('friend')) setTimeout(() => openFriend(friends.find(f => f.id === Q.get('friend'))), 300);
const clock = new THREE.Clock();
let skyTick = 0;
const compassEl = $('compass'), compassNeedle = compassEl.querySelector('svg');
let perf = { n: 0, sum: 0 };
function frame() {
  const raw = clock.getDelta(), dt = Math.min(.05, raw), t = clock.elapsedTime;
  // drop the resolution a step if frames are slow, so touch stays responsive
  if (!document.hidden && raw < .5) { perf.n++; perf.sum += raw; if (perf.n >= 90) { const avg = perf.sum / perf.n; perf = { n: 0, sum: 0 };
    if (avg > 1 / 45 && pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio - .25); renderer.setPixelRatio(pixelRatio); resize(); } } }
  const rg = mode === 'map' ? mapRig : region && region.rig;
  if (rg) { const ang = -rg.az * 180 / Math.PI, k = `rotate(${ang.toFixed(1)}deg)`; if (compassNeedle.style.transform !== k) compassNeedle.style.transform = k; compassEl.classList.toggle('off', !rg.moved && !!rg.follow); }
  if ((skyTick -= dt) <= 0) { skyTick = 5; tickSky(); }
  if (mode === 'map') {
    world.update(dt, t); updateFriends(friends, world, dt, t);
    friends.forEach(f => { if (f.focusLeft > 0) f.focusLeft -= dt; else if (Math.random() < dt / 90) f.focusLeft = 25 * 60; });
    if (myCar) myCar.position.set(me.pos.x + 3.4, me.pos.y, me.pos.z + 1.2);
    mapRig.update(dt); mapSky.update(dt, t, mapRig.target);
    renderer.render(world.scene, camera); updateLabels();
  } else if (region) {
    region.update(dt, t, W_, H_);
    renderer.render(region.scene, camera);
  }
  frameRequest = requestAnimationFrame(frame);
}

let frameRequest = null;
export function updateReserveRendering(visible) {
  const running = visible && !document.hidden && !activeTimer();
  if (running && frameRequest === null) {
    world.updateFamily(F.game.reserveState());
    clock.start();
    frameRequest = requestAnimationFrame(frame);
    refreshTravelControls();
  }
  if (!running) {
    clearTimeout(sceneTransition);
    $('fade').classList.remove('on');
  }
  if (!running && frameRequest !== null) {
    cancelAnimationFrame(frameRequest);
    frameRequest = null;
    clock.stop();
  }
}



window.__game = { S, world, friends, enterRegion, backToMap, flyTo, mapRig, camera, THREE, get region() { return region; } };
