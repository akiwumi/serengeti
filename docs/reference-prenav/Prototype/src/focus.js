// The focus timer, study planner, stats and settings: the core of the app.
// The game around it is the reward for focusing.
//
// Timer rules (design doc, section 5): 25/5 by default, a long break after four
// sessions, a 10-minute restart session and a configurable longer session.
// Pause, skip, end early and a record of interruptions. Two records per session:
// minutes focused and whether the intended task was achieved. The countdown is
// worked out from timestamps, so it survives reloads, background tabs and sleep.
// (In production the server validates session times; this prototype is local.)
import { S, add, set, rankIndex, RANKS, REGIONS, isOpen } from './state.js?v=2';
import { badgeLevels, TIER, TIER_COL, progressToNext, RANK_REQ, ASSIGN } from './achievements.js?v=2';
import { native } from './native.js?v=2';
import { ownedSounds } from './shop.js?v=2';

const $ = (id) => document.getElementById(id);
const DAY = 864e5;
const today = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
const esc = (s) => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

// ------------------------------------------------------------------ defaults
const DEFAULT_SETTINGS = {
  focus: 25, short: 5, long: 15, every: 4, deep: 50, restart: 10,
  autoBreak: true, autoFocus: false, strict: false, goal: 6,
  chime: true, ambience: 'savanna', volume: .5, ambienceOnBreak: false, ambientOn: true, animalsOn: true,
  notify: false, wake: false, reduceMotion: false,
  weekHours: 10, sharpest: 'late morning', restDay: 'Sun',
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
  if (!S.plan) S.plan = JSON.parse(JSON.stringify(SEED_PLAN));
  S.sessions = S.sessions || [];
  S.timer = S.timer || { mode: 'focus', state: 'idle', duration: S.settings.focus * 60, endAt: 0, left: S.settings.focus * 60, cycle: 0, taskId: null, interruptions: [], started: 0 };
  F.T = S.timer;
  if (new URLSearchParams(location.search).has('demo') && !S.sessions.length) seedDemo();
  buildUI();
  // catch up after a reload: a running timer that ended while the app was closed completes now
  if (F.T.state === 'running' && Date.now() >= F.T.endAt) finish(true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && F.T.state === 'running' && F.T.mode === 'focus' && S.settings.strict) logInterruption('Left the app', true);
    if (!document.hidden) tick();
  });
  setInterval(tick, 250);
  render();
}

function persist() { set('timer', F.T); }

