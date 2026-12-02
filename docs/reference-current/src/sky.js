// Sky, time of day and weather for the map and the region scenes.
// Times: dawn, day, golden, night. Weather: clear, cloudy, rain, storm, dust, mist.
// Everything blends over a few seconds when it changes.
import * as THREE from 'three';

const TIMES = {
  dawn: { sunEl: 7, sunAz: 100, top: 0x8FA3C2, horizon: 0xF3C9A4, sun: 0xFFC38A, sunI: 1.1, hemiSky: 0xF3D9C2, hemiGround: 0x9C7A62, hemiI: .95, fog: 0xEBCDB0, stars: 0 },
  day: { sunEl: 58, sunAz: 140, top: 0x9DBAD2, horizon: 0xF2E6CF, sun: 0xFFF0D6, sunI: 1.75, hemiSky: 0xFFF3DC, hemiGround: 0xB88A60, hemiI: 1.15, fog: 0xEDE2CC, stars: 0 },
  golden: { sunEl: 12, sunAz: 250, top: 0x93A6C0, horizon: 0xF6C784, sun: 0xFFB866, sunI: 1.5, hemiSky: 0xFFE2B8, hemiGround: 0xA0704C, hemiI: 1.0, fog: 0xF0CFA0, stars: 0 },
  night: { sunEl: 38, sunAz: 300, top: 0x0E1830, horizon: 0x2E3A58, sun: 0x9DB2E0, sunI: .32, hemiSky: 0x5A6A94, hemiGround: 0x2A2430, hemiI: .45, fog: 0x1E2740, stars: 1 },
};
const WEATHER = {
  clear: { clouds: 4, cloudCol: 0xFFFBF2, dim: 1, sat: 1, fogK: 1, rain: 0, wet: 0, bolt: 0, tint: null },
  cloudy: { clouds: 14, cloudCol: 0xEDE8E0, dim: .7, sat: .75, fogK: .85, rain: 0, wet: 0, bolt: 0, tint: 0xC9C9C6 },
  rain: { clouds: 18, cloudCol: 0xB9BCC2, dim: .45, sat: .5, fogK: .55, rain: 1, wet: 1, bolt: 0, tint: 0x9EA4AC },
  storm: { clouds: 22, cloudCol: 0x8E929C, dim: .3, sat: .4, fogK: .45, rain: 1.6, wet: 1, bolt: 1, tint: 0x6E7480 },
  dust: { clouds: 3, cloudCol: 0xF0DDBA, dim: .8, sat: .9, fogK: .35, rain: 0, wet: 0, bolt: 0, tint: 0xD9B98A },
  mist: { clouds: 6, cloudCol: 0xF4F1EC, dim: .75, sat: .7, fogK: .3, rain: 0, wet: .3, bolt: 0, tint: 0xE8E6E2 },
};
export const WEATHER_NAMES = { clear: 'Clear', cloudy: 'Cloudy', rain: 'Rain', storm: 'Thunderstorm', dust: 'Dry-season dust', mist: 'Morning mist' };
export const TIME_NAMES = { dawn: 'Dawn', day: 'Midday', golden: 'Golden hour', night: 'Night' };

const SKY_VS = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const SKY_FS = `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunCol; uniform vec3 sunDir; uniform float sunSize; uniform float haze;
varying vec3 vDir;
void main(){ float h = clamp(vDir.y, -0.2, 1.0);
  vec3 c = mix(horizon, top, pow(max(h,0.0), 0.55));
  c = mix(c, horizon, haze * (1.0 - smoothstep(0.0, 0.5, h)));
  float s = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
  c += sunCol * (pow(s, 900.0 / sunSize) * 1.6 + pow(s, 12.0) * 0.18);
  if (vDir.y < 0.0) c = mix(c, horizon * 0.9, smoothstep(0.0, -0.2, vDir.y));
  gl_FragColor = vec4(c, 1.0); }`;

