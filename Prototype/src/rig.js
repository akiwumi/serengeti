// Touch-first 3D camera rig, iOS Maps style.
//   one finger   drag the land: the spot under your finger stays under your finger, with momentum
//   pinch        zoom around the point between your fingers
//   twist        rotate (starts once the twist is clear, so zooming doesn't wobble the map)
//   two fingers up or down together   tilt
//   tap          select (handed to onTap, with the element the finger started on)
//   reset()      back to the starting view: north up, default tilt and zoom
// Tilting toward the horizon: the pitch can go down to HORIZON_PITCH (about 3 degrees above
// the ground), and below LIFT_FROM the view also lifts its aim above the target, so the
// horizon and the sky rise into the top of the screen while the target stays in view.
// Trackpad and mouse: drag pans, scroll or pinch zooms, right-drag or alt-drag
// rotates and tilts, shift-scroll tilts.
import * as THREE from 'three';

const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ndc = new THREE.Vector2();
const TAP_SLOP = 10, ROT_START = .14, TILT_START = 14;
const HORIZON_PITCH = .05, LIFT_FROM = .75, LIFT_TO = .08, LIFT_SHARE = .3;
const aim = new THREE.Vector3();

export class CameraRig {
  constructor(camera, dom, o = {}) {
    Object.assign(this, {
      camera, dom, target: new THREE.Vector3(...(o.target || [0, 0, 0])), dist: o.dist ?? 100, az: o.az ?? 0, pitch: o.pitch ?? .9,
      minDist: o.minDist ?? 10, maxDist: o.maxDist ?? 400, minPitch: Math.min(o.minPitch ?? .18, o.horizonPitch ?? HORIZON_PITCH), maxPitch: o.maxPitch ?? 1.45,
      bounds: o.bounds || null, heightAt: o.heightAt || (() => 0), onTap: o.onTap || (() => {}), onUserMove: o.onUserMove || (() => {}),
      follow: null, fly: null, vel: new THREE.Vector3(), enabled: true, fov: o.fov ?? 34,
    });
    this.home = { dist: this.dist, az: this.az, pitch: this.pitch };
    this.ptrs = new Map(); this.g = null;
    const on = (t, f, opt) => dom.addEventListener(t, f, opt);
    on('pointerdown', e => this.down(e)); on('pointermove', e => this.move(e)); on('pointerup', e => this.up(e)); on('pointercancel', e => this.up(e, true));
    // A touch can start on a label or marker above the canvas (they hand their pointerdown here).
    // Its moves and lift then land on that element, not the canvas, so follow every pointer this rig
    // is tracking at the window as well; otherwise the finger is never released and later
    // one-finger drags are read as two-finger gestures.
    const mine = e => e.target !== dom && this.ptrs.has(e.pointerId);
    this.away = {
      pointermove: e => { if (mine(e)) this.move(e); },
      pointerup: e => { if (mine(e)) this.up(e); },
      pointercancel: e => { if (mine(e)) this.up(e, true); },
    };
    for (const [t, f] of Object.entries(this.away)) addEventListener(t, f, true);
    on('wheel', e => this.wheel(e), { passive: false });
    on('contextmenu', e => e.preventDefault());
    // stop Safari's own pinch-zoom and gesture handling on the canvas
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(t => on(t, e => e.preventDefault(), { passive: false }));
    on('touchmove', e => e.preventDefault(), { passive: false });
  }
  detach() { for (const [t, f] of Object.entries(this.away || {})) removeEventListener(t, f, true); this.ptrs.clear(); }
  get wpp() { return 2 * this.dist * Math.tan(THREE.MathUtils.degToRad(this.fov / 2)) / this.dom.clientHeight; }
  right() { return new THREE.Vector3(Math.cos(this.az), 0, -Math.sin(this.az)); }
  fwd() { return new THREE.Vector3(-Math.sin(this.az), 0, -Math.cos(this.az)); }
  userMoved() { this.follow = null; this.fly = null; this.userMovedSince = true; this.onUserMove(); }
  get moved() { const a = ((this.az - this.home.az) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI; return Math.abs(a) > .02 || Math.abs(this.pitch - this.home.pitch) > .03 || Math.abs(this.dist / this.home.dist - 1) > .05; }

  // the point on the ground under a screen position (null above the horizon, or beyond reach)
  groundAt(x, y, reach = Infinity) {
    const r = this.rect || (this.rect = this.dom.getBoundingClientRect());
    ndc.set((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, this.camera); plane.constant = -this.target.y;
    const hit = ray.ray.intersectPlane(plane, new THREE.Vector3());
    if (!hit || hit.distanceTo(this.camera.position) > this.dist * 6) return null;
    if (Math.hypot(hit.x - this.target.x, hit.z - this.target.z) > reach) return null;
    return hit;
  }

  // Pointers can start on the canvas or on a label above it (labels hand their pointerdown here)
  down(e, el = null) {
    if (!this.enabled) return;
    this.rect = this.dom.getBoundingClientRect();
    try { this.dom.setPointerCapture(e.pointerId); } catch (err) { /* not a live pointer */ }
    if (this.pendingTap && Math.hypot(e.clientX - this.pendingTap.x, e.clientY - this.pendingTap.y) >= 40) { clearTimeout(this.pendingTap.timer); this.pendingTap.fire(); }
    const now = performance.now();
    for (const [id, q] of this.ptrs) if (now - (q.seen || q.t0) > 2500) this.ptrs.delete(id);   // a lift we never heard about
    this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: now, btn: e.button, alt: e.altKey, el });
    this.vel.set(0, 0, 0);
    if (this.ptrs.size === 2) this.g = this.two(true); else if (this.ptrs.size === 1) this.g = null;
    this.tapOk = this.ptrs.size === 1;
  }
  two(fresh) {
    const [a, b] = [...this.ptrs.values()];
    const n = { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, ay: a.y, by: b.y };
    if (fresh) Object.assign(n, { rot: 0, rotOn: false, scale: 0, tiltA: 0, tiltB: 0, mode: null });
    return n;
  }
  move(e) {
    const p = this.ptrs.get(e.pointerId); if (!p || !this.enabled) return;
    const px = p.x, py = p.y; p.x = e.clientX; p.y = e.clientY; p.seen = performance.now();
    if (Math.hypot(p.x - p.x0, p.y - p.y0) > TAP_SLOP) this.tapOk = false;
    if (this.ptrs.size === 1) {
      if (p.btn === 2 || p.alt) { this.userMoved(); this.az -= (p.x - px) * .006; this.pitch = THREE.MathUtils.clamp(this.pitch + (p.y - py) * .005, this.minPitch, this.maxPitch); return; }
      if (this.tapOk && Math.hypot(p.x - p.x0, p.y - p.y0) < 3) return;   // ignore finger jitter on a tap only
      this.userMoved();
      const now = performance.now(), dt = Math.max(1, now - (p.tm || now - 16)) / 1000; p.tm = now;
      const d = this.dragGround(px, py, p.x, p.y);
      // velocity in world units per second, smoothed, for momentum
      if (d) this.vel.lerp(d.multiplyScalar(1 / dt), .35);
    } else if (this.ptrs.size === 2 && this.g) {
      this.userMoved();
      const g = this.g, n = this.two(false);
      let da = n.ang - g.ang; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
      const scale = g.d / Math.max(20, n.d);
      g.rot += da; g.scale += Math.log(scale);
      // decide once: tilt (both fingers move up or down together, side by side) or zoom, pan and twist
      const dA = n.ay - g.ay, dB = n.by - g.by, side = Math.abs(n.d * Math.cos(n.ang)) > Math.abs(n.d * Math.sin(n.ang));
      if (!g.mode) {
        g.tiltA += dA; g.tiltB += dB;
        if (side && Math.sign(g.tiltA) === Math.sign(g.tiltB) && Math.min(Math.abs(g.tiltA), Math.abs(g.tiltB)) > TILT_START && Math.abs(g.scale) < .08) g.mode = 'tilt';
        else if (Math.abs(g.scale) > .06 || Math.hypot(n.mx - g.mx, n.my - g.my) > TILT_START || Math.abs(g.rot) > ROT_START) g.mode = 'zoom';
      }
      if (g.mode === 'tilt') {
        this.pitch = THREE.MathUtils.clamp(this.pitch + (dA + dB) / 2 * .006, this.minPitch, this.maxPitch);
      } else {
        // keep the ground point between the fingers under the fingers while zooming and turning
        this.apply();
        const anchor = this.groundAt(g.mx, g.my, this.dist * 1.6);
        this.dist = THREE.MathUtils.clamp(this.dist * scale, this.minDist, this.maxDist);
        if (!g.rotOn && Math.abs(g.rot) > ROT_START) g.rotOn = true;
        if (g.rotOn) this.az += da;
        this.apply();
        const now = this.groundAt(n.mx, n.my, this.dist * 1.6);
        if (anchor && now) { this.target.add(anchor.sub(now)); this.target.y = this.heightAt(this.target.x, this.target.z); this.clampTarget(); }
      }
      Object.assign(g, { d: n.d, ang: n.ang, mx: n.mx, my: n.my, ay: n.ay, by: n.by });
    }
  }
  up(e, cancel) {
    const p = this.ptrs.get(e.pointerId); this.ptrs.delete(e.pointerId);
    if (this.ptrs.size === 1) { const [q] = this.ptrs.values(); q.x0 = q.x; q.y0 = q.y; q.tm = 0; this.g = null; this.vel.set(0, 0, 0); }
    if (!p || cancel) { this.vel.set(0, 0, 0); return; }
    // no momentum if the finger stopped before lifting
    if (performance.now() - (p.tm || 0) > 80) this.vel.set(0, 0, 0);
    const lim = this.dist * 1.5; if (this.vel.length() > lim) this.vel.setLength(lim);
    if (this.tapOk && this.ptrs.size === 0 && performance.now() - p.t0 < 600) {
      this.vel.set(0, 0, 0);
      // taps on labels and buttons act at once
      if (p.el) { this.onTap(e.clientX, e.clientY, e, p.el); return; }
      // on the land, wait a moment: a second tap zooms in instead of walking
      const L = this.pendingTap;
      if (L && Math.hypot(e.clientX - L.x, e.clientY - L.y) < 40) { clearTimeout(L.timer); this.pendingTap = null; return this.zoomAt(e.clientX, e.clientY); }
      if (L) { clearTimeout(L.timer); L.fire(); }
      const x = e.clientX, y = e.clientY, fire = () => { this.pendingTap = null; this.onTap(x, y, e, null); };
      this.pendingTap = { x, y, fire, timer: setTimeout(fire, 250) };
    }
  }
  // move the ground so the point under (x0,y0) ends up under (x1,y1); returns the shift
  dragGround(x0, y0, x1, y1) {
    this.apply();
    const reach = this.dist * 1.6, a = this.groundAt(x0, y0, reach), b = this.groundAt(x1, y1, reach);
    let d;
    if (a && b) d = a.sub(b);
    else { const w = this.wpp, k = 1 / Math.max(Math.sin(this.pitch), .5); d = this.right().multiplyScalar(-(x1 - x0) * w).addScaledVector(this.fwd(), (y1 - y0) * w * k); }
    d.y = 0; const lim = this.dist * .15; if (d.length() > lim) d.setLength(lim);
    this.target.add(d); this.clampTarget();
    return d;
  }
  pan(dx, dy) {
    const w = this.wpp, k = 1 / Math.max(Math.sin(this.pitch), .35);
    this.target.addScaledVector(this.right(), -dx * w).addScaledVector(this.fwd(), dy * w * k);
    this.clampTarget();
  }
  wheel(e) {
    e.preventDefault(); if (!this.enabled) return;
    this.userMoved();
    if (e.shiftKey) { this.pitch = THREE.MathUtils.clamp(this.pitch + e.deltaY * .003, this.minPitch, this.maxPitch); return; }
    const k = e.ctrlKey ? .012 : .0015;
    this.dist = THREE.MathUtils.clamp(this.dist * Math.exp(e.deltaY * k), this.minDist, this.maxDist);
    if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY)) this.az -= e.deltaX * .004;
  }
  clampTarget() {
    if (!this.bounds) return;
    const [x0, z0, x1, z1] = this.bounds;
    this.target.x = THREE.MathUtils.clamp(this.target.x, x0, x1); this.target.z = THREE.MathUtils.clamp(this.target.z, z0, z1);
  }
  flyTo(pos, { dist = this.dist, pitch = this.pitch, az = this.az, t = 1.1 } = {}) {
    this.follow = null;
    // turn the short way round
    let a1 = az; while (a1 - this.az > Math.PI) a1 -= Math.PI * 2; while (a1 - this.az < -Math.PI) a1 += Math.PI * 2;
    this.fly = { from: this.target.clone(), to: new THREE.Vector3(pos.x, 0, pos.z), d0: this.dist, d1: dist, p0: this.pitch, p1: pitch, a0: this.az, a1, t: 0, dur: t };
  }
  zoomAt(x, y, k = 2.2) {
    this.apply(); const g = this.groundAt(x, y); if (!g) return;
    this.userMoved();
    const p = this.target.clone().lerp(g, 1 - 1 / k);
    this.flyTo(p, { dist: Math.max(this.minDist, this.dist / k), t: .45 });
  }
  // An aerial view that frames a whole area ([x0, z0, x1, z1]), north up. Used by Reset.
  overview([x0, z0, x1, z1], { pitch = 1.18, t = 1.2, margin = 1.08 } = {}) {
    const c = this.camera, v = THREE.MathUtils.degToRad(c.fov) / 2, h = Math.atan(Math.tan(v) * (c.aspect || 1));
    const hw = (x1 - x0) / 2, hd = (z1 - z0) / 2;
    // seen from this tilt the north–south depth is foreshortened; the near edge also comes closer
    const dist = Math.max(hw / Math.tan(h), (hd * Math.sin(pitch)) / Math.tan(v) + hd * Math.cos(pitch)) * margin;
    this.maxDist = Math.max(this.maxDist, dist);
    this.vel.set(0, 0, 0); this.after = null;
    this.flyTo({ x: (x0 + x1) / 2, z: (z0 + z1) / 2 }, { dist, pitch, az: 0, t });
  }
  // back to the starting view, centred on a point (the ranger), then keep following it
  reset(pos, follow) {
    this.vel.set(0, 0, 0);
    this.flyTo(pos, { dist: this.home.dist, pitch: this.home.pitch, az: this.home.az + Math.round((this.az - this.home.az) / (Math.PI * 2)) * Math.PI * 2, t: .8 });
    this.after = follow || null;
  }
  update(dt) {
    if (this.fly) {
      const f = this.fly; f.t = Math.min(1, f.t + dt / f.dur); const k = 1 - Math.pow(1 - f.t, 3);
      this.target.x = f.from.x + (f.to.x - f.from.x) * k; this.target.z = f.from.z + (f.to.z - f.from.z) * k;
      this.dist = f.d0 + (f.d1 - f.d0) * k; this.pitch = f.p0 + (f.p1 - f.p0) * k; this.az = f.a0 + (f.a1 - f.a0) * k;
      if (f.t >= 1) { this.fly = null; if (this.after) { this.follow = this.after; this.after = null; } }
    } else if (this.follow) {
      const p = this.follow(); this.target.x += (p.x - this.target.x) * Math.min(1, dt * 3); this.target.z += (p.z - this.target.z) * Math.min(1, dt * 3);
    } else if (this.ptrs.size === 0 && this.vel.lengthSq() > 1e-4) {
      this.target.addScaledVector(this.vel, dt); this.target.y = this.target.y; this.clampTarget();
      this.vel.multiplyScalar(Math.exp(-dt * 3.2));
      if (this.vel.length() < this.dist * .01) this.vel.set(0, 0, 0);
    }
    this.target.y += (this.heightAt(this.target.x, this.target.z) - this.target.y) * Math.min(1, dt * 6);
    this.apply();
  }
  apply() {
    const c = this.camera, cp = Math.cos(this.pitch);
    c.position.set(this.target.x + Math.sin(this.az) * cp * this.dist, this.target.y + Math.sin(this.pitch) * this.dist, this.target.z + Math.cos(this.az) * cp * this.dist);
    const floor = this.heightAt(c.position.x, c.position.z) + 1.5;
    if (c.position.y < floor) c.position.y = floor;
    // Depth precision falls with the square of distance over the near plane. A fixed near plane of
    // 0.5 left far and zoomed-out ground fighting with the layers just above it (patches, rivers),
    // which flickered as the map moved. Keep the near plane at 2% of the camera distance instead.
    const near = Math.max(.5, Math.min(40, this.dist * .02));
    if (c.fov !== this.fov || Math.abs(c.near - near) > near * .05) { c.fov = this.fov; c.near = near; c.updateProjectionMatrix(); }
    // aim above the target as the view tilts toward the horizon (at most LIFT_SHARE of the field of view)
    const lift = THREE.MathUtils.degToRad(this.fov) * LIFT_SHARE * THREE.MathUtils.smoothstep(LIFT_FROM - this.pitch, 0, LIFT_FROM - LIFT_TO);
    const hd = Math.hypot(c.position.x - this.target.x, c.position.z - this.target.z), dep = Math.atan2(c.position.y - this.target.y, hd);
    aim.copy(this.target); aim.y = c.position.y - hd * Math.tan(dep - lift);
    c.lookAt(aim); c.updateMatrixWorld();
  }
}
