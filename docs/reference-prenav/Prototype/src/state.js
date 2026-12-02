// Game state: currencies, XP and rank, unlocked regions, saved per browser.
const KEY = 'serengeti-proto-v1';
const listeners = new Set();

export const S = {
  coins: 40, hay: 3, notes: 0, xp: 0, seeds: 0,
  harvests: 0, snares: 0, feeds: 0, visited: [],
  avatar: null, name: '', ghost: false,   // chosen at first launch
  chats: {}, blocked: [],                 // friend chats, kept in this browser
};
export let RANKS = [];
export let REGIONS = [];

export function init(map) {
  RANKS = map.ranks; REGIONS = map.regions;
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* private mode */ }
  delete S.previewAll;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }

import { rankFromState, ASSIGN, SURVEY_NEED } from './achievements.js?v=2';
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
function emit(ev) { save(); listeners.forEach(f => f(ev)); }

// Every coin and Seed movement is written to the wallet ledger with a reason.
function log(cur, amt, reason) {
  if (!amt) return;
  S.ledger = S.ledger || [];
  S.ledger.unshift({ t: Date.now(), cur, amt, reason });
  if (S.ledger.length > 500) S.ledger.length = 500;
}
export function add(delta = {}, reason = 'Ranger work') {
  const before = rankIndex();
  for (const [k, v] of Object.entries(delta)) S[k] = (S[k] || 0) + v;
  log('coins', delta.coins, reason); log('seeds', delta.seeds, reason);
  const after = rankIndex();
  if (after > before) S.rankFloor = after;
  emit({ promoted: after > before ? after : null });
}
export function spend({ coins = 0, hay = 0, seeds = 0 }, reason = 'Spent') {
  if (S.coins < coins || S.hay < hay || (S.seeds || 0) < seeds) return false;
  S.coins -= coins; S.hay -= hay; S.seeds = (S.seeds || 0) - seeds;
  log('coins', -coins, reason); log('seeds', -seeds, reason);
  emit({}); return true;
}
export function set(k, v) { S[k] = v; emit({}); }
export function reset() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } location.reload(); }