export class Sky {
  // scale: world units per metre-ish (map: km, scenes: metres). radius: sky dome radius.
  constructor(scene, { radius = 900, cloudHeight = 60, cloudSpread = 400, cloudScale = 6, rainArea = 60, rainHeight = 40, dropLen = .9, fogNear = 80, fogFar = 600, shadowSpan = 60 } = {}) {
    Object.assign(this, { scene, radius, cloudHeight, cloudSpread, cloudScale, rainArea, rainHeight, dropLen, fogNear, fogFar, wetMats: [], lanterns: [] });
    this.uni = { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunSize: { value: 1 }, haze: { value: 0 } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 40, 20), new THREE.ShaderMaterial({ uniforms: this.uni, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false }));
    this.dome.renderOrder = -1; scene.add(this.dome);
    scene.fog = new THREE.Fog(0xEDE2CC, fogNear, fogFar); scene.background = null;
    this.hemi = new THREE.HemisphereLight(0xFFF3DC, 0xB88A60, 1.1); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xFFF0D6, 1.7); this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 1024 : 2048);
    Object.assign(this.sun.shadow.camera, { left: -shadowSpan, right: shadowSpan, top: shadowSpan, bottom: -shadowSpan, near: 1, far: shadowSpan * 8 });
    this.sun.shadow.bias = -.0005; this.sun.shadow.normalBias = .05; scene.add(this.sun, this.sun.target);
    this.flash = new THREE.AmbientLight(0xE8EEFF, 0); scene.add(this.flash);
    // stars
    const sp = []; for (let i = 0; i < 700; i++) { const a = Math.random() * Math.PI * 2, e = Math.random() * .45 + .08; sp.push(Math.cos(a) * Math.cos(e) * radius * .95, Math.sin(e) * radius * .95, Math.sin(a) * Math.cos(e) * radius * .95); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xFFFFFF, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); scene.add(this.stars);
    // clouds
    this.cloudMat = new THREE.MeshStandardMaterial({ color: 0xFFFBF2, roughness: 1, transparent: true, opacity: .95 });
    this.clouds = new THREE.Group(); scene.add(this.clouds);
    const geo = new THREE.SphereGeometry(1, 14, 10);
    for (let i = 0; i < 24; i++) {
      const g = new THREE.Group();
      [[-1.2, 0, 0, .9], [-.4, .35, .1, 1.2], [.6, .25, -.1, 1.05], [1.4, 0, .1, .75], [0, -.1, .4, 1]].forEach(([x, y, z, r]) => { const m = new THREE.Mesh(geo, this.cloudMat); m.position.set(x, y, z); m.scale.set(r, r * .65, r); m.castShadow = true; g.add(m); });
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * cloudSpread;
      g.position.set(Math.cos(a) * d, cloudHeight * (.85 + Math.random() * .35), Math.sin(a) * d);
      g.scale.setScalar(cloudScale * (.7 + Math.random() * .7)); g.userData = { vx: .6 + Math.random() * .6, base: g.position.clone(), show: 0 };
      this.clouds.add(g);
    }
    // rain
    const n = 2600, rp = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) { const x = (Math.random() - .5) * rainArea, y = Math.random() * rainHeight, z = (Math.random() - .5) * rainArea; rp.set([x, y, z, x - dropLen * .15, y - dropLen, z], i * 6); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xC8D4DC, transparent: true, opacity: 0, depthWrite: false })); this.rain.frustumCulled = false; scene.add(this.rain);
    this.cur = null; this.state = { time: 'day', weather: 'clear' }; this.bolt = 0; this.nextBolt = 3;
    this.set('day', 'clear', true);
  }
  addWet(...mats) { mats.forEach(m => { m.userData.dry = m.color.clone(); this.wetMats.push(m); }); }
  starTheme(on) { this.stars.material.size = on ? 3.2 : 2; this.stars.material.color.setHex(on ? 0xFFF4D8 : 0xFFFFFF); this.starBoost = on ? 1.6 : 1; }
  addLantern(pos, intensity = 2.5, dist = 30) { const l = new THREE.PointLight(0xFFC070, 0, dist, 1.6); l.position.copy(pos); l.userData.max = intensity; this.scene.add(l); this.lanterns.push(l); return l; }
  set(time, weather, instant = false) {
    this.state = { time, weather };
    const T = TIMES[time], Wt = WEATHER[weather];
    const grey = (hex, k) => { const c = new THREE.Color(hex); if (!Wt.tint) return c; return c.lerp(new THREE.Color(Wt.tint), 1 - k); };
    const el = THREE.MathUtils.degToRad(T.sunEl), az = THREE.MathUtils.degToRad(T.sunAz);
    this.goal = {
      top: grey(T.top, Wt.sat), horizon: grey(T.horizon, Wt.sat), sunCol: new THREE.Color(T.sun).multiplyScalar(Wt.dim),
      sunDir: new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)), sunI: T.sunI * Wt.dim,
      hemiSky: grey(T.hemiSky, Wt.sat), hemiGround: new THREE.Color(T.hemiGround), hemiI: T.hemiI * (.75 + Wt.dim * .25),
      fog: Wt.tint && weather !== 'cloudy' ? new THREE.Color(T.fog).lerp(new THREE.Color(Wt.tint), time === 'night' ? .2 : .65) : grey(T.fog, Wt.sat),
      fogK: Wt.fogK, stars: T.stars * (Wt.rain ? 0 : 1), clouds: Wt.clouds, cloudCol: new THREE.Color(Wt.cloudCol).multiplyScalar(time === 'night' ? .35 : 1),
      rain: Wt.rain, wet: Wt.wet, bolt: Wt.bolt, lantern: time === 'night' ? 1 : time === 'dawn' || weather === 'storm' ? .4 : 0, haze: weather === 'dust' || weather === 'mist' ? 1 : .3,
    };
    if (instant || !this.cur) this.cur = { ...this.goal, top: this.goal.top.clone(), horizon: this.goal.horizon.clone(), sunCol: this.goal.sunCol.clone(), sunDir: this.goal.sunDir.clone(), hemiSky: this.goal.hemiSky.clone(), hemiGround: this.goal.hemiGround.clone(), fog: this.goal.fog.clone(), cloudCol: this.goal.cloudCol.clone() };
  }
  update(dt, t, center = new THREE.Vector3()) {
    const c = this.cur, g = this.goal, k = Math.min(1, dt * .8);
    for (const key of ['top', 'horizon', 'sunCol', 'hemiSky', 'hemiGround', 'fog', 'cloudCol']) c[key].lerp(g[key], k);
    c.sunDir.lerp(g.sunDir, k).normalize();
    for (const key of ['sunI', 'hemiI', 'fogK', 'stars', 'rain', 'wet', 'lantern', 'haze']) c[key] += (g[key] - c[key]) * k;
    c.clouds = g.clouds;
    Object.assign(this.uni.top.value, c.top); this.uni.top.value.copy(c.top); this.uni.horizon.value.copy(c.horizon); this.uni.sunCol.value.copy(c.sunCol);
    this.uni.sunDir.value.copy(c.sunDir); this.uni.haze.value = c.haze;
    this.dome.position.copy(center).setY(0);
    this.hemi.color.copy(c.hemiSky); this.hemi.groundColor.copy(c.hemiGround); this.hemi.intensity = c.hemiI;
    this.sun.color.copy(c.sunCol); this.sun.intensity = c.sunI;
    this.sun.position.copy(center).addScaledVector(c.sunDir, this.fogFar * .5); this.sun.target.position.copy(center);
    this.scene.fog.color.copy(c.fog); this.scene.fog.near = this.fogNear * c.fogK; this.scene.fog.far = this.fogFar * (.35 + c.fogK * .65);
    this.stars.material.opacity = Math.min(1, c.stars * (this.starBoost || 1)); this.stars.position.copy(center).setY(0);
    this.cloudMat.color.copy(c.cloudCol);
    this.clouds.children.forEach((cl, i) => {
      const want = i < c.clouds ? 1 : 0; cl.userData.show += (want - cl.userData.show) * Math.min(1, dt * .6);
      cl.visible = cl.userData.show > .02; cl.scale.setScalar(this.cloudScale * (.7 + (i % 5) * .14) * cl.userData.show);
      const b = cl.userData.base, x = ((b.x + t * cl.userData.vx * this.cloudScale * .4 + this.cloudSpread) % (this.cloudSpread * 2)) - this.cloudSpread;
      cl.position.set(center.x + x, b.y, center.z + b.z);
    });
    // rain falls around the view and recycles
    this.rain.material.opacity = Math.min(.6, c.rain * .45); this.rain.visible = c.rain > .02;
    if (this.rain.visible) {
      const a = this.rain.geometry.attributes.position.array, fall = dt * this.rainHeight * 1.6 * (.8 + c.rain * .4);
      for (let i = 0; i < a.length; i += 6) { a[i + 1] -= fall; a[i + 4] -= fall; if (a[i + 4] < 0) { a[i + 1] += this.rainHeight; a[i + 4] += this.rainHeight; } }
      this.rain.geometry.attributes.position.needsUpdate = true; this.rain.position.set(center.x, center.y, center.z);
    }
    // lightning
    this.bolt = Math.max(0, this.bolt - dt * 4);
    if (g.bolt && (this.nextBolt -= dt) <= 0) { this.bolt = 1; this.nextBolt = 4 + Math.random() * 9; setTimeout(() => { this.bolt = .8; }, 120); }
    this.flash.intensity = this.bolt * 2.2;
    // wet ground darkens, lanterns glow at night
    this.wetMats.forEach(m => m.color.copy(m.userData.dry).multiplyScalar(1 - c.wet * .28));
    this.lanterns.forEach(l => { l.intensity = l.userData.max * c.lantern * (.92 + Math.sin(t * 9 + l.id) * .08); });
  }
}
