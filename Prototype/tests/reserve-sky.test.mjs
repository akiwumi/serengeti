import assert from 'node:assert/strict';
import test from 'node:test';
import { reserveSkyAt, WEATHER_NAMES } from '../src/reserve-sky.mjs';

const minute = 60_000;
const hour = 60 * minute;
const lateEvening = new Date(2026, 11, 1, 22).getTime();

test('an existing rainy reserve starts the new clock in daylight and rotates through all six conditions', () => {
  const legacySky = { weather: 'rain', until: lateEvening + minute, deck: ['storm'] };
  const initial = reserveSkyAt({}, legacySky, lateEvening);
  assert.equal(initial.time, 'day');
  assert.equal(initial.weather, 'clear');

  const observed = new Set();
  for (let elapsed = 0; elapsed < 25; elapsed++) {
    const saved = structuredClone(initial.schedule);
    const sky = reserveSkyAt({}, saved, lateEvening + elapsed * minute);
    observed.add(sky.weather);
    assert.equal(sky.schedule, saved);
  }
  assert.deepEqual(observed, new Set(Object.keys(WEATHER_NAMES)));
});

test('day length controls the complete cycle in whole hours and updates when changed', () => {
  const settings = { reserveLighting: 'cycle', reserveDayHours: '2' };
  const { schedule } = reserveSkyAt(settings, undefined, lateEvening);
  assert.equal(reserveSkyAt(settings, schedule, lateEvening + 59 * minute).time, 'day');
  assert.equal(reserveSkyAt(settings, schedule, lateEvening + 65 * minute).time, 'golden');
  assert.equal(reserveSkyAt(settings, schedule, lateEvening + 90 * minute).time, 'night');
  assert.equal(reserveSkyAt(settings, schedule, lateEvening + 110 * minute).time, 'dawn');
  assert.equal(reserveSkyAt(settings, schedule, lateEvening + 2 * hour).time, 'day');
  const changed = reserveSkyAt({ reserveLighting: 'cycle', reserveDayHours: '1' }, schedule, lateEvening + 90 * minute);
  assert.equal(changed.time, 'day');
  assert.equal(changed.schedule.weatherStartedAt, schedule.weatherStartedAt);
});

test('fixed weather and lighting persist independently', () => {
  const fixed = { reserveWeather: 'mist', reserveLighting: 'night' };
  const { schedule } = reserveSkyAt(fixed, undefined, lateEvening);
  const tomorrow = lateEvening + 24 * hour;
  assert.equal(reserveSkyAt(fixed, structuredClone(schedule), tomorrow).time, 'night');
  assert.equal(reserveSkyAt(fixed, structuredClone(schedule), tomorrow).weather, 'mist');
  const day = reserveSkyAt({ ...fixed, reserveLighting: 'day' }, schedule, tomorrow);
  assert.equal(day.time, 'day');
  assert.equal(day.weather, 'mist');
  const rotating = { reserveLighting: 'day' };
  const resumed = reserveSkyAt(rotating, day.schedule, tomorrow);
  assert.equal(resumed.weather, 'clear');
  assert.equal(reserveSkyAt(rotating, resumed.schedule, tomorrow + 7 * minute).weather, 'cloudy');
});

test('valid capture presets override the rendering without changing settings', () => {
  const settings = { reserveWeather: 'dust', reserveLighting: 'day', reserveDayHours: '24' };
  const { schedule } = reserveSkyAt(settings, undefined, lateEvening);
  const preview = reserveSkyAt(settings, schedule, lateEvening, { time: 'dawn', weather: 'storm' });
  assert.equal(preview.time, 'dawn');
  assert.equal(preview.weather, 'storm');
  assert.equal(preview.schedule, schedule);
  const invalid = reserveSkyAt(settings, schedule, lateEvening, { time: 'unknown', weather: '__proto__' });
  assert.equal(invalid.time, 'day');
  assert.equal(invalid.weather, 'dust');
});

test('the reserve is lit by day when no lighting has been chosen', () => {
  const { time } = reserveSkyAt({}, null, Date.UTC(2026, 11, 2, 3));
  assert.equal(time, 'day');
});
