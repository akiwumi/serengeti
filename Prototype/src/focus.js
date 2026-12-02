// The focus timer, study planner, stats and settings: the core of the app.
// The game around it is the reward for focusing.
//
// Timer rules (design doc, section 5): 25/5 by default, a long break after four
// sessions, a 10-minute restart session and a configurable longer session.
// Pause, skip, end early and a record of interruptions. Two records per session:
// minutes focused and whether the intended task was achieved. The countdown is
// worked out from timestamps, so it survives reloads, background tabs and sleep.
// (In production the server validates session times; this prototype is local.)
import { S, set, reset, onChange, updateStudy, rankIndex, RANKS, REGIONS, isOpen } from './state.js?v=3';
import { badgeLevels, TIER, TIER_COL, progressToNext, RANK_REQ, ASSIGN } from './achievements.js?v=3';
import { native } from './native.js?v=3';
import { ownedSounds } from './shop.js?v=4';
import { createSession, changeSession, creditSession, secondsLeft, newId } from './study-store.mjs';
import { localDay } from './planner.mjs';
import { trackStudy } from './study-metrics.mjs';
import { scene } from './savanna-art.js?v=4';
import { MAX_DAY_LENGTH_HOURS, RESERVE_SKY_DEFAULTS, WEATHER_NAMES } from './reserve-sky.mjs?v=2';

const $ = (id) => document.getElementById(id);
const DAY = 864e5;
const today = localDay;
const esc = (s) => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

// ------------------------------------------------------------------ defaults
const DEFAULT_SETTINGS = {
  focus: 25, short: 5, long: 15, every: 4, deep: 50, restart: 10,
  autoBreak: false, autoFocus: false, strict: false, goal: 6,
  chime: true, ambience: 'savanna', volume: .5, ambienceOnBreak: false, ambientOn: true, animalsOn: true,
  notify: true, notifyBreak: true, notifyUpcoming: true, notifyWeekly: true, badge: true, wake: false, reduceMotion: false,
  // quiet hours start and end at the same time, which means off: no alert is held back
  notificationSound: true, notificationLead: 10, quietStart: '00:00', quietEnd: '00:00',
  weeklyTime: '17:00', weeklyDay: '1',
  weekHours: 10, sharpest: 'late morning', restDay: 'Sun',
  ...RESERVE_SKY_DEFAULTS,
};
const SEED_PLAN = [
  { id: 's1', name: 'Biology', deadline: dateIn(44), difficulty: 'hard', topics: [
    { id: 't1', name: 'Cells and organelles', est: 3, done: 0 }, { id: 't2', name: 'Genetics', est: 5, done: 0 },
    { id: 't3', name: 'Ecology', est: 4, done: 0 }, { id: 't4', name: 'Revision and practice papers', est: 6, done: 0 }] },
  { id: 's2', name: 'History essay', deadline: dateIn(19), difficulty: 'medium', topics: [
    { id: 't5', name: 'Research', est: 3, done: 0 }, { id: 't6', name: 'Draft', est: 3, done: 0 }, { id: 't7', name: 'Edit and references', est: 2, done: 0 }] },
];
function dateIn(d) { return today(Date.now() + d * DAY); }

// Ranger assignments: each topic completes conservation work in an open region
export { ASSIGN };

// Focus minutes so far, including the session that is running now. Grass, field notes
// and surveys move forward on this clock, so the game only grows while you study.
export function liveFocus() {
  const T = F.T; let live = S.focusMinutes || 0;
  if (T && T.mode === 'focus' && (T.state === 'running' || T.state === 'paused')) live += (T.duration - currentLeftSafe()) / 60;
  return live;
}
function currentLeftSafe() { const T = F.T; return T.state === 'running' ? Math.max(0, (T.endAt - Date.now()) / 1000) : T.left; }

export const F = {
  get set() { return S.settings; },
  T: null, el: {}, onComplete: null, game: null,
};

export function initFocus(game) {
  F.game = game;
  S.settings = { ...DEFAULT_SETTINGS, ...(S.settings || {}) };
  // The reserve used to default to an hourly day/night cycle, which was saved into every profile.
  // Daylight is the default now: keep a lighting choice only if the player made it themselves.
  if (!S.settings.reserveLightingChosen) S.settings.reserveLighting = 'day';
  // Once, for saved settings from older builds: turn every alert on and quiet hours off.
  if (!S.settings.alertsOn) {
    Object.assign(S.settings, { notify: true, notifyBreak: true, notifyUpcoming: true, notifyWeekly: true, badge: true,
      notificationSound: true, quietStart: '00:00', quietEnd: '00:00', alertsOn: true });
  }
  // ask iOS once up front, so alerts aren't held back until a timer first starts
  if (native.ios) native.request('notificationPermission', { badge: true }).then(r => { if (r?.status === 'ok') F.game?.refreshStudy?.(); }).catch(() => {});
  S.plan ||= new URLSearchParams(location.search).has('demo') ? structuredClone(SEED_PLAN) : [];
  S.timer ||= { mode: 'focus', state: 'idle', duration: 600, left: 600 };
  F.T = S.timer;
  if (new URLSearchParams(location.search).has('demo') && !S.sessions.length) seedDemo();
  set('settings', S.settings);
  buildUI();
  onChange((ev) => {
    if (F.T !== S.timer) { F.T = S.timer; tick(); }
    // a soundscape chosen elsewhere (the Store's "Use" on a sound pack) plays straight away
    if (ev?.key === 'settings') ambience.update();
  });
  document.addEventListener('visibilitychange', () => {
    clearTimeout(clockTick);
    ambience.update();
    if (!document.hidden) {
      tick();
      wake(F.T.state === 'running');
      publishTimer(false);
    }
  });
  tick();
}