// Sample history for screenshots and demos (?demo)
function seedDemo() {
  const subs = [['Biology', 'Genetics', 't2'], ['History essay', 'Research', 't5'], ['Biology', 'Cells and organelles', 't1'], ['History essay', 'Draft', 't6']];
  for (let d = 13; d >= 0; d--) {
    const n = d === 0 ? 3 : [2, 4, 3, 0, 5, 3, 4][d % 7];
    for (let k = 0; k < n; k++) {
      const [sub, top, id] = subs[(d + k) % subs.length], end = Date.now() - d * DAY - (k + 1) * 36e5;
      S.sessions.push({ start: end - 25 * 6e4, end, minutes: 25, taskId: id, subject: sub, topic: top, interruptions: (d + k) % 4 === 0 ? 1 : 0, reasons: [], outcome: 'completed', achieved: (d + k) % 5 === 0 ? 'partly' : 'yes' });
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
function setMode(mode, kind) {
  const T = F.T;
  Object.assign(T, { mode, kind: kind || null, state: 'idle', duration: durationFor(mode, kind), left: durationFor(mode, kind), endAt: 0, interruptions: [], started: 0 });
  persist(); render();
}
function start() {
  const T = F.T;
  if (T.mode === 'focus' && !T.taskId) T.taskId = suggestedTopic()?.id || null;
  T.started = T.started || Date.now();
  T.endAt = Date.now() + T.left * 1000; T.state = 'running';
  native.schedule('timer', T.left, T.mode === 'focus' ? 'Focus session complete' : 'Break over', T.mode === 'focus' ? 'Your ranger has a radio report for you.' : 'Ready for the next focus session?');
  if (S.settings.wake) native.keepAwake(true); native.haptic('light');
  persist(); render(); ambience.update(); wake(true);
}
function pause() { const T = F.T; if (T.state !== 'running') return; native.cancel('timer'); native.keepAwake(false); T.left = Math.max(0, (T.endAt - Date.now()) / 1000); T.state = 'paused'; persist(); render(); ambience.update(); }
// The menu that opens out of the Pause button: resume, reset, restart or erase.
function pauseMenu(anchor) {
  document.querySelector('.pm')?.remove();
  if (!anchor.isConnected) anchor = ($('wp').classList.contains('show') && document.querySelector('#wp-b [data-act="start"]')) || $('w-go');
  const T = F.T, m = document.createElement('div'); m.className = 'pm';
  m.innerHTML = `<div class="pm-c"><b>Paused · ${fmt(T.left)} left</b>
    <button data-pm="resume" class="btn">Resume</button>
    <button data-pm="reset" class="pm-i"><span>Reset</span><small>Back to ${fmt(T.duration)}, ready to start</small></button>
    <button data-pm="restart" class="pm-i"><span>Restart</span><small>Start this ${T.mode === 'focus' ? 'session' : 'break'} again from the top</small></button>
    <button data-pm="erase" class="pm-i danger"><span>Erase</span><small>${T.mode === 'focus' ? 'Throw this session away: task, interruptions and time' : 'Drop this break and go back to a fresh focus session'}</small></button>
    <small class="pm-n">Minutes so far aren’t saved. Use End early to keep them.</small></div>`;
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect(), c = m.firstElementChild, w = Math.min(280, innerWidth - 24);
  c.style.width = w + 'px'; c.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + 'px';
  c.style.bottom = (innerHeight - r.top + 10) + 'px'; const ax = r.left + r.width / 2 - parseFloat(c.style.left); c.style.transformOrigin = `${ax}px 100%`; c.style.setProperty('--ax', ax + 'px');
  requestAnimationFrame(() => m.classList.add('show'));
  m.onclick = (e) => {
    const a = e.target.closest('[data-pm]')?.dataset.pm;
    if (!a && e.target.closest('.pm-c')) return;
    m.classList.remove('show'); setTimeout(() => m.remove(), 200);
    if (a === 'resume') start();
    else if (a === 'reset' || a === 'restart') { native.cancel('timer'); setMode(T.mode, T.kind); toast(a === 'reset' ? 'Timer reset' : 'Starting again'); if (a === 'restart') start(); }
    else if (a === 'erase') { native.cancel('timer'); native.keepAwake(false); T.taskId = null; T.together = null; setMode('focus'); ambience.update(); toast('Session erased. Nothing was saved.'); }
  };
}
function endEarly() {
  const T = F.T;
  if (T.mode !== 'focus') return skipBreak();
  const spent = T.duration - currentLeft();
  if (spent >= 60) record(Math.floor(spent / 60), 'ended early');
  native.cancel('timer'); native.keepAwake(false);
  F.T.state = 'idle'; setMode('focus'); ambience.update(); wake(false);
  toast(spent >= 60 ? `Saved ${Math.floor(spent / 60)} focused minutes` : 'Session ended');
}
function skipBreak() { const s = S.settings; native.cancel('timer'); setMode('focus'); if (s.autoFocus) start(); }
function currentLeft() { const T = F.T; return T.state === 'running' ? Math.max(0, (T.endAt - Date.now()) / 1000) : T.left; }
function logInterruption(reason, auto = false) {
  const T = F.T; T.interruptions.push({ at: Date.now(), reason }); persist(); render();
  if (!auto) toast(`Interruption noted: ${reason}`);
}
function tick() {
  const T = F.T;
  if (T.state === 'running' && Date.now() >= T.endAt) return finish(false);
  renderClock();
}
function finish(caughtUp) {
  const T = F.T;
  if (T.mode === 'focus') {
    T.state = 'done'; T.left = 0; persist(); ambience.update(); wake(false); native.keepAwake(false); native.haptic('success');
    S.settings.chime && chime(); notify('Focus session complete', 'Your ranger has a radio report for you.');
    report(Math.round(T.duration / 60), caughtUp);
  } else {
    S.settings.chime && chime(); notify('Break over', 'Ready for the next focus session?');
    setMode('focus'); if (S.settings.autoFocus) start();
  }
}

// ------------------------------------------------------------------ records and rewards
function record(minutes, outcome, achieved = null) {
  const T = F.T, topic = findTopic(T.taskId);
  S.focusMinutes = (S.focusMinutes || 0) + minutes;
  S.sessions.push({ start: T.started || Date.now() - minutes * 6e4, end: Date.now(), minutes, taskId: T.taskId, subject: topic?.subject.name || null,
    topic: topic?.topic.name || null, interruptions: T.interruptions.length, reasons: T.interruptions.map(i => i.reason), outcome, achieved });
  set('sessions', S.sessions);
}
function report(minutes, caughtUp) {
  const T = F.T, topic = findTopic(T.taskId), ints = T.interruptions.length;
  const reg = regionForTopic(T.taskId), task = assignmentFor(T.taskId);
  const hay = Math.max(1, Math.round(minutes / 8)), coins = Math.round(minutes * .8), xp = Math.round(minutes * 1.6);
  const lines = [
    `Ranger ${esc(S.name || '')}, this is the outpost. ${esc(task)} in ${esc(reg?.name || 'Seronera Valley')} is logged.`,
    ints ? `${ints} interruption${ints > 1 ? 's' : ''} on the record. That's fine. You came back to it.` : 'A clean session with no interruptions. The families stayed calm the whole time.',
    S.patrol ? `Your patrol, ${esc(S.patrol.name)}, moved forward by ${minutes} minutes.` : '',
    caughtUp ? 'The session ended while the app was closed, so it was saved for you.' : '',
  ].filter(Boolean);
  const m = $('fc-report');
  m.querySelector('.rp-text').innerHTML = lines.map(l => `<p>${l}</p>`).join('');
  m.querySelector('.rp-rew').innerHTML = `<span>+${minutes} focused minutes</span><span>+${hay} hay</span><span>+${coins} coins</span><span>+${xp} XP</span>`;
  m.querySelector('.rp-task').textContent = topic ? `${topic.subject.name}: ${topic.topic.name}` : 'your task';
  m.classList.add('show');
  m.onclick = (e) => {
    const a = e.target.closest('[data-ach]')?.dataset.ach; if (!a) return;
    record(minutes, 'completed', a);
    if (topic && a !== 'no') { topic.topic.done = Math.min(topic.topic.est, topic.topic.done + (a === 'yes' ? 1 : .5)); set('plan', S.plan); }
    if (topic && a === 'no') { topic.topic.est += 1; set('plan', S.plan); }
    if (S.patrol) { S.surveys = S.surveys || {}; const sv = S.surveys[S.patrol.region] = S.surveys[S.patrol.region] || {}; sv[S.patrol.name] = (sv[S.patrol.name] || 0) + minutes; set('surveys', S.surveys); }
    add({ hay, coins, xp, focusCount: 1, together: T.together ? 1 : 0 }, `Focus session · ${minutes} min`);
    T.together = null;
    m.classList.remove('show');
    T.cycle = (T.cycle || 0) + 1;
    const long = T.cycle % S.settings.every === 0;
    setMode(long ? 'long' : 'short');
    toast(a === 'no' ? 'Added one more session to that topic so the plan stays honest' : long ? `Long break earned: ${S.settings.long} minutes` : `Break time: ${S.settings.short} minutes`);
    if (S.settings.autoBreak) start();
  };
}

// ------------------------------------------------------------------ planner
function allTopics() { return S.plan.flatMap(s => s.topics.map(t => ({ subject: s, topic: t }))); }
function findTopic(id) { return allTopics().find(x => x.topic.id === id) || null; }
function openRegions() { return REGIONS.filter(r => isOpen(r)); }
function regionForTopic(id) { const i = allTopics().findIndex(x => x.topic.id === id), o = openRegions(); return o[(Math.max(0, i)) % o.length]; }
function assignmentFor(id) { const r = regionForTopic(id), list = ASSIGN[r?.key] || ASSIGN.seronera, i = Math.max(0, allTopics().findIndex(x => x.topic.id === id)); return list[i % list.length]; }
const DIFF = { easy: 1, medium: 2, hard: 3 };
function priority(s) { const days = Math.max(1, (new Date(s.deadline) - Date.now()) / DAY); return DIFF[s.difficulty] * 10 / days; }
export function suggestedTopic() {
  const open = allTopics().filter(x => x.topic.done < x.topic.est);
  open.sort((a, b) => priority(b.subject) - priority(a.subject));
  return open[0]?.topic || null;
}
// Week plan from the planner rules: deadlines and difficulty first, hardest work in
// the sharpest slot, topics spread across days, subjects alternated within a day,
// the first week filled to about 70 percent, rest day kept empty.
export function weekPlan() {
  const s = S.settings, sessionsPerWeek = Math.max(1, Math.floor(s.weekHours * 60 / (s.focus + s.short) * .7));
  const KEY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const rest = s.restDays || (s.restDay && s.restDay !== 'none' ? [s.restDay] : []);
  const free = s.free || null;
  const sharpSlot = { 'early morning': 'morning', 'late morning': 'morning', afternoon: 'afternoon', evening: 'evening', 'late night': 'evening' }[s.sharpest] || 'morning';
  const time = { morning: s.sharpest === 'early morning' ? '07:30' : '09:30', afternoon: '14:00', evening: s.sharpest === 'late night' ? '21:00' : '18:30' };
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() + i * DAY), key = KEY[d.getDay()], isRest = rest.includes(key);
    return { date: d, key, name: d.toLocaleDateString(undefined, { weekday: 'short' }), rest: isRest, slots: isRest ? [] : (free ? free[key] || [] : ['afternoon', 'evening']), blocks: [] };
  });
  // nearest deadlines and hardest subjects first, subjects interleaved
  const subs = [...S.plan].sort((a, b) => priority(b) - priority(a));
  const remaining = subs.map(sub => sub.topics.filter(t => t.done < t.est).map(t => ({ sub, t, left: Math.ceil(t.est - t.done) })));
  const queue = []; let guard = 0;
  while (queue.length < sessionsPerWeek && guard++ < 300) {
    let added = false;
    subs.forEach((sub, k) => {
      const share = Math.max(1, Math.round(priority(sub) / priority(subs[subs.length - 1])));
      for (let n = 0; n < share && queue.length < sessionsPerWeek; n++) { const next = remaining[k].find(x => x.left > 0); if (!next) return; next.left--; queue.push(next); added = true; }
    });
    if (!added) break;
  }
  // spread across the week; each free slot holds up to two sessions; hard work in the sharpest slot
  const open = days.filter(d => d.slots.length);
  let di = 0;
  for (const q of queue) {
    if (!open.length) break;
    let placed = false;
    for (let tries = 0; tries < open.length && !placed; tries++) {
      const day = open[(di + tries) % open.length];
      const order = q.sub.difficulty === 'hard' ? [sharpSlot, ...day.slots.filter(x => x !== sharpSlot)] : [...day.slots.filter(x => x !== sharpSlot), sharpSlot];
      for (const slot of order) {
        if (!day.slots.includes(slot)) continue;
        const b = day.blocks.find(x => x.slot === slot);
        if (b && b.t.id === q.t.id && b.n < 2) { b.n++; placed = true; break; }
        if (!b) { day.blocks.push({ sub: q.sub, t: q.t, n: 1, slot, time: time[slot] }); placed = true; break; }
      }
      if (placed) di = (di + tries + 1) % open.length;
    }
  }
  days.forEach(d => d.blocks.sort((a, b) => a.time.localeCompare(b.time)));
  return { days, sessionsPerWeek };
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

const ambience = {
  nodes: null, kind: null,
  update() {
    const s = S.settings, T = F.T;
    const on = s.ambience !== 'none' && (s.ambientOn || s.animalsOn);
    const want = T.state === 'running' && (T.mode === 'focus' || s.ambienceOnBreak) && on ? `${s.ambience}|${+s.ambientOn}|${+s.animalsOn}` : null;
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
.task select{flex:1;font:inherit;border:0;background:transparent;color:var(--ink);font-weight:600}
.task small{display:block;color:var(--muted)}
.ints{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:10px}
.ints button{border:1px dashed #C9B79A;background:none;border-radius:999px;padding:4px 10px;font-size:12.5px;color:var(--ink);cursor:pointer}
.row2{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #F0E6D8}
.row2 label{flex:1}.row2 small{display:block;color:var(--muted);font-size:12px}
.row2 input[type=range]{width:150px;accent-color:var(--terra)}.row2 output{min-width:52px;text-align:right;font-weight:700}
.sw{appearance:none;width:44px;height:26px;border-radius:999px;background:#E6D7C2;position:relative;cursor:pointer;transition:background .2s}
.sw:checked{background:var(--terra)}.sw::after{content:"";position:absolute;width:20px;height:20px;border-radius:50%;background:#fff;top:3px;left:3px;transition:left .2s}.sw:checked::after{left:21px}
.row2 select{font:inherit;border:2px solid var(--line);border-radius:10px;padding:4px 8px;background:#fff}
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
.addform{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.addform input,.addform select{font:inherit;padding:7px 9px;border-radius:10px;border:2px solid var(--line);background:#fff;min-width:0;flex:1}
#fc-report .rp-rew{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:10px 0 14px}#fc-report .rp-rew span{background:#F1E6D4;border-radius:999px;padding:4px 10px;font-weight:700;font-size:13px}
#fc-report .rp-text p{margin:6px 0;color:var(--ink);text-align:left}#fc-report .q{font-weight:700;margin:6px 0 8px}
.ach{display:flex;gap:8px;justify-content:center}
`;

let tab = 'timer';
function buildUI() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const w = document.createElement('button'); w.id = 'watch'; w.setAttribute('aria-label', 'Open the focus timer');
  w.innerHTML = `<svg class="ring" viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="5"/><circle id="w-arc" cx="22" cy="22" r="18" fill="none" stroke="#E8B04A" stroke-width="5" stroke-linecap="round" transform="rotate(-90 22 22)" stroke-dasharray="113.1" stroke-dashoffset="0"/></svg>
    <span><span class="tm" id="w-tm">25:00</span><span class="md" id="w-md">Focus</span></span><span class="go" id="w-go">Start</span>`;
  ($('dock') || document.body).appendChild(w);
  w.onclick = (e) => { if (e.target.id === 'w-go') { e.stopPropagation(); const T = F.T; if (T.state === 'running') { if (S.settings.strict && T.mode === 'focus') return toast('Strict mode is on: no pausing'); pause(); pauseMenu(e.target); } else start(); return; } openPanel('timer'); };
  const p = document.createElement('div'); p.className = 'wp'; p.id = 'wp';
  p.innerHTML = `<div class="wp-h"><h2>Field watch</h2><button class="x2" id="wp-x" aria-label="Close">×</button></div>
    <div class="tabs" role="tablist">${['timer', 'planner', 'stats', 'badges', 'settings'].map(t => `<button data-tab="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
    <div class="wp-b" id="wp-b"></div>`;
  document.body.appendChild(p);
  $('wp-x').onclick = () => p.classList.remove('show');
  p.querySelector('.tabs').onclick = (e) => { const t = e.target.closest('[data-tab]')?.dataset.tab; if (t) { tab = t; render(); } };
  const r = document.createElement('div'); r.className = 'modal'; r.id = 'fc-report';
  r.innerHTML = `<div class="card"><svg viewBox="0 0 64 64" width="56" height="56"><rect x="18" y="10" width="28" height="44" rx="6" fill="#3A3A40"/><rect x="30" y="2" width="4" height="12" fill="#3A3A40"/><circle cx="32" cy="40" r="7" fill="#8FA9B4"/><rect x="24" y="18" width="16" height="10" rx="2" fill="#B4C8CE"/></svg>
    <h2>Radio report</h2><div class="rp-text"></div><div class="rp-rew"></div>
    <div class="q">Did you finish what you planned for <span class="rp-task"></span>?</div>
    <div class="ach"><button class="btn" data-ach="yes">Yes</button><button class="btn ghost" data-ach="partly">Partly</button><button class="btn ghost" data-ach="no">Not yet</button></div></div>`;
  document.body.appendChild(r);
  $('wp-b').addEventListener('click', onPanelClick);
  $('wp-b').addEventListener('input', onPanelInput);
  $('wp-b').addEventListener('change', onPanelInput);
}
export function startFirstSession() {
  setMode('focus', 'restart'); F.T.taskId = suggestedTopic()?.id || null; persist(); start(); openPanel('timer');
}
export function openPanel(t) { tab = t || tab; $('wp').classList.add('show'); render(); }

const fmt = (s) => { s = Math.ceil(s); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
function renderClock() {
  const T = F.T, left = currentLeft(), k = T.duration ? left / T.duration : 1;
  $('w-tm').textContent = fmt(left);
  $('w-md').textContent = T.state === 'paused' ? 'Paused' : MODES[T.mode];
  $('w-go').textContent = T.state === 'running' ? 'Pause' : T.state === 'paused' ? 'Resume' : 'Start';
  $('w-arc').setAttribute('stroke-dashoffset', 113.1 * (1 - k));
  $('watch').classList.toggle('break', T.mode !== 'focus');
  document.title = T.state === 'running' ? `${fmt(left)} · ${MODES[T.mode]} · Serengeti` : 'Serengeti Prototype';
  const big = document.getElementById('big-tm'); if (big) { big.textContent = fmt(left); document.getElementById('big-arc').setAttribute('stroke-dashoffset', 723 * (1 - k)); }
  F.game?.onTimer?.(T, left);
}

function render() {
  renderClock();
  if (!$('wp').classList.contains('show')) return;
  document.querySelectorAll('.tabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('wp-b').innerHTML = { timer: viewTimer, planner: viewPlanner, stats: viewStats, badges: viewBadges, settings: viewSettings }[tab]();
  renderClock();
}

function viewTimer() {
  const T = F.T, s = S.settings, run = T.state === 'running' || T.state === 'paused', topic = findTopic(T.taskId) || (T.mode === 'focus' ? findTopic(suggestedTopic()?.id) : null);
  const kindOn = (k) => T.mode === 'focus' && (T.kind || null) === k;
  const opts = allTopics().filter(x => x.topic.done < x.topic.est).map(x => `<option value="${x.topic.id}" ${topic?.topic.id === x.topic.id ? 'selected' : ''}>${esc(x.subject.name)}: ${esc(x.topic.name)}</option>`).join('');
  const reg = topic ? regionForTopic(topic.topic.id) : null;
  return `<div class="chips">
      <button class="chip ${kindOn(null) ? 'on' : ''}" data-act="mode" data-m="focus">Focus ${s.focus}</button>
      <button class="chip ${T.mode === 'short' ? 'on' : ''}" data-act="mode" data-m="short">Short break ${s.short}</button>
      <button class="chip ${T.mode === 'long' ? 'on' : ''}" data-act="mode" data-m="long">Long break ${s.long}</button>
      <button class="chip ${kindOn('restart') ? 'on' : ''}" data-act="mode" data-m="focus" data-k="restart">Restart ${s.restart}</button>
      <button class="chip ${kindOn('deep') ? 'on' : ''}" data-act="mode" data-m="focus" data-k="deep">Deep ${s.deep}</button></div>
    <div class="big"><svg viewBox="0 0 250 250"><circle cx="125" cy="125" r="115" fill="none" stroke="#F1E6D4" stroke-width="14"/>
      <circle id="big-arc" cx="125" cy="125" r="115" fill="none" stroke="${T.mode === 'focus' ? '#B8734E' : '#7C8558'}" stroke-width="14" stroke-linecap="round" transform="rotate(-90 125 125)" stroke-dasharray="723" stroke-dashoffset="0"/></svg>
      <div><div class="tm" id="big-tm">--:--</div><div class="sub">${MODES[T.mode]}${s.strict && T.mode === 'focus' ? ' · strict' : ''}</div></div></div>
    <div class="dots">${Array.from({ length: s.every }, (_, i) => `<i class="${i < (T.cycle || 0) % s.every ? 'on' : ''}"></i>`).join('')}</div>
    ${T.mode === 'focus' ? `<div class="task"><div style="flex:1"><small>Task</small><select data-in="task" ${run ? 'disabled' : ''}><option value="">No task</option>${opts}</select>
      <small>${topic ? `Ranger assignment: ${esc(assignmentFor(topic.topic.id))} · ${esc(reg?.name || '')}` : 'Pick a task to link this session to your plan'}</small></div></div>` :
      `<p style="text-align:center;color:var(--muted)">Rest. The families settle and your ranger heads back to camp.</p>`}
    <div class="ctl">${T.state === 'running' ? `${s.strict && T.mode === 'focus' ? '' : '<button class="btn ghost" data-act="pause">Pause</button>'}` : `<button class="btn" data-act="start">${T.state === 'paused' ? 'Resume' : T.mode === 'focus' ? 'Start focus' : 'Start break'}</button>`}
      ${run ? `<button class="btn ghost" data-act="end">${T.mode === 'focus' ? 'End early' : 'Skip break'}</button>` : T.mode !== 'focus' ? '<button class="btn ghost" data-act="end">Skip break</button>' : ''}</div>
    ${T.mode === 'focus' && run ? `<div class="ints"><span style="font-size:12.5px;color:var(--muted);width:100%;text-align:center">Log an interruption (${T.interruptions.length} so far)</span>${['Phone', 'Someone needed me', 'Lost focus', 'Noise', 'Other'].map(r => `<button data-act="int" data-r="${r}">${r}</button>`).join('')}</div>` : ''}
    ${friendsFocusing()}`;
}
function friendsFocusing() {
  const fs = (F.game?.visibleFriends ? F.game.visibleFriends() : []).filter(f => f.focusLeft > 0);
  if (!fs.length) return '';
  return `<div class="sec">Friends focusing now</div>${fs.map(f => `<div class="row2"><label><b>${esc(F.game.fname ? F.game.fname(f) : f.name)}</b><small>${Math.ceil(f.focusLeft / 60)} min left · ${esc(f.regionName)}</small></label><button class="btn ghost" data-act="together" data-f="${esc(f.id)}">Focus together</button></div>`).join('')}`;
}

function viewPlanner() {
  const { days, sessionsPerWeek } = weekPlan(), s = S.settings;
  const subj = S.plan.map(sub => {
    const days2 = Math.ceil((new Date(sub.deadline) - Date.now()) / DAY), total = sub.topics.reduce((a, t) => a + t.est, 0), done = sub.topics.reduce((a, t) => a + t.done, 0);
    return `<div class="subj"><h4>${esc(sub.name)} <span style="font:600 12px system-ui;color:var(--muted)">${sub.difficulty}</span><span style="flex:1"></span><button class="mini" data-act="delsub" data-s="${sub.id}" title="Remove subject">Remove</button></h4>
      <div class="meta">Due ${new Date(sub.deadline).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · ${days2} days left · ${Math.round(done)} of ${total} sessions</div>
      ${sub.topics.map(t => `<div class="tp"><span style="flex:1">${esc(t.name)}</span><span class="bar"><i style="width:${t.done / t.est * 100}%"></i></span><span style="font-size:12px;color:var(--muted);min-width:42px">${Math.round(t.done)}/${t.est}</span><button data-act="starttopic" data-t="${t.id}" ${t.done >= t.est ? 'disabled' : ''}>Start</button></div>`).join('')}
      <form class="addform" data-form="topic" data-s="${sub.id}"><input name="name" placeholder="Add a topic" required><input name="est" type="number" min="1" max="20" value="2" style="max-width:70px" title="Sessions"><button class="btn ghost">Add</button></form></div>`;
  }).join('');
  const week = days.map(d => `<div class="d"><b>${d.name} ${d.date.getDate()}</b>${d.rest ? '<small style="color:var(--muted)">Rest day</small>' : !d.slots.length ? '<small style="color:var(--muted)">Not free</small>' : ''}
    ${d.blocks.map(b => `<div class="blk ${b.sub.difficulty}" data-act="starttopic" data-t="${b.t.id}"><b>${b.time}</b> ${esc(b.sub.name)}<small>${esc(b.t.name)} · ${b.n} session${b.n > 1 ? 's' : ''}</small></div>`).join('')}</div>`).join('');
  return `<div class="sec" style="margin-top:0">This week</div><p style="margin:0 0 8px;color:var(--muted);font-size:13px">${sessionsPerWeek} sessions planned, about 70% of your ${s.weekHours} hours, so the first week is achievable. Nearest deadlines and hardest subjects come first, the hardest work sits in your ${esc(s.sharpest)} slot, and topics are spread across days. Tap a block to start it.</p>
    <div class="week">${week}</div>
    <div class="sec">Subjects and topics</div>${subj}
    <form class="addform" data-form="subject"><input name="name" placeholder="New subject or project" required><input name="deadline" type="date" required value="${dateIn(30)}"><select name="difficulty"><option>easy</option><option selected>medium</option><option>hard</option></select><button class="btn">Add subject</button></form>`;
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
  const range = (k, label, min, max, step, unit, hint = '') => `<div class="row2"><label for="s-${k}">${label}<small>${hint}</small></label><input id="s-${k}" type="range" data-set="${k}" min="${min}" max="${max}" step="${step}" value="${s[k]}"><output>${s[k]}${unit}</output></div>`;
  const sw = (k, label, hint = '') => `<div class="row2"><label for="s-${k}">${label}<small>${hint}</small></label><input id="s-${k}" class="sw" type="checkbox" data-set="${k}" ${s[k] ? 'checked' : ''}></div>`;
  const sel = (k, label, opts, hint = '') => `<div class="row2"><label for="s-${k}">${label}<small>${hint}</small></label><select id="s-${k}" data-set="${k}">${opts.map(([v, t]) => `<option value="${v}" ${String(s[k]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
  return `<div class="sec" style="margin-top:0">Your ranger</div>
    <div class="row2"><label for="s-name">Your name<small>Use your own name. Friends with the same name are shown with their surname initial.</small></label>
      <span style="display:flex;gap:6px"><input id="s-name" maxlength="16" value="${esc(S.name || '')}" style="font:inherit;font-size:16px;padding:6px 10px;border-radius:10px;border:2px solid var(--line);width:140px"><button class="btn ghost" data-act="rename">Save</button></span></div>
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
    ${sw('notify', 'Notifications', 'Tell me when a session or break ends while the app is in the background')}${sw('wake', 'Keep the screen awake while focusing')}${sw('reduceMotion', 'Reduce motion', 'Calmer animals and camera')}
    <div class="sec">Study plan</div>
    ${range('weekHours', 'Hours a week', 2, 40, 1, ' h')}${sel('sharpest', 'When your mind is sharpest', [['early morning', 'Early morning'], ['late morning', 'Late morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening'], ['late night', 'Late night']])}
    <div class="row2"><label>Rest days<small>Kept empty in your plan</small></label><span class="chips" style="justify-content:flex-end">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<button class="chip ${(s.restDays || [s.restDay]).includes(d) ? 'on' : ''}" data-act="rest" data-d="${d}" style="padding:4px 8px">${d}</button>`).join('')}</span></div>
    <div class="sec">Progress</div><div class="row2"><label>Start again<small>Clears your sessions, plan and game progress in this browser</small></label><button class="btn ghost" data-act="reset">Reset</button></div>`;
}

function onPanelInput(e) {
  const k = e.target.dataset.set, T = F.T;
  if (k) {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' ? +e.target.value : e.target.value;
    S.settings[k] = v; set('settings', S.settings);
    const out = e.target.parentElement.querySelector('output'); if (out) out.textContent = v + ({ focus: ' min', short: ' min', long: ' min', deep: ' min', restart: ' min', every: ' sessions', goal: ' sessions', weekHours: ' h' }[k] || '');
    if (['focus', 'short', 'long', 'deep', 'restart'].includes(k) && T.state === 'idle') setMode(T.mode, T.kind);
    if (k === 'notify' && v && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    if (['ambience', 'volume', 'ambienceOnBreak', 'ambientOn', 'animalsOn'].includes(k)) ambience.update();
    if (e.type === 'change' && e.target.tagName === 'SELECT') render();
    return;
  }
  if (e.target.dataset.in === 'task') { T.taskId = e.target.value || null; persist(); render(); }
}
function onPanelClick(e) {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, T = F.T;
  if (a === 'mode') { if (T.state === 'running' && !confirm('Stop the current timer?')) return; setMode(b.dataset.m, b.dataset.k); }
  else if (a === 'start') start();
  else if (a === 'pause') { pause(); pauseMenu(b); }
  else if (a === 'end') endEarly();
  else if (a === 'int') logInterruption(b.dataset.r);
  else if (a === 'starttopic') { if (T.state === 'running') return toast('Finish or end the current session first'); setMode('focus'); T.taskId = b.dataset.t; persist(); tab = 'timer'; start(); }
  else if (a === 'together') { const f = F.game.friends.find(x => x.id === b.dataset.f); if (T.state !== 'running') { setMode('focus'); start(); } T.together = f.id; persist(); toast(`Focusing alongside ${F.game.fname ? F.game.fname(f) : f.name}`); }
  else if (a === 'delsub') { if (confirm('Remove this subject and its topics?')) { S.plan = S.plan.filter(s => s.id !== b.dataset.s); set('plan', S.plan); render(); } }
  else if (a === 'rest') { const cur = S.settings.restDays || [S.settings.restDay]; S.settings.restDays = cur.includes(b.dataset.d) ? cur.filter(x => x !== b.dataset.d) : [...cur, b.dataset.d]; set('settings', S.settings); render(); }
  else if (a === 'rename') { const v = (document.getElementById('s-name').value || '').trim().slice(0, 16); if (!v) return toast('Please enter a name'); set('name', v); toast(`You are Ranger ${v}`); render(); }
  else if (a === 'reset') { if (confirm('Clear all progress in this browser?')) { try { localStorage.clear(); } catch (err) { /* ignore */ } location.href = location.pathname; } }
}
document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-form]'); if (!f) return;
  e.preventDefault();
  const d = Object.fromEntries(new FormData(f));
  if (f.dataset.form === 'subject') S.plan.push({ id: 's' + Date.now(), name: d.name.slice(0, 40), deadline: d.deadline, difficulty: d.difficulty, topics: [] });
  else { const sub = S.plan.find(s => s.id === f.dataset.s); sub.topics.push({ id: 't' + Date.now(), name: d.name.slice(0, 50), est: Math.max(1, +d.est || 1), done: 0 }); }
  set('plan', S.plan); render();
});
