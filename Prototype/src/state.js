// Game state: currencies, XP and rank, unlocked regions, saved per browser.
import { native } from './native.js?v=3';
import { migrateStudy, newId } from './study-store.mjs';
const KEY = 'serengeti-study-v1';
const LEGACY_KEY = 'serengeti-proto-v1';
const listeners = new Set();
let writeQueue = Promise.resolve();
let repositoryReady = false;
let revision = 0;
const changedAt = new Map();

export const S = {
  coins: 40, hay: 3, notes: 0, xp: 0, seeds: 0,
  harvests: 0, snares: 0, feeds: 0, visited: [],
  avatar: null, name: '', ghost: false,   // chosen at first launch
  chats: {}, blocked: [],                 // friend chats, kept in this browser
};
export let RANKS = [];
export let REGIONS = [];

export async function init(map) {
  RANKS = map.ranks; REGIONS = map.regions;
  const legacy = localStorage.getItem(LEGACY_KEY);
  const local = localStorage.getItem(KEY);
  let saved = local;
  if (native.ios) {
    const reply = await native.request('studyLoad');
    if (reply?.status !== 'ok') throw new Error('Could not open study storage');
    saved = reply.snapshot ?? local;
  }
  const source = saved ?? legacy;
  if (source) Object.assign(S, JSON.parse(source));
  // Profiles from earlier versions already had the navigation tip.
  S.navigationTipSeen ??= source !== null;
  const count = (S.sessions || []).length;
  const total = (S.sessions || []).reduce((value, item) => value + item.minutes, 0);
  migrateStudy(S);
  const imported = S.sessions.slice(0, count);
  if (imported.length !== count || imported.reduce((value, item) => value + item.minutes, 0) !== total ||
    new Set(S.sessions.map(item => item.id)).size !== S.sessions.length) throw new Error('Study history could not be verified');
  delete S.previewAll;
  repositoryReady = true;
  await write(JSON.stringify(S), !saved ? legacy : null);
}

async function write(snapshot, legacy = null) {
  if (!repositoryReady) throw new Error('Study storage is unavailable');
  if (native.ios) {
    const result = await native.request('studySave', { snapshot, legacy });
    if (result?.status !== 'ok') throw new Error('Could not save your study data');
  } else localStorage.setItem(KEY, snapshot);
}

function enqueue(work) {
  const pending = writeQueue.then(work);
  writeQueue = pending.catch(() => {});
  return pending;
}

export function updateStudy(change) {
  const run = async () => {
    const startedAt = revision;
    const draft = structuredClone(S);
    if (!native.ios) {
      const current = localStorage.getItem(KEY);
      if (current) Object.assign(draft, JSON.parse(current));
    }
    const before = JSON.stringify(draft);
    if (!change(draft)) return false;
    const rank = rankFromState(draft);
    const previousRank = rankIndex();
    if (rank > previousRank) draft.rankFloor = rank;
    const after = JSON.stringify(draft);
    if (before !== after) await write(after);
    for (const [key, value] of Object.entries(draft)) {
      if ((changedAt.get(key) || 0) <= startedAt) S[key] = value;
    }
    for (const key of Object.keys(S)) {
      if (!(key in draft) && (changedAt.get(key) || 0) <= startedAt) delete S[key];
    }
    listeners.forEach(fn => fn({ promoted: rank > previousRank ? rank : null, study: true }));
    return true;
  };
  return enqueue(() => !native.ios && navigator.locks ? navigator.locks.request(KEY, run) : run());
}

function save() {
  enqueue(() => write(JSON.stringify(S))).catch(error => {
    console.error(error);
    window.dispatchEvent(new CustomEvent('study-storage-error', { detail: error.message }));
  });
}

import { rankFromState, ASSIGN, SURVEY_NEED } from './achievements.js?v=3';
export function rankIndex() { return rankFromState(S); }
// A region opens only when both are achieved: the rank it needs, and every survey
// in the region before it. There is no way round this.
export function surveysDone(key) {
  const list = (ASSIGN[key] || []).slice(0, 3), sv = (S.surveys || {})[key] || {};
  return { done: list.filter(n => (sv[n] || 0) >= SURVEY_NEED).length, need: list.length };
}
export function regionLock(region) {
  const prev = REGIONS.find(r => r.rank === region.rank - 1) || null;
  const rankOk = rankIndex() >= region.rank, surveys = prev ? surveysDone(prev.key) : { done: 0, need: 0 };
  return { rankOk, prev, surveys, open: rankOk && surveys.done >= surveys.need };
}
export function isOpen(region) { return regionLock(region).open; }
export function onChange(fn) { listeners.add(fn); }
function emit(ev, keys) {
  revision++;
  for (const key of keys) changedAt.set(key, revision);
  save();
  listeners.forEach(f => f(ev));
}

// Every coin and Seed movement is written to the wallet ledger with a reason.
function log(cur, amt, reason) {
  if (!amt) return;
  S.ledger = S.ledger || [];
  S.ledger.unshift({ id: newId(), t: Date.now(), cur, amt, reason });
}
export function add(delta = {}, reason = 'Ranger work') {
  const before = rankIndex();
  for (const [k, v] of Object.entries(delta)) S[k] = (S[k] || 0) + v;
  log('coins', delta.coins, reason); log('seeds', delta.seeds, reason);
  const after = rankIndex();
  if (after > before) S.rankFloor = after;
  emit({ promoted: after > before ? after : null }, [...Object.keys(delta), 'ledger', 'rankFloor']);
}
export function spend({ coins = 0, hay = 0, seeds = 0 }, reason = 'Spent') {
  if (S.coins < coins || S.hay < hay || (S.seeds || 0) < seeds) return false;
  S.coins -= coins; S.hay -= hay; S.seeds = (S.seeds || 0) - seeds;
  log('coins', -coins, reason); log('seeds', -seeds, reason);
  emit({}, ['coins', 'hay', 'seeds', 'ledger']); return true;
}
export function set(k, v) { S[k] = v; emit({ key: k }, [k]); }
export async function reset() {
  await writeQueue;
  if (native.ios) {
    const reply = await native.request('studyReset');
    if (reply?.status !== 'ok') throw new Error('Could not reset study storage');
  }
  localStorage.removeItem(KEY);
  localStorage.removeItem(LEGACY_KEY);
  location.reload();
}