// Sample history for screenshots and demos (?demo)
function seedDemo() {
  const subs = [['Biology', 'Genetics', 't2'], ['History essay', 'Research', 't5'], ['Biology', 'Cells and organelles', 't1'], ['History essay', 'Draft', 't6']];
  for (let d = 13; d >= 0; d--) {
    const n = d === 0 ? 3 : [2, 4, 3, 0, 5, 3, 4][d % 7];
    for (let k = 0; k < n; k++) {
      const [sub, top, id] = subs[(d + k) % subs.length], end = Date.now() - d * DAY - (k + 1) * 36e5;
      S.sessions.push({ id: `demo-${d}-${k}`, start: end - 25 * 6e4, end, minutes: 25, taskId: id, subject: sub, topic: top, interruptions: (d + k) % 4 === 0 ? 1 : 0, reasons: [], outcome: 'completed', achieved: (d + k) % 5 === 0 ? 'partly' : 'yes' });
    }
  }
  const tp = (i, j, v) => { const t = S.plan && S.plan[i] && S.plan[i].topics[j]; if (t) t.done = v; };
  tp(0, 0, 3); tp(0, 1, 3); tp(1, 0, 3); tp(1, 1, 1);
  // sample wallet history to match
  S.ledger = S.sessions.map(x => ({ t: x.end, cur: 'coins', amt: 20, reason: `Focus session · ${x.minutes} min` }))
    .concat([1, 3, 6, 9].map(d => ({ t: Date.now() - d * DAY - 2e6, cur: 'coins', amt: 12, reason: 'Field notes · elephant family' })), [2, 5].map(d => ({ t: Date.now() - d * DAY - 3e6, cur: 'coins', amt: 5, reason: 'Snare cleared · Seronera Valley' })),
      [{ t: Date.now() - 4 * DAY, cur: 'coins', amt: -6, reason: 'Grass seed · Seronera Valley' }]).sort((a, b) => b.t - a.t);
  S.coins = Math.max(S.coins, S.ledger.reduce((a, x) => a + x.amt, 0));
  S.focusCount = S.sessions.length; S.focusMinutes = S.sessions.reduce((a, x) => a + x.minutes, 0); S.feeds = 7; S.harvests = 4;
}

// ------------------------------------------------------------------ engine
const MODES = { focus: 'Focus', short: 'Short break', long: 'Long break' };
export function durationFor(mode, kind) {
  const s = S.settings;
  if (mode === 'focus') return (kind === 'deep' ? s.deep : kind === 'restart' ? s.restart : s.focus) * 60;
  return (mode === 'long' ? s.long : s.short) * 60;
}
export const activeTimer = () => ['running', 'paused'].includes(F.T?.state);
let busy = false;

async function transition(change, options = {}) {
  if (busy) return false;
  busy = true;
  try {
    if (!await updateStudy(change)) return false;
    const timer = S.timer;
    const running = timer.state === 'running';
    native.keepAwake(running && S.settings.wake);
    wake(running);
    publishTimer();
    ambience.update();
    if (options.complete) {
      native.haptic('success');
      if (S.settings.chime) chime();
    }
    F.game?.onFocus?.(timer, options);
    return true;
  } catch (error) {
    toast(error.message);
    return false;
  } finally { busy = false; }
}

export function startFocus({ minutes = 10, topicId, label, firstRun = false, blockId, region, patrol, together, shared, source = 'today', now = Date.now() } = {}) {
  if (activeTimer()) { F.game?.showTimer?.(); return false; }
  if (focusSoundName('focus')) prepareSound();
  musicPlaying = false;
  checkMusic(true);
  const task = findTopic(topicId);
  const targetRegion = region || S.patrol?.region || 'seronera';
  // A survey the player picked (from a beacon or the patrol list) is named on the timer and the report.
  // Otherwise the session quietly counts towards the next assignment in the region.
  const pickedPatrol = patrol || (S.patrol?.name && (!region || S.patrol.region === region) ? S.patrol.name : null);
  return transition(draft => {
    if (['running', 'paused'].includes(draft.timer?.state)) return false;
    draft.timer = createSession({ id: newId(), minutes, now, subject: task?.subject,
      topic: task?.topic || (label ? { name: label.trim().slice(0, 60) } : null),
      blockId, region: targetRegion, patrol: pickedPatrol || assignmentFor(topicId, targetRegion), together });
    draft.timer.patrolPicked = Boolean(pickedPatrol);
    if (firstRun) draft.fieldTourSeen = true;
    draft.timer.source = source;
    if (shared) {
      draft.timer.started = shared.startAt;
      draft.timer.endAt = shared.endAt;
      draft.timer.date = localDay(shared.startAt);
    }
    trackStudy(draft, 'start', draft.timer.id, now, source);
    if (together) trackStudy(draft, 'sharedStart', together, now, 'copatrol');
    return true;
  });
}

export function startBreak(keepReport = false) {
  return transition(draft => {
    if (['running', 'paused'].includes(draft.timer?.state)) return false;
    const mode = draft.focusCount && draft.focusCount % draft.settings.every === 0 ? 'long' : 'short';
    const duration = durationFor(mode);
    const now = Date.now();
    draft.timer = { id: newId(), mode, state: 'running', duration, left: duration,
      endAt: now + duration * 1000, started: now };
    return true;
  }, { keepReport });
}

export function pauseFocus() {
  if (S.settings.strict && F.T.mode === 'focus') return;
  return transition(draft => changeSession(draft.timer, 'pause'));
}

export function resumeFocus() {
  checkMusic();
  return transition(draft => changeSession(draft.timer, 'resume'));
}

export function endFocus() {
  if (F.T.mode !== 'focus') return transition(draft => { draft.timer.state = 'completed'; return true; });
  if (!confirm('End focus and save the time you have studied?')) return;
  return transition(draft => creditSession(draft, Date.now(), true), { report: true });
}

function currentLeft() { return secondsLeft(F.T); }

function publishTimer(allowStart = true) {
  const { id, mode, state, endAt, left, started, duration, subject, topic } = F.T;
  native.post({ type: 'focusStatus', allowStart, timer: { id, mode, state, endAt, left, started, duration,
    subject: subject || '', topic: topic?.name || (typeof topic === 'string' ? topic : '') } });
}

