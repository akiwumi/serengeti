const preferences = ['availability', 'restDays', 'restDay', 'focus', 'short', 'long', 'sharpest', 'every', 'goal'];
const profile = ['name', 'avatar', 'personality', 'studyFamily'];
const reserve = ['owned', 'equip', 'inv', 'visited', 'rankFloor', 'fams', 'plots', 'troughs', 'feeds', 'harvests', 'snares', 'surveys', 'notes'];
const pick = (state, keys) => Object.fromEntries(keys.filter(key => state[key] !== undefined).map(key => [key, state[key]]));
const sum = (items, cur) => items.filter(item => item.cur === cur).reduce((total, item) => total + item.amt, 0);
const validId = value => typeof value === 'string' && value.length > 0 && value.length <= 200 &&
  !['__proto__', 'constructor', 'prototype'].includes(value);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const order = (a, b) => a.localeCompare(b);

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (object(value)) return Object.fromEntries(Object.keys(value).sort(order).map(key => [key, canonical(value[key])]));
  return value;
}

function versionFor(value) {
  // A local comparison token for detecting edits since the last shared copy.
  const text = JSON.stringify(canonical(value));
  let hash = 2166136261;
  for (let index = 0; index < text.length; index++) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  return (hash >>> 0).toString(16);
}

export function makeBackup(state, now = Date.now()) {
  return structuredClone({
    format: 'serengeti-study-backup', version: 1, savedAt: now, plan: state.plan || [], blocks: state.blocks || [],
    preferences: pick(state.settings || {}, preferences), profile: pick(state, profile), reserve: pick(state, reserve),
    sessions: state.sessions || [], habitatEvents: state.habitatEvents || [], reports: state.reports || {},
    earnedRewards: state.earnedRewards || {}, ledger: state.ledger || [],
    wallet: { coins: state.coins || 0, seeds: state.seeds || 0, xp: state.xp || 0 },
  });
}

function verify(backup) {
  const validItems = (items, check) => Array.isArray(items) && items.length <= 100_000 && items.every(check);
  if (!object(backup) || backup.format !== 'serengeti-study-backup' || backup.version !== 1 ||
    !Number.isFinite(backup.savedAt) || !object(backup.preferences) || !object(backup.profile) ||
    !object(backup.reserve) || !object(backup.earnedRewards) || !object(backup.reports) ||
    !object(backup.wallet) || !Number.isFinite(backup.wallet.coins) || !Number.isFinite(backup.wallet.seeds) ||
    !validItems(backup.plan, item => object(item) && validId(item.id) && typeof item.name === 'string' &&
      validItems(item.topics, topic => object(topic) && validId(topic.id) && typeof topic.name === 'string')) ||
    !validItems(backup.blocks, item => object(item) && validId(item.id) && Number.isFinite(item.start) && item.minutes > 0) ||
    !validItems(backup.sessions, item => object(item) && validId(item.id) && Number.isFinite(item.end) && Number.isFinite(item.minutes)) ||
    !validItems(backup.habitatEvents, item => object(item) && validId(item.id) && Number.isFinite(item.end) && Number.isFinite(item.growth)) ||
    !validItems(backup.ledger, item => object(item) && Number.isFinite(item.t) &&
      Number.isFinite(item.amt) && ['coins', 'seeds'].includes(item.cur) && typeof item.reason === 'string')) {
    throw new Error('This file is not a valid Serengeti backup.');
  }
  const family = backup.profile.studyFamily;
  if (family && (!object(family) || !validId(family.id) || !['zebra', 'giraffe', 'elephant'].includes(family.species) ||
    typeof family.name !== 'string')) throw new Error('The saved family could not be restored.');
  if ((backup.preferences.availability !== undefined && !validItems(backup.preferences.availability, item =>
    object(item) && typeof item.start === 'string' && typeof item.end === 'string')) ||
    (backup.preferences.restDays !== undefined && !Array.isArray(backup.preferences.restDays)) ||
    ['focus', 'short', 'long', 'every', 'goal'].some(key => backup.preferences[key] !== undefined &&
      (!Number.isFinite(backup.preferences[key]) || backup.preferences[key] < 1))) {
    throw new Error('The saved study preferences could not be restored.');
  }
}

function preferencesOf(backup) {
  return { plan: backup.plan, preferences: backup.preferences };
}

function choose(local, remote, base, empty, resolution) {
  const here = versionFor(local), there = versionFor(remote);
  if (here === there) return 'local';
  if (base === here || empty) return 'incoming';
  if (base === there) return 'local';
  return resolution || 'conflict';
}

function mergeById(local, remote, id = item => item.id) {
  const records = new Map(local.map(item => [id(item), item]));
  const additions = [];
  for (const item of remote) {
    if (records.has(id(item))) continue;
    records.set(id(item), item);
    additions.push(item);
  }
  return { records: [...records.values()], additions };
}

const ledgerId = item => item.id || `legacy-wallet:${item.t}:${item.cur}:${item.amt}:${item.reason}`;

function patrolMinutes(sessions) {
  const totals = {};
  for (const session of sessions) {
    if (session.legacy || !session.region || !session.patrol || !validId(session.region) || !validId(session.patrol)) continue;
    const region = (totals[session.region] ||= {});
    region[session.patrol] = (region[session.patrol] || 0) + session.minutes;
  }
  return totals;
}

