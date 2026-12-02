import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBackup, mergeBackup } from '../src/backup.mjs';
import { createSession, creditSession } from '../src/study-store.mjs';

function state() {
  return { studyVersion: 1, coins: 40, xp: 0, seeds: 0, settings: { badge: true, availability: [] },
    plan: [], sessions: [], blocks: [], shield: { selection: 'private' }, chats: { private: [] }, timer: null };
}

test('portable backup keeps the calf, study records and gains once, with device settings left local', () => {
  const source = state();
  source.studyFamily = { id: 'starter-family', name: 'Kito', species: 'zebra', region: 'seronera' };
  source.timer = createSession({ id: 'one', minutes: 25, now: 1_800_000_000_000 });
  creditSession(source, source.timer.endAt);
  const packed = makeBackup(source);
  assert.equal(packed.timer, undefined);
  assert.equal(packed.shield, undefined);
  assert.equal(packed.chats, undefined);
  assert.equal(packed.preferences.badge, undefined);
  const target = state();
  target.settings.badge = false;
  assert.equal(mergeBackup(target, packed).conflict, false);
  assert.equal(mergeBackup(target, packed).conflict, false);
  assert.equal(target.sessions.length, 1);
  assert.equal(target.habitatEvents.length, 1);
  assert.equal(target.studyFamily.name, 'Kito');
  assert.equal(target.settings.badge, false);
  assert.equal(target.coins, source.coins);
});

test('a concurrent plan edit is presented for explicit resolution and preserves history', () => {
  const source = state(), target = state();
  source.plan = [{ id: 'one', name: 'Biology', topics: [] }];
  target.plan = [{ id: 'one', name: 'Chemistry', topics: [] }];
  const packed = makeBackup(source);
  assert.equal(mergeBackup(target, packed).conflict, true);
  assert.equal(target.plan[0].name, 'Chemistry');
  assert.equal(mergeBackup(target, packed, 'incoming').conflict, false);
  assert.equal(target.plan[0].name, 'Biology');
});

test('an older backup cannot silently undo edits from a newer restore', () => {
  const source = state(), target = state();
  source.plan = [{ id: 'one', name: 'Old plan', topics: [] }];
  const old = makeBackup(source, 1_800_000_000_000);
  source.plan[0].name = 'New plan';
  mergeBackup(target, makeBackup(source, 1_800_000_060_000));
  assert.equal(mergeBackup(target, old).conflict, true);
  assert.equal(target.plan[0].name, 'New plan');
});