let clockTick = null;
function tick() {
  clearTimeout(clockTick);
  const timer = F.T;
  if (timer.state === 'running' && Date.now() >= timer.endAt) {
    transition(draft => {
      if (draft.timer?.id !== timer.id || draft.timer.state !== 'running' || Date.now() < draft.timer.endAt) return false;
      if (draft.timer.mode === 'focus') return creditSession(draft);
      draft.timer.state = 'completed';
      return true;
    }, { complete: true, report: timer.mode === 'focus' }).then(saved => {
      if (!saved) return;
      if (timer.mode === 'focus' && S.settings.autoBreak) startBreak(true);
      if (timer.mode !== 'focus' && S.settings.autoFocus) startFocus({ minutes: S.settings.focus, source: 'auto' });
    });
  }
  renderClock();
  if (!document.hidden && timer.state === 'running') {
    const remaining = Math.max(0, timer.endAt - Date.now());
    clockTick = setTimeout(tick, remaining > 0 ? Math.max(20, remaining % 1000) : 150);
  }
}

// ------------------------------------------------------------------ planner
function allTopics() { return S.plan.flatMap(subject => subject.topics.map(topic => ({ subject, topic }))); }
function findTopic(id) { return allTopics().find(item => item.topic.id === id); }
function assignmentFor(id, region = S.patrol?.region || 'seronera') {
  const list = ASSIGN[region] || ASSIGN.seronera;
  const index = Math.max(0, allTopics().findIndex(item => item.topic.id === id), S.focusCount || 0);
  return list[index % list.length];
}

// ------------------------------------------------------------------ stats
function stats() {
  const ss = S.sessions, t0 = today();
  const byDay = {}; ss.forEach(x => { const d = today(x.end); byDay[d] = (byDay[d] || 0) + x.minutes; });
  const todays = ss.filter(x => today(x.end) === t0);
  let streak = 0; for (let i = byDay[t0] ? 0 : 1; ; i++) { if (byDay[today(Date.now() - i * DAY)]) streak++; else break; }
  const week = Array.from({ length: 7 }, (_, i) => { const d = today(Date.now() - (6 - i) * DAY); return { d, m: byDay[d] || 0, label: new Date(Date.now() - (6 - i) * DAY).toLocaleDateString(undefined, { weekday: 'narrow' }) }; });
  const weekS = ss.filter(x => x.end > Date.now() - 7 * DAY);
  const judged = weekS.filter(x => x.achieved);
  const subj = {}; weekS.forEach(x => { const k = x.subject || 'No task'; subj[k] = (subj[k] || 0) + x.minutes; });
  return { todays, todayMin: todays.reduce((a, x) => a + x.minutes, 0), streak, week, byDay, ints: weekS.reduce((a, x) => a + x.interruptions, 0),
    achieved: judged.length ? Math.round(judged.filter(x => x.achieved === 'yes').length / judged.length * 100) : null, subj, total: ss.reduce((a, x) => a + x.minutes, 0) };
}

// ------------------------------------------------------------------ sound: chime and generated ambience
let ac;
const actx = () => (ac = ac || new (window.AudioContext || window.webkitAudioContext)());
function chime() {
  try {
    const c = actx(), t = c.currentTime;
    [[660, 0], [990, .18], [1320, .36]].forEach(([f, d]) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.22 * S.settings.volume + .05, t + d + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d + 1.6);
      o.connect(g).connect(c.destination); o.start(t + d); o.stop(t + d + 1.7);
    });
  } catch (e) { /* audio blocked */ }
}
// Short synthesised calls when you visit a family (and now and then in a region). Switch: "Animal sounds".
const CALLS = {
  lion: [[95, 1.6, .5, .6, 'sawtooth']], elephant: [[520, .9, .25, 1.5, 'sawtooth'], [700, .5, .15, .8, 'square']],
  hippopotamus: [[110, .25, .4, .8, 'square'], [100, .25, .4, .8, 'square'], [90, .3, .4, .8, 'square']], 'spotted-hyena': [[600, .5, .2, 2.2, 'sine'], [700, .5, .2, 2.4, 'sine']],
  'plains-zebra': [[900, .18, .18, .7, 'square'], [850, .18, .18, .7, 'square'], [800, .2, .18, .7, 'square']], 'blue-wildebeest': [[180, .35, .3, .7, 'sawtooth']],
  'vervet-monkey': [[1400, .08, .15, 1.3, 'square'], [1500, .08, .15, 1.3, 'square'], [1450, .08, .15, 1.3, 'square']], ostrich: [[70, .9, .5, .9, 'sine']],
  rhino: [[150, .4, .3, .8, 'sawtooth']], warthog: [[220, .15, .2, .8, 'square'], [200, .15, .2, .8, 'square']], 'masai-giraffe': [[85, .7, .3, 1, 'sine']],
  cheetah: [[1800, .12, .12, 1.4, 'sine'], [1900, .12, .12, 1.4, 'sine']], springbok: [[700, .12, .14, .6, 'square']],
};
export function animalCall(species, vol = 1) {
  if (!S.settings || !S.settings.animalsOn || S.settings.volume <= 0) return;
  try {
    const c = actx(); c.resume && c.resume(); let t = c.currentTime;
    for (const [f, dur, v, sweep, type] of CALLS[species] || CALLS.springbok) {
      const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(); o.type = type; lp.type = 'lowpass'; lp.frequency.value = Math.max(400, f * 4);
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * sweep, t + dur);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * vol * S.settings.volume * .6, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(lp).connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .05); t += dur * .85;
    }
  } catch (e) { /* audio blocked */ }
}
// Mix with music from other apps instead of stopping it (iOS 16.4+ web audio session; the app also sets this natively)
try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { /* unsupported */ }

// When another app is already playing music as a session starts, the savanna sounds stay quiet so
// the two don't play over each other. Tapping play on the timer brings them back.
let musicPlaying = false;
async function checkMusic(say = false) {
  const reply = await native.request('otherAudio', {}, 3000);
  const playing = !!reply?.playing;
  if (playing === musicPlaying) return;
  musicPlaying = playing;
  ambience.update();
  window.dispatchEvent(new CustomEvent('study-music'));
  if (playing && say && focusSoundName()) toast('Your music keeps playing. Savanna sounds are off for this session.');
}

