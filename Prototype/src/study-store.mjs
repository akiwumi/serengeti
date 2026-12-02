import { localDay } from './planner.mjs';
import { trackStudy } from './study-metrics.mjs';

export function newId() {
  if (globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
  return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join('');
}

export function createSession({ id, minutes, now = Date.now(), subject, topic, blockId = null, region = 'seronera', patrol = null, together = null }) {
  const duration = Math.round(minutes * 60);
  if (!id || !Number.isFinite(duration) || duration < 60 || duration > 7_200) throw new RangeError('Invalid focus session');
  return { id, mode: 'focus', state: 'running', duration, left: duration, endAt: now + duration * 1000,
    started: now, accumulated: 0, resumedAt: now, date: localDay(now),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, taskId: topic?.id ?? null,
    subjectId: subject?.id ?? null, subject: subject?.name ?? null, topic: topic?.name ?? null, blockId,
    region, patrol, together, interruptions: [] };
}

export function secondsLeft(timer, now = Date.now()) {
  return timer.state === 'running' ? Math.min(timer.duration, Math.max(0, (timer.endAt - now) / 1000)) : timer.left;
}

export function changeSession(timer, action, now = Date.now()) {
  if (action === 'pause' && timer.state === 'running' && now < timer.endAt) {
    timer.left = secondsLeft(timer, now);
    timer.accumulated = timer.duration - timer.left;
    timer.state = 'paused';
    timer.endAt = 0;
    return true;
  }
  if (action === 'resume' && timer.state === 'paused') {
    timer.endAt = now + timer.left * 1000;
    timer.resumedAt = now;
    timer.state = 'running';
    return true;
  }
  return false;
}

export function creditSession(state, now = Date.now(), early = false) {
  const timer = state.timer;
  if (!timer?.id || !['running', 'paused', 'done'].includes(timer.state) || timer.mode !== 'focus') return false;
  if (!early && (timer.state === 'paused' || (timer.state === 'running' && now < timer.endAt))) return false;
  const alreadySaved = (state.sessions ||= []).some(session => session.id === timer.id);
  const endedEarly = early && (timer.state === 'paused' || now < timer.endAt);
  const end = endedEarly ? now : (timer.endAt || now);
  const focusedSeconds = endedEarly ? Math.floor(timer.duration - secondsLeft(timer, now)) : timer.duration;
  timer.state = endedEarly ? 'endedEarly' : 'completed';
  timer.accumulated = focusedSeconds;
  timer.left = 0;
  if (alreadySaved || focusedSeconds <= 0) return true;

  const session = {
    id: timer.id, start: timer.started, end, plannedSeconds: timer.duration, focusedSeconds, minutes: focusedSeconds / 60,
    localDate: timer.date, timeZone: timer.timeZone, outcome: timer.state, subjectId: timer.subjectId,
    subject: timer.subject, taskId: timer.taskId, topic: timer.topic, blockId: timer.blockId, region: timer.region,
    patrol: timer.patrol, copatrolRoomId: timer.together || null, interruptions: timer.interruptions.length,
    reasons: timer.interruptions.map(item => item.reason),
  };
  const minutes = focusedSeconds / 60;
  const growth = focusedSeconds;
  const coins = Math.round(minutes * .8);
  const xp = Math.round(minutes * 1.6);
  const event = { id: `habitat:${session.id}`, sessionId: session.id, end, growth, region: timer.region,
    familyId: state.studyFamily?.id || 'starter-family', family: state.studyFamily ? { ...state.studyFamily } : null,
    outcome: 'calf-growth', coins, xp };
  // the credited Coins travel with the session and its report, so the report can say "+8 Coins"
  session.coins = coins;
  state.sessions.push(session);
  (state.habitatEvents ||= []).push(event);
  state.focusMinutes = (state.focusMinutes || 0) + minutes;
  state.focusCount = (state.focusCount || 0) + (endedEarly ? 0 : 1);
  state.coins = (state.coins || 0) + coins;
  (state.reports ||= {})[session.id] = { read: false, reflection: null, coins, balance: state.coins, growth, xp,
    minutes, region: timer.region ?? null, patrol: timer.patrol ?? null, patrolPicked: Boolean(timer.patrolPicked) };
  state.xp = (state.xp || 0) + xp;
  if (coins) (state.ledger ||= []).unshift({ id: `focus:${session.id}`, t: end, cur: 'coins', amt: coins, reason: `Focus session · ${Math.round(minutes)} min` });
  if (timer.together && !endedEarly) state.together = (state.together || 0) + 1;
  if (timer.patrol) {
    const surveys = ((state.surveys ||= {})[timer.region] ||= {});
    surveys[timer.patrol] = (surveys[timer.patrol] || 0) + minutes;
    state.reports[session.id].surveyMinutes = surveys[timer.patrol];
  }
  const block = state.blocks?.find(item => item.id === timer.blockId);
  if (block && !endedEarly) block.status = 'completed';
  if (!endedEarly) trackStudy(state, 'complete', session.id, end, timer.source);
  return true;
}

export function reflect(state, id, action) {
  if (!['yes', 'partly', 'no', 'skip'].includes(action)) return false;
  const report = state.reports?.[id];
  if (!report || report.read) return false;
  const session = state.sessions.find(item => item.id === id);
  const subject = state.plan?.find(item => item.id === session?.subjectId);
  const topic = subject?.topics.find(item => item.id === session.taskId);
  if (topic && action === 'yes') topic.status = 'done';
  if (topic && action === 'partly') topic.status = 'partly';
  if (topic && action === 'no') {
    topic.status = 'inProgress';
    const credited = state.sessions.filter(item => item.taskId === topic.id && !item.legacy)
      .reduce((sum, item) => sum + item.minutes, 0);
    const planned = session.plannedSeconds / 60;
    topic.targetMinutes = Math.max(topic.targetMinutes ?? (topic.est ?? 1) * planned, credited) + planned;
  }
  report.read = true;
  report.reflection = action === 'skip' ? null : action;
  return true;
}

export function migrateStudy(state, now = Date.now()) {
  if (state.studyVersion === 1) return state;
  state.sessions = (state.sessions || []).map((session, index) => ({
    ...session, id: session.id ?? `legacy-session:${session.start}:${session.end}:${index}`, legacy: true,
    focusedSeconds: Math.round(session.minutes * 60), localDate: localDay(session.end),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    subjectId: state.plan?.find(subject => subject.topics.some(topic => topic.id === session.taskId))?.id ?? null,
    outcome: session.outcome === 'ended early' ? 'endedEarly' : session.outcome,
  }));
  for (const subject of state.plan || []) {
    for (const topic of subject.topics) topic.legacyDone = topic.done || 0;
  }
  if (!state.settings?.availability && state.settings?.free) {
    const times = { morning: ['08:00', '11:00'], afternoon: ['14:00', '17:00'], evening: ['18:30', '21:00'] };
    state.settings.availability = Object.entries(state.settings.free).flatMap(([weekday, bands]) =>
      bands.filter(band => times[band]).map(band => ({ weekday, start: times[band][0], end: times[band][1] })));
  }
  const timer = state.timer;
  if (timer?.mode === 'focus' && timer.started > 0 && timer.duration > 0 &&
      (timer.state === 'paused' || (['running', 'done'].includes(timer.state) && timer.endAt > timer.started))) {
    const subject = state.plan?.find(item => item.topics.some(topic => topic.id === timer.taskId));
    Object.assign(timer, { id: `legacy-timer:${timer.started}`, date: localDay(timer.started),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, blockId: null,
      subjectId: subject?.id ?? null, subject: subject?.name ?? null,
      topic: subject?.topics.find(topic => topic.id === timer.taskId)?.name ?? null,
      region: state.patrol?.region ?? 'seronera', patrol: state.patrol?.name ?? null,
      interruptions: timer.interruptions || [] });
    const previous = state.sessions.find(session => session.start === timer.started && session.taskId === timer.taskId);
    if (previous) timer.state = 'completed';
    else creditSession(state, now);
  }
  state.studyVersion = 1;
  return state;
}
