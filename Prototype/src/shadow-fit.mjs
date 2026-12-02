// Keeps the sun's shadow map steady while the camera moves.
//
// snapShadowCenter: the shadow camera follows the view, but only in whole shadow-map texels,
// measured in the light's own right/up axes. Moving it by part of a texel re-rasterises every
// shadow edge differently each frame, which reads as shimmering, crawling edges while panning.
//
// shadowSpanFor: half-width of the shadow box for a given zoom, picked from fixed steps so it
// holds still while panning and only changes when the zoom really changes. A smaller box puts
// the same shadow map over less ground, so zoomed-in shadows stay sharp instead of blocky.
// No three.js here so the maths can be tested in Node.

export const SHADOW_STEPS = [24, 34, 48, 68, 96, 136, 175];

export function snapShadowCenter(c, sunDir, texel) {
  const z = sunDir, xl = Math.hypot(z.z, z.x) || 1;
  // same basis as three's lookAt from the sun to the target with up = +Y
  const x = { x: z.z / xl, y: 0, z: -z.x / xl };
  const y = { x: z.y * x.z - z.z * x.y, y: z.z * x.x - z.x * x.z, z: z.x * x.y - z.y * x.x };
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const sx = Math.round(dot(c, x) / texel) * texel, sy = Math.round(dot(c, y) / texel) * texel, sz = dot(c, z);
  return { x: x.x * sx + y.x * sy + z.x * sz, y: x.y * sx + y.y * sy + z.y * sz, z: x.z * sx + y.z * sy + z.z * sz };
}

// dist: camera distance from its target. pitch: radians above the horizon (low pitch sees further).
// current: the span in use now, so small zoom wobbles around a step don't flip it back and forth.
export function shadowSpanFor(dist, current, pitch = Math.PI / 2) {
  const need = dist * .9 / Math.max(Math.sin(pitch), .35) + 12;
  const i = SHADOW_STEPS.indexOf(current);
  if (i >= 0) {
    const below = i > 0 ? SHADOW_STEPS[i - 1] : 0;
    if (need <= current * 1.1 && need > below * .9) return current;
  }
  return SHADOW_STEPS.find(s => s >= need) ?? SHADOW_STEPS[SHADOW_STEPS.length - 1];
}