/** True while the savanna sounds are standing aside for music from another app. */
export const quietForMusic = () => musicPlaying;

export function focusSoundName(mode = F.T.mode) {
  const settings = S.settings;
  if ((mode !== 'focus' && !settings.ambienceOnBreak) || settings.ambience === 'none' ||
      (!settings.ambientOn && !settings.animalsOn) || settings.volume <= 0) return null;
  const names = { savanna: 'Savanna dawn', river: 'Riverbank', rain: 'Rainfall', night: 'Night insects' };
  return names[settings.ambience] || ownedSounds().find(([key]) => key === settings.ambience)?.[1] || null;
}

// Step through the soundscapes from the timer's player controls.
export function cycleFocusSound(step = 1) {
  const keys = ['savanna', 'river', 'rain', 'night', ...ownedSounds().map(([key]) => key)];
  const index = Math.max(0, keys.indexOf(S.settings.ambience));
  S.settings = { ...S.settings, ambience: keys[(index + step + keys.length) % keys.length], ambientOn: true };
  set('settings', S.settings);
  prepareSound();
  ambience.update();
  return focusSoundName();
}

function prepareSound() {
  try { actx().resume().catch(() => {}); } catch { /* System audio is unavailable. */ }
}

export async function toggleFocusSound() {
  const { id, soundMuted } = F.T;
  // with music playing, the first tap on play means "play the savanna too"
  if (musicPlaying) { musicPlaying = false; prepareSound(); ambience.update(); window.dispatchEvent(new CustomEvent('study-music')); return true; }
  const muted = !soundMuted;
  if (!muted) prepareSound();
  try {
    const saved = await updateStudy(draft => {
      if (draft.timer?.id !== id || !['running', 'paused'].includes(draft.timer.state)) return false;
      draft.timer.soundMuted = muted;
      return true;
    });
    if (saved) ambience.update();
    return saved;
  } catch (error) {
    toast(error.message);
    return false;
  }
}

const ambience = {
  nodes: null, kind: null,
  update() {
    const s = S.settings, T = F.T;
    const on = !document.hidden && !T.soundMuted && !musicPlaying && focusSoundName(T.mode);
    const want = T.state === 'running' && on ? `${s.ambience}|${+s.ambientOn}|${+s.animalsOn}` : null;
    if (want === this.kind && this.nodes) { this.nodes.master.gain.value = s.volume * .5; return; }
    this.stop(); if (!want) return;
    try { this.nodes = this.make(s.ambience, s.ambientOn, s.animalsOn); this.kind = want; } catch (e) { /* audio blocked */ }
  },
  stop() { if (this.nodes) { this.nodes.stop(); this.nodes = null; this.kind = null; } },
  make(pack, bed = true, animals = true) {
    // store sound packs build on the free ones: dawn chorus = busier birds, thunder = rain with rumbles
    const kind = pack === 'dawn' ? 'savanna' : pack === 'thunder' ? 'rain' : pack;
    const c = actx(); c.resume && c.resume();
    const master = c.createGain(); master.gain.value = S.settings.volume * .5; master.connect(c.destination);
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0);
    let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = (b + .02 * w) / 1.02; d[i] = kind === 'rain' ? w * .5 : b * 3.5; }
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = kind === 'rain' ? 'highpass' : 'lowpass';
    f.frequency.value = { river: 700, rain: 1400, savanna: 260, night: 180 }[kind];
    const g = c.createGain(); g.gain.value = { river: .9, rain: .35, savanna: .35, night: .25 }[kind];
    // the background bed (wind, river, rain) and the animals (birds, crickets) switch off separately
    if (bed) { src.connect(f).connect(g).connect(master); src.start(); }
    const timers = [];
    if (kind === 'river' && bed) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = .15; lg.gain.value = 250; l.connect(lg).connect(f.frequency); l.start(); timers.push({ stop: () => l.stop() }); }
    const blip = (freq, dur, vol, sweep = 0) => {
      const o = c.createOscillator(), og = c.createGain(), t = c.currentTime; o.type = 'sine';
      o.frequency.setValueAtTime(freq, t); if (sweep) o.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur);
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(vol, t + .01); og.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(og).connect(master); o.start(t); o.stop(t + dur + .05);
    };
    if (pack === 'dawn' && animals) { const loop = () => { blip(1600 + Math.random() * 2600, .18, .05, .7); timers.push(setTimeout(loop, 300 + Math.random() * 900)); }; loop(); }
    if (pack === 'thunder' && bed) { const loop = () => { const n = c.createBufferSource(), lp = c.createBiquadFilter(), tg = c.createGain(), t = c.currentTime; n.buffer = buf; lp.type = 'lowpass'; lp.frequency.value = 120; tg.gain.setValueAtTime(0, t); tg.gain.linearRampToValueAtTime(1.6, t + .4); tg.gain.exponentialRampToValueAtTime(.001, t + 4); n.connect(lp).connect(tg).connect(master); n.start(t); n.stop(t + 4.2); timers.push(setTimeout(loop, 9000 + Math.random() * 14000)); }; timers.push(setTimeout(loop, 3000)); }
    if (kind === 'savanna' && animals) { const loop = () => { const f0 = 2200 + Math.random() * 1800; for (let k = 0; k < 2 + Math.random() * 3; k++) setTimeout(() => blip(f0 * (1 + Math.random() * .1), .12, .06, 1.3), k * 140); timers.push(setTimeout(loop, 1800 + Math.random() * 4200)); }; loop(); }
    if (kind === 'night' && animals) { const loop = () => { for (let k = 0; k < 6; k++) setTimeout(() => blip(4300, .04, .025), k * 55); timers.push(setTimeout(loop, 700 + Math.random() * 900)); }; loop(); }
    if (kind === 'rain' && bed) { const loop = () => { blip(900 + Math.random() * 2500, .03, .02); timers.push(setTimeout(loop, 40 + Math.random() * 120)); }; loop(); }
    return { master, stop() { try { bed && src.stop(); } catch (e) { /* stopped */ } timers.forEach(t => typeof t === 'number' ? clearTimeout(t) : t.stop && t.stop()); master.disconnect(); } };
  },
};