function mergeSurveys(local, incoming, sessions) {
  const a = patrolMinutes(local.sessions), b = patrolMinutes(incoming.sessions), totals = patrolMinutes(sessions);
  const surveys = {};
  const localSurveys = local.reserve.surveys || {}, remoteSurveys = incoming.reserve.surveys || {};
  const regions = new Set([...Object.keys(localSurveys), ...Object.keys(remoteSurveys), ...Object.keys(totals)]);
  for (const region of regions) {
    if (!validId(region)) continue;
    const names = new Set([...Object.keys(localSurveys[region] || {}), ...Object.keys(remoteSurveys[region] || {}), ...Object.keys(totals[region] || {})]);
    surveys[region] = Object.fromEntries([...names].filter(validId).map(name => {
      const localLegacy = (localSurveys[region]?.[name] || 0) - (a[region]?.[name] || 0);
      const remoteLegacy = (remoteSurveys[region]?.[name] || 0) - (b[region]?.[name] || 0);
      return [name, Math.max(0, localLegacy, remoteLegacy) + (totals[region]?.[name] || 0)];
    }));
  }
  return surveys;
}

export function mergeBackup(draft, backup, resolution) {
  verify(backup);
  backup = structuredClone(backup);
  const local = makeBackup(draft);
  const stale = draft.backupRestoredAt > backup.savedAt;
  const planChoice = choose(preferencesOf(local), preferencesOf(backup), stale ? null : draft.backupBase?.plan,
    local.plan.length === 0 && (local.preferences.availability || []).length === 0 && !draft.backupBase, resolution);
  const profileChoice = choose(local.profile, backup.profile, stale ? null : draft.backupBase?.profile,
    !local.profile.name && !local.profile.studyFamily && !draft.backupBase, resolution);
  if (planChoice === 'conflict' || profileChoice === 'conflict') return { conflict: true };
  if (planChoice === 'incoming') {
    draft.plan = backup.plan;
    Object.assign(draft.settings ||= {}, pick(backup.preferences, preferences));
    const activeBlock = local.blocks.find(block => block.id === draft.timer?.blockId && ['running', 'paused'].includes(draft.timer.state));
    draft.blocks = mergeById(activeBlock ? [activeBlock] : [], backup.blocks).records;
  }
  if (profileChoice === 'incoming') {
    for (const key of profile) delete draft[key];
    Object.assign(draft, pick(backup.profile, profile));
  }

  draft.sessions = mergeById(local.sessions, backup.sessions).records.sort((a, b) => a.end - b.end);
  draft.habitatEvents = mergeById(local.habitatEvents, backup.habitatEvents).records;
  for (const [id, report] of Object.entries(backup.reports)) {
    if (!draft.sessions.some(session => session.id === id) || !object(report)) continue;
    const current = (draft.reports ||= {})[id];
    if (!current || report.read && !current.read) draft.reports[id] = report;
  }
  const ledger = mergeById(local.ledger, backup.ledger, ledgerId);
  draft.ledger = ledger.records.sort((a, b) => b.t - a.t);
  for (const cur of ['coins', 'seeds']) {
    draft[cur] = local.sessions.length || local.ledger.some(item => item.id !== 'welcome-coins') || draft.backupBase ?
      (draft[cur] || 0) + sum(ledger.additions, cur) : backup.wallet[cur];
  }
  draft.focusMinutes = draft.sessions.reduce((total, item) => total + item.minutes, 0);
  draft.focusCount = draft.sessions.filter(item => item.outcome === 'completed').length;
  const earnedXP = items => items.reduce((total, item) => total + (item.xp || 0), 0);
  const legacyXP = Math.max(0, local.wallet.xp - earnedXP(local.habitatEvents), (backup.wallet.xp || 0) - earnedXP(backup.habitatEvents));
  draft.xp = legacyXP + earnedXP(draft.habitatEvents);
  const inboundReserve = pick(backup.reserve, reserve);
  if (!local.sessions.length && !local.reserve.owned?.length) Object.assign(draft, inboundReserve);
  for (const key of ['owned', 'visited']) draft[key] = [...new Set([...(draft[key] || []), ...(inboundReserve[key] || [])])];
  draft.rankFloor = Math.max(draft.rankFloor || 0, inboundReserve.rankFloor || 0);
  draft.surveys = mergeSurveys(local, backup, draft.sessions);
  draft.earnedRewards = { ...draft.earnedRewards };
  for (const [id, reward] of Object.entries(backup.earnedRewards)) {
    if (!validId(id) || !object(reward) || reward.id !== id || reward.claimId !== `claim:${id}`) continue;
    const owned = draft.earnedRewards[id];
    draft.earnedRewards[id] = owned?.plot || !reward.plot && owned ? owned : reward;
  }
  draft.backupBase = { plan: versionFor(preferencesOf(backup)), profile: versionFor(backup.profile) };
  draft.backupRestoredAt = Math.max(draft.backupRestoredAt || 0, backup.savedAt);
  return { conflict: false };
}
