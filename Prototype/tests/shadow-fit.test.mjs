import assert from 'node:assert/strict';
import test from 'node:test';
import { snapShadowCenter, shadowSpanFor, SHADOW_STEPS } from '../src/shadow-fit.mjs';

// the map's daytime sun: 58° up, 140° round
const el = 58 * Math.PI / 180, az = 140 * Math.PI / 180;
const sun = { x: Math.cos(el) * Math.cos(az), y: Math.sin(el), z: Math.cos(el) * Math.sin(az) };
const texel = (2 * 175) / 1024;

// light-space right/up axes, the same way three's lookAt builds them (up = +Y)
function axes(d) {
  const z = d, xl = Math.hypot(z.z, z.x), x = { x: z.z / xl, y: 0, z: -z.x / xl };
  const y = { x: z.y * x.z - z.z * x.y, y: z.z * x.x - z.x * x.z, z: z.x * x.y - z.y * x.x };
  return { x, y };
}
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

test('panning less than a texel leaves the shadow camera where it is', () => {
  // only the light's right/up position moves the texel grid; depth along the sun ray doesn't
  const { x, y } = axes(sun);
  const a = snapShadowCenter({ x: 10.02, y: 0, z: -4.01 }, sun, texel);
  const b = snapShadowCenter({ x: 10.03, y: 0, z: -4.02 }, sun, texel);
  for (const ax of [x, y]) assert.ok(Math.abs(dot(a, ax) - dot(b, ax)) < 1e-9);
});

test('the snapped centre sits on whole texels in light space and stays near the real centre', () => {
  const { x, y } = axes(sun);
  for (let i = 0; i < 200; i++) {
    const c = { x: Math.sin(i) * 300, y: Math.cos(i * 3) * 4, z: Math.cos(i) * 300 };
    const s = snapShadowCenter(c, sun, texel);
    for (const ax of [x, y]) {
      const k = dot(s, ax) / texel;
      assert.ok(Math.abs(k - Math.round(k)) < 1e-6, `light-space coordinate ${k} is not a whole texel`);
      assert.ok(Math.abs(dot(s, ax) - dot(c, ax)) <= texel / 2 + 1e-9);
    }
    // depth along the sun's direction is untouched
    assert.ok(Math.abs(dot(s, sun) - dot(c, sun)) < 1e-9);
  }
});

test('shadow box grows with zoom in fixed steps, never past the old 175', () => {
  assert.equal(shadowSpanFor(16), SHADOW_STEPS[1]);
  assert.equal(shadowSpanFor(460), 175);
  assert.ok(SHADOW_STEPS.every((s, i) => i === 0 || s > SHADOW_STEPS[i - 1]));
  for (let d = 16; d <= 460; d += 3) assert.ok(SHADOW_STEPS.includes(shadowSpanFor(d)));
});

test('wobbling the zoom around a step boundary does not flip the shadow box back and forth', () => {
  let span = shadowSpanFor(40);
  const start = span;
  for (const d of [40, 41, 39, 40.5, 39.5, 40]) span = shadowSpanFor(d, span);
  assert.equal(span, start);
  // a real zoom out still moves it up a step
  assert.ok(shadowSpanFor(120, span) > span);
});