// ------------------------------------------------------------------ notifications and wake lock
function notify(title, body) {
  if (!S.settings.notify || !('Notification' in window) || Notification.permission !== 'granted' || !document.hidden) return;
  try { new Notification(title, { body, icon: 'assets/ranger.png' }); } catch (e) { /* unsupported */ }
}
let lock = null;
async function wake(on) {
  try {
    if (on && S.settings.wake && 'wakeLock' in navigator) lock = await navigator.wakeLock.request('screen');
    if (!on && lock) { await lock.release(); lock = null; }
  } catch (e) { /* not allowed */ }
}
function toast(t) { F.game?.toast(t); }

// ------------------------------------------------------------------ UI
const CSS = `
#watch{position:relative;z-index:3;display:flex;align-items:center;gap:10px;background:var(--ink);color:#FFF8EC;border-radius:999px;padding:6px 8px 6px 6px;box-shadow:0 4px 0 rgba(58,36,24,.25);cursor:pointer;border:0;font:inherit}
#watch .ring{width:42px;height:42px}#watch .tm{font:700 20px ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.02em}
#watch .md{font-size:12px;opacity:.8;line-height:1.1;white-space:nowrap;margin-left:4px;display:inline-block;max-width:92px;overflow:hidden;text-overflow:ellipsis;vertical-align:middle}#watch .go{flex:none}#watch .go{background:var(--terra);color:#fff;border:0;border-radius:999px;padding:8px 14px;font-weight:700;cursor:pointer}
#watch.break{background:#5E6E44}
.pm{position:fixed;inset:0;z-index:9}.pm-c{position:fixed;background:var(--card);border-radius:20px;padding:12px;display:flex;flex-direction:column;gap:6px;box-shadow:0 8px 0 rgba(58,36,24,.12),0 20px 50px rgba(58,36,24,.35);transform:scale(.4) translateY(30px);opacity:0;transition:transform .22s cubic-bezier(.2,.9,.3,1.2),opacity .18s}
.pm.show .pm-c{transform:none;opacity:1}.pm-c b{font:600 15px Georgia,serif;text-align:center;margin-bottom:2px}
.pm-i{border:0;background:#F6EEE2;border-radius:14px;padding:9px 12px;text-align:left;cursor:pointer;font:600 14.5px system-ui;color:var(--ink)}.pm-i small{display:block;font:500 12px system-ui;color:var(--muted)}
.pm-i.danger span{color:#A8432E}.pm-n{font-size:11.5px;color:var(--muted);text-align:center}
.pm-c::after{content:"";position:absolute;bottom:-8px;left:var(--ax,50%);width:16px;height:16px;background:var(--card);transform:translateX(-50%) rotate(45deg);border-radius:3px}
.wp{position:fixed;inset:auto 0 0 0;margin:0 auto;width:min(560px,100%);height:min(88vh,760px);background:var(--card);border-radius:24px 24px 0 0;z-index:6;transform:translateY(105%);transition:transform .35s cubic-bezier(.2,.8,.2,1);display:flex;flex-direction:column;box-shadow:0 -10px 60px rgba(58,36,24,.3)}
.wp.show{transform:none}
.wp-h{display:flex;align-items:center;padding:12px 16px 0;gap:6px}.wp-h h2{margin:0;font:600 22px Georgia,serif;flex:1}
.tabs{display:flex;gap:4px;padding:10px 16px;border-bottom:1px solid var(--line)}
.tabs button{flex:1;border:0;background:none;padding:8px 4px;border-radius:10px;font:600 14px system-ui;color:var(--muted);cursor:pointer}
.tabs button.on{background:#F1E6D4;color:var(--ink)}
.wp-b{flex:1;overflow-y:auto;padding:16px}
.chips{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
.chip{border:2px solid var(--line);background:#fff;border-radius:999px;padding:6px 12px;font:600 13px system-ui;color:var(--ink);cursor:pointer}
.chip.on{border-color:var(--terra);background:#FFF3E6}
.big{display:grid;place-items:center;margin:14px auto 6px;position:relative;width:250px;height:250px}
.big svg{position:absolute;inset:0}.big .tm{font:700 54px ui-monospace,SFMono-Regular,Menlo,monospace}.big .sub{color:var(--muted);font-size:13px;text-align:center;margin-top:-6px}
.dots{display:flex;gap:6px;justify-content:center;margin:6px 0 12px}.dots i{width:10px;height:10px;border-radius:50%;background:#E6D7C2}.dots i.on{background:var(--terra)}
.ctl{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
.task{background:#F6EEE2;border-radius:14px;padding:10px 12px;margin:12px 0;display:flex;gap:10px;align-items:center}
.task select{flex:1;font:inherit;font-size:max(16px,1em);border:0;background:transparent;color:var(--ink);font-weight:600}
.task small{display:block;color:var(--muted)}
.ints{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:10px}
.ints button{border:1px dashed #C9B79A;background:none;border-radius:999px;padding:4px 10px;font-size:12.5px;color:var(--ink);cursor:pointer}
.row2{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #F0E6D8}
.row2 label{flex:1}.row2 small{display:block;color:var(--muted);font-size:12px}
.row2 input[type=range]{width:150px;accent-color:var(--terra)}.row2 output{min-width:52px;text-align:right;font-weight:700}
.sw{appearance:none;width:44px;height:26px;border-radius:999px;background:#E6D7C2;position:relative;cursor:pointer;transition:background .2s}
.sw:checked{background:var(--terra)}.sw::after{content:"";position:absolute;width:20px;height:20px;border-radius:50%;background:#fff;top:3px;left:3px;transition:left .2s}.sw:checked::after{left:21px}
.row2 select{font:inherit;font-size:max(16px,1em);border:2px solid var(--line);border-radius:10px;padding:4px 8px;background:#fff}
.sec{font:600 13px system-ui;color:var(--muted);text-transform:uppercase;letter-spacing:.06em;margin:18px 0 4px}
.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.kpi{background:#F6EEE2;border-radius:14px;padding:10px}.kpi b{font:700 22px system-ui;display:block}.kpi small{color:var(--muted)}
.bars{display:flex;align-items:flex-end;gap:6px;height:120px;padding:8px 0}.bars div{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end;font-size:11px;color:var(--muted)}
.bars i{width:100%;border-radius:6px 6px 2px 2px;background:var(--terra);min-height:2px}.bars i.goal{background:#7C8558}
.cal{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;max-width:340px}.cal div{aspect-ratio:1;border-radius:6px;background:#F1E6D4;font-size:10px;color:var(--muted);display:grid;place-items:center}
.subj{background:#F6EEE2;border-radius:16px;padding:12px;margin-bottom:10px}.subj h4{margin:0;font:600 17px Georgia,serif;display:flex;gap:8px;align-items:center}
.subj .meta{color:var(--muted);font-size:12.5px;margin:2px 0 8px}.tp{display:flex;align-items:center;gap:8px;padding:4px 0;font-size:14px}
.tp .bar{flex:1;height:6px;background:#E6D7C2;border-radius:3px;overflow:hidden;max-width:120px}.tp .bar i{display:block;height:100%;background:#7C8558}
.tp button,.subj button.mini{border:0;background:none;color:var(--terra);font-weight:700;cursor:pointer}
.week{display:grid;grid-template-columns:repeat(7,minmax(70px,1fr));gap:6px;overflow-x:auto}
.week .d{background:#F6EEE2;border-radius:12px;padding:6px;min-height:120px}.week .d b{font-size:12px;display:block;margin-bottom:4px}
.blk{background:#fff;border-radius:8px;padding:5px 6px;margin-bottom:5px;font-size:11.5px;line-height:1.25;cursor:pointer;border-left:4px solid var(--terra)}
.blk.medium{border-left-color:#C99A3A}.blk.easy{border-left-color:#7C8558}.blk small{color:var(--muted);display:block}
.addform{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.addform input,.addform select{font:inherit;font-size:max(16px,1em);padding:7px 9px;border-radius:10px;border:2px solid var(--line);background:#fff;min-width:0;flex:1}
#fc-report .rp-rew{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:10px 0 14px}#fc-report .rp-rew span{background:#F1E6D4;border-radius:999px;padding:4px 10px;font-weight:700;font-size:13px}
#fc-report .rp-text p{margin:6px 0;color:var(--ink);text-align:left}#fc-report .q{font-weight:700;margin:6px 0 8px}
.ach{display:flex;gap:8px;justify-content:center}
`;

