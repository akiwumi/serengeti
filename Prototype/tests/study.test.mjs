import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession, changeSession, creditSession, migrateStudy, reflect } from '../src/study-store.mjs';
import { makePlan, recoverBlock, localDay } from '../src/planner.mjs';

const start = new Date(2026, 11, 1, 9).getTime();

test('expiry credits the deadline exactly once before the report is read', () => {
  const timer = createSession({ id: 'one', minutes: 10, now: start });
  const state = { timer, sessions: [], plan: [] };
  assert.equal(creditSession(state, start + 599_000), false);
  assert.equal(creditSession(state, start + 900_000), true);
  assert.equal(creditSession(state, start + 900_000), false);
  assert.equal(state.sessions[0].end, start + 600_000);
  assert.equal(state.sessions[0].focusedSeconds, 600);
  assert.equal(state.habitatEvents[0].sessionId, 'one');
  assert.equal(state.reports.one.read, false);
  reflect(state, 'one', 'skip');
  assert.equal(state.reports.one.read, true);
  assert.equal(state.habitatEvents.length, 1);
});

test('paused time is excluded and a restarted plan keeps its block', () => {
  const timer = createSession({ id: 'two', minutes: 25, now: start, blockId: 'block' });
  changeSession(timer, 'pause', start + 120_000);
  changeSession(timer, 'resume', start + 1_200_000);
  const state = { timer, sessions: [], plan: [], blocks: [{ id: 'block', status: 'planned' }] };
  creditSession(state, start + 1_260_000, true);
  assert.equal(state.sessions[0].focusedSeconds, 180);
  assert.equal(state.sessions[0].outcome, 'endedEarly');
  assert.equal(state.sessions[0].blockId, 'block');
  assert.equal(state.blocks[0].status, 'planned');
});

test('legacy history, balances and pending completion survive import replay', () => {
  const state = { coins: 93, sessions: [{ start: start - 60_000, end: start, minutes: 1 }],
    timer: { mode: 'focus', state: 'done', started: start, duration: 600, left: 0, endAt: start + 600_000 } };
  migrateStudy(state, start + 700_000);
  const first = structuredClone(state);
  migrateStudy(state, start + 800_000);
  assert.deepEqual(state, first);
  assert.equal(state.sessions.length, 2);
  assert.equal(state.habitatEvents.length, 1);
  assert.ok(state.coins >= 93);
});

test('limited availability places only what fits and preserves placement IDs', () => {
  const day = localDay(start);
  const input = {
    now: start, days: 7, minutes: 25, breakMinutes: 5,
    availability: [{ date: day, start: '09:00', end: '10:10' }, { date: day, start: '09:15', end: '10:05' }],
    subjects: [{ id: 'bio', deadline: day, difficulty: 'hard', topics: [{ id: 'cells', targetMinutes: 480 }] }],
  };
  const result = makePlan(input);
  assert.equal(result.placedMinutes, 50);
  assert.equal(result.unplacedMinutes, 430);
  assert.equal(result.blocks.length, 2);
  assert.deepEqual(makePlan({ ...input, blocks: result.blocks }).blocks, result.blocks);
  assert.equal(makePlan({ ...input, restDays: [new Date(start).getDay()] }).blocks.length, 0);
});

test('a missed block moves only into available time before its deadline', () => {
  const day = localDay(start);
  const block = { id: 'missed', start: start - 3_600_000, minutes: 25, deadline: day, status: 'missed' };
  const options = { now: start, days: 7, breakMinutes: 5, availability: [{ date: day, start: '10:00', end: '10:30' }] };
  const moved = recoverBlock(block, [block], options);
  assert.equal(moved.id, block.id);
  assert.equal(moved.start, new Date(2026, 11, 1, 10).getTime());
  assert.equal(recoverBlock(block, [block], { ...options, availability: [] }), null);
});

test('calendar conflicts consume time without removing pinned blocks', () => {
  const day = localDay(start);
  const plan = {
    now: start, minutes: 25, breakMinutes: 5, availability: [{ date: day, start: '09:00', end: '11:00' }],
    subjects: [{ id: 's', deadline: day, topics: [{ id: 't', targetMinutes: 120 }] }],
    busy: [{ start: start + 30 * 60_000, end: start + 90 * 60_000 }],
  };
  const result = makePlan(plan);
  assert.deepEqual(result.blocks.map(block => block.start), [start, start + 90 * 60_000]);
  const pinned = { ...result.blocks[0], pinned: true };
  assert.ok(makePlan({ ...plan, availability: [], blocks: [pinned] }).blocks.some(block => block.id === pinned.id));
  plan.subjects[0].topics[0].status = 'done';
  assert.equal(makePlan({ ...plan, blocks: result.blocks }).blocks.length, 0);
});
