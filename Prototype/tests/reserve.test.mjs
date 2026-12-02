import test from 'node:test';
import assert from 'node:assert/strict';
import { migrationStep, reserveHistory } from '../src/habitat.mjs';
import { claimReward, placeStation, rewardProgress } from '../src/rewards.mjs';

const territories = {
  seronera: { food: 20, water: true, capacity: 2, species: ['zebra'], routes: ['moru'] },
  moru: { food: 90, water: true, capacity: 1, species: ['zebra'], routes: ['seronera'] },
};
const family = { id: 'starter-family', name: 'Kito', species: 'zebra', region: 'seronera' };

test('migration preserves identity, respects capacity and replays once', () => {
  assert.equal(migrationStep(family, territories, { moru: 1 })?.region, 'seronera');
  const event = { id: 'gain', familyId: family.id, growth: 2700, end: Date.UTC(2026, 11, 1), region: 'seronera' };
  const reserve = reserveHistory(family, [event, event], territories);
  assert.equal(reserve.family.name, 'Kito');
  assert.equal(reserve.family.region, 'moru');
  assert.equal(reserve.stage, 'Juvenile');
  assert.equal(reserve.migrations.length, 1);
});

test('station claim and placement are unique and validate an approved plot', () => {
  const config = { firstStation: { blocks: 3, days: 2, minutes: 45 }, extraStation: { blocks: 3 },
    rover: { rank: 3 }, boat: { region: 'west', blocks: 2 }, plots: { seronera: [{ id: 'camp' }] } };
  const state = { sessions: [
    { outcome: 'completed', localDate: '2026-12-01', focusedSeconds: 900 },
    { outcome: 'completed', localDate: '2026-12-01', focusedSeconds: 900 },
    { outcome: 'completed', localDate: '2026-12-02', focusedSeconds: 900 },
  ] };
  assert.equal(rewardProgress(state, config, 'station:seronera', 0, []).available, true);
  assert.equal(claimReward(state, config, 'station:seronera', 0, []), true);
  assert.equal(claimReward(state, config, 'station:seronera', 0, []), false);
  assert.equal(placeStation(state, config, 'seronera', 'invalid'), false);
  assert.equal(placeStation(state, config, 'seronera', 'camp'), true);
  assert.equal(placeStation(state, config, 'seronera', 'camp'), false);
});