let tab = 'stats';
function buildUI() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  // The map has no timer of its own: Home in the navigation bar opens the timer screen.
  const p = document.createElement('div'); p.className = 'wp'; p.id = 'wp';
  p.innerHTML = `<div class="wp-h"><h2>Field watch</h2><span></span><button class="x2" id="wp-x" aria-label="Close">×</button></div>
    <div id="wp-scene"></div>
    <div class="tabs" role="tablist">${['stats', 'badges', 'settings'].map(t => `<button data-tab="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
    <div class="wp-b" id="wp-b"></div>`;
  document.body.appendChild(p);
  $('wp-x').onclick = () => p.classList.remove('show');
  p.querySelector('.tabs').onclick = (e) => { const t = e.target.closest('[data-tab]')?.dataset.tab; if (t) { tab = t; render(); } };
  $('wp-b').addEventListener('click', onPanelClick);
  $('wp-b').addEventListener('input', onPanelInput);
  $('wp-b').addEventListener('change', onPanelInput);
}
export function openPanel(t = 'stats') {
  if (t === 'timer') return F.game?.showTimer?.();
  if (t === 'planner') return F.game?.showPlan?.();
  if (F.game?.openView && ['today', 'history', 'weekly', 'family', 'copatrol', 'backup', 'reserve'].includes(t)) return F.game.openView(t);
  tab = ['stats', 'badges', 'settings'].includes(t) ? t : 'stats';
  $('wp').classList.add('show');
  render();
}

const fmt = (s) => { s = Math.ceil(s); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
function renderClock() {
  const T = F.T, left = currentLeft(), k = T.duration ? left / T.duration : 1;
  if ($('watch')) {
    const idle = !['running', 'paused'].includes(T.state);
    $('w-tm').textContent = fmt(idle ? (F.game?.watchMinutes?.() || 10) * 60 : left);
    $('w-md').textContent = T.state === 'paused' ? 'Paused' : MODES[T.mode];
    $('w-go').textContent = T.state === 'running' ? 'Pause' : T.state === 'paused' ? 'Resume' : 'Start';
    $('w-arc').setAttribute('stroke-dashoffset', 113.1 * (1 - k));
    $('watch').classList.toggle('break', T.mode !== 'focus');
  }
  F.game?.onTimer?.(T, left);
}

function render() {
  renderClock();
  if (!$('wp').classList.contains('show')) return;
  document.querySelectorAll('.tabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const sceneBox = $('wp-scene');
  if (sceneBox.dataset.tab !== tab) { sceneBox.dataset.tab = tab; sceneBox.innerHTML = scene(tab, { compact: true }); }
  $('wp-b').innerHTML = { stats: viewStats, badges: viewBadges, settings: viewSettings }[tab]();
  renderClock();
}

function viewStats() {
  const st = stats(), s = S.settings, max = Math.max(s.goal * s.focus, ...st.week.map(w => w.m), 1);
  const first = new Date(); first.setDate(1); const pad = (first.getDay() + 6) % 7, n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cal = Array.from({ length: pad }, () => '<div style="background:none"></div>').join('') + Array.from({ length: n }, (_, i) => {
    const d = new Date(first.getFullYear(), first.getMonth(), i + 1), m = st.byDay[today(d.getTime() + 12 * 36e5)] || 0, a = Math.min(1, m / (s.goal * s.focus));
    return `<div style="${m ? `background:rgba(184,115,78,${.2 + a * .8});color:${a > .5 ? '#fff' : 'var(--ink)'}` : ''}" title="${m} min">${i + 1}</div>`;
  }).join('');
  const subj = Object.entries(st.subj).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="tp"><span style="flex:1">${esc(k)}</span><span class="bar" style="max-width:160px"><i style="width:${v / Math.max(...Object.values(st.subj)) * 100}%;background:var(--terra)"></i></span><span style="min-width:52px;text-align:right">${v} min</span></div>`).join('');
  return `<div class="kpis"><div class="kpi"><b>${st.todays.length}/${s.goal}</b><small>Sessions today</small></div><div class="kpi"><b>${st.todayMin}</b><small>Minutes today</small></div><div class="kpi"><b>${st.streak}</b><small>Day streak</small></div>
      <div class="kpi"><b>${Math.round(st.total / 60 * 10) / 10}</b><small>Hours in total</small></div><div class="kpi"><b>${st.ints}</b><small>Interruptions this week</small></div><div class="kpi"><b>${st.achieved == null ? '–' : st.achieved + '%'}</b><small>Tasks finished as planned</small></div></div>
    <div class="sec">Last 7 days</div><div class="bars">${st.week.map(w => `<div><span>${w.m || ''}</span><i class="${w.m >= s.goal * s.focus ? 'goal' : ''}" style="height:${w.m / max * 100}%"></i>${w.label}</div>`).join('')}</div>
    <div class="sec">${new Date().toLocaleDateString(undefined, { month: 'long' })}</div><div class="cal">${'MTWTFSS'.split('').map(x => `<div style="background:none;font-weight:700">${x}</div>`).join('')}${cal}</div>
    <div class="sec">Time by subject this week</div>${subj || '<p style="color:var(--muted)">Finish a session to see your time by subject.</p>'}
    <div class="sec">Ranger record</div><p style="margin:0;color:var(--muted);font-size:13px">${S.focusCount || 0} focus sessions · ${RANKS[rankIndex()].name}. Promotions need focus sessions, care for the families and badges.</p>`;
}

function viewBadges() {
  const L = badgeLevels(S), p = progressToNext(S), i = rankIndex();
  const bar = (lbl, [v, n]) => `<div class="tp"><span style="flex:1">${lbl}</span><span class="bar" style="max-width:160px"><i style="width:${Math.min(100, v / n * 100)}%;background:var(--terra)"></i></span><span style="min-width:60px;text-align:right">${Math.min(v, n)}/${n}</span></div>`;
  return `<div class="sec" style="margin-top:0">Next promotion</div>
    ${p ? `<p style="margin:0 0 6px;color:var(--muted);font-size:13px">${RANKS[i].name} → <b style="color:var(--ink)">${RANKS[i + 1].name}</b>. You need all three.</p>${bar('Focus sessions', p.focus)}${bar('Family care (feeds)', p.care)}${bar('Badge levels', p.badges)}` : '<p>You are Chief Park Warden. Every rank is yours.</p>'}
    <div class="sec">Badges</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px">${L.map(b => `<div class="kpi" style="position:relative">
      <div style="display:flex;gap:4px;margin-bottom:4px">${[0, 1, 2].map(k => `<i style="width:16px;height:16px;border-radius:50%;background:${k < b.level ? TIER_COL[k] : '#E6D7C2'};border:2px solid #FFF8EC"></i>`).join('')}</div>
      <b style="font-size:15px">${b.name}</b><small>${b.level ? TIER[b.level - 1] + ' · ' : ''}${b.value} ${b.unit}${b.next ? ` · next at ${b.next}` : ' · complete'}</small>${b.study ? '<small style="display:block;color:#7C8558;font-weight:700">Study</small>' : ''}</div>`).join('')}</div>`;
}

function viewSettings() {
  const s = S.settings;
  const dayLengths = Array.from({ length: MAX_DAY_LENGTH_HOURS }, (_, index) => {
    const hours = index + 1;
    return [String(hours), hours === 1 ? '1 hour' : `${hours} hours`];
  });
  const range = (k, label, min, max, step, unit, hint = '') => `<div class="row2"><label for="s-${k}">${label}<small>${hint}</small></label><input id="s-${k}" type="range" data-set="${k}" min="${min}" max="${max}" step="${step}" value="${s[k]}"><output>${s[k]}${unit}</output></div>`;
  const sw = (k, label, hint = '') => `<div class="row2"><label for="s-${k}">${label}<small>${hint}</small></label><input id="s-${k}" class="sw" type="checkbox" data-set="${k}" ${s[k] ? 'checked' : ''}></div>`;
  const sel = (k, label, opts, hint = '') => `<div class="row2"><label for="s-${k}">${label}<small>${hint}</small></label><select id="s-${k}" data-set="${k}">${opts.map(([v, t]) => `<option value="${v}" ${String(s[k]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
  return `<div class="sec" style="margin-top:0">Your ranger</div>
    <div class="row2"><label for="s-name">Your name<small>Use your own name. Friends with the same name are shown with their surname initial.</small></label>
      <span style="display:flex;gap:6px"><input id="s-name" maxlength="16" value="${esc(S.name || '')}" style="font:inherit;font-size:16px;padding:6px 10px;border-radius:10px;border:2px solid var(--line);width:140px"><button class="btn ghost" data-act="rename">Save</button></span></div>
    <div class="sec">Weather</div>
    ${sel('reserveWeather', 'Weather in the Reserve', [['rotate', 'Rotating weather'], ...Object.entries(WEATHER_NAMES)])}
    ${sel('reserveLighting', 'Lighting', [['cycle', 'Day/night cycle'], ['day', 'Permanent day'], ['night', 'Permanent night']])}
    <div id="reserve-day-length" ${s.reserveLighting === 'cycle' ? '' : 'hidden'}>
      ${sel('reserveDayHours', 'Day length', dayLengths, 'Real time for one complete day and night')}
    </div>
    <div class="sec">Timer</div>
    ${range('focus', 'Focus length', 10, 90, 5, ' min', 'Default 25')}${range('short', 'Short break', 3, 15, 1, ' min', 'Default 5')}${range('long', 'Long break', 10, 30, 5, ' min', 'Default 15')}
    ${range('every', 'Long break after', 2, 6, 1, ' sessions', 'Default 4')}${range('deep', 'Deep session', 40, 120, 5, ' min')}${range('restart', 'Restart session', 5, 15, 5, ' min', 'A short one to get going again')}
    ${sw('autoBreak', 'Start breaks automatically')}${sw('autoFocus', 'Start the next focus automatically')}
    ${sw('strict', 'Strict mode', 'No pause, and leaving the app is logged as an interruption')}${range('goal', 'Daily goal', 1, 12, 1, ' sessions')}
    <div class="sec">Sound</div>
    ${sel('ambience', 'Soundscape', [['none', 'None'], ['savanna', 'Savanna dawn'], ['river', 'River'], ['rain', 'Rain'], ['night', 'Night crickets'], ...ownedSounds()], 'Plays during focus')}
    ${sw('ambientOn', 'Background ambience', 'Wind, river and rain')}${sw('animalsOn', 'Animal sounds', 'Birds, crickets and the calls of the families you visit')}
    <p style="margin:6px 0 0;color:var(--muted);font-size:12.5px">Music from other apps keeps playing. Game sounds mix in quietly and follow the silent switch.</p>
    ${range('volume', 'Volume', 0, 1, .05, '')}${sw('ambienceOnBreak', 'Keep the sound on during breaks')}${sw('chime', 'Chime when a session ends')}
    <div class="sec">Device</div>
    ${sw('notify', 'Focus complete alert')}${sw('notifyBreak', 'Break complete alert')}
    ${sw('notifyUpcoming', 'Upcoming study reminder')}${sw('notifyWeekly', 'Weekly briefing reminder')}
    ${sel('weeklyDay', 'Weekly briefing day', ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day, index) => [String(index + 1), day]))}
    <div class="row2"><label for="s-weeklyTime">Weekly briefing time</label><input id="s-weeklyTime" type="time" data-set="weeklyTime" value="${s.weeklyTime}"></div>
    ${range('notificationLead', 'Upcoming reminder lead time', 5, 60, 5, ' min')}
    ${sw('notificationSound', 'Notification sound')}${sw('badge', 'App icon badge', 'Counts unread radio reports')}
    <div class="row2"><label for="s-quietStart">Quiet hours start</label><input id="s-quietStart" type="time" data-set="quietStart" value="${s.quietStart}"></div>
    <div class="row2"><label for="s-quietEnd">Quiet hours end</label><input id="s-quietEnd" type="time" data-set="quietEnd" value="${s.quietEnd}"></div>
    ${sw('wake', 'Keep the screen awake while focusing')}${sw('reduceMotion', 'Reduce motion', 'Calmer animals and camera')}
    <div class="sec">Study plan</div>
    ${range('weekHours', 'Hours a week', 2, 40, 1, ' h')}${sel('sharpest', 'When your mind is sharpest', [['early morning', 'Early morning'], ['late morning', 'Late morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening'], ['late night', 'Late night']])}
    <div class="row2"><label>Rest days<small>Kept empty in your plan</small></label><span class="chips" style="justify-content:flex-end">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<button class="chip ${(s.restDays || [s.restDay]).includes(d) ? 'on' : ''}" data-act="rest" data-d="${d}" style="padding:4px 8px">${d}</button>`).join('')}</span></div>
    <div class="sec">Progress</div>
    <div class="row2"><label>Field tour</label><button class="btn ghost" data-act="field-tour">Open field tour</button></div>
    ${native.ios ? '<div class="row2"><label>Backup and restore</label><button class="btn ghost" data-act="backup">Open</button></div>' : ''}
    <div class="row2"><label>Start again<small>Clears your sessions, plan and game progress on this device</small></label><button class="btn ghost" data-act="reset">Reset</button></div>`;
}

function onPanelInput(e) {
  const k = e.target.dataset.set, T = F.T;
  if (k) {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' ? +e.target.value : e.target.value;
    if (S.settings[k] === v) return;
    S.settings[k] = v;
    if (k === 'reserveLighting') S.settings.reserveLightingChosen = true;
    set('settings', S.settings);
    if (k === 'reserveLighting') $('reserve-day-length').hidden = v !== 'cycle';
    const out = e.target.parentElement.querySelector('output'); if (out) out.textContent = v + ({ focus: ' min', short: ' min', long: ' min', deep: ' min', restart: ' min', every: ' sessions', goal: ' sessions', weekHours: ' h' }[k] || '');

    if (['notify', 'notifyBreak', 'notifyUpcoming', 'notifyWeekly', 'badge'].includes(k) && v) {
      native.request('notificationPermission', { badge: k === 'badge' }).then(result => {
        if (result?.status === 'ok') F.game?.refreshStudy?.();
        if (result?.status === 'denied') toast('Notifications are off in iOS Settings.');
      });
    }
    if (['ambience', 'volume', 'ambienceOnBreak', 'ambientOn', 'animalsOn'].includes(k)) ambience.update();
    if (e.type === 'change' && e.target.tagName === 'SELECT') render();
    return;
  }

}
function onPanelClick(e) {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, T = F.T;
  if (a === 'rest') { const cur = S.settings.restDays || [S.settings.restDay]; S.settings.restDays = cur.includes(b.dataset.d) ? cur.filter(x => x !== b.dataset.d) : [...cur, b.dataset.d]; set('settings', S.settings); render(); }
  else if (a === 'rename') { const v = (document.getElementById('s-name').value || '').trim().slice(0, 16); if (!v) return toast('Please enter a name'); set('name', v); toast(`You are Ranger ${v}`); render(); }
  else if (a === 'backup') F.game?.showBackup?.();
  else if (a === 'field-tour') F.game?.showFieldTour?.();
  else if (a === 'reset') { if (confirm('Clear all progress on this device?')) { reset().catch(error => toast(error.message)); } }
}
