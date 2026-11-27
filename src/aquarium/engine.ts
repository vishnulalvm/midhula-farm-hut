import * as THREE from 'three';
import { SPECIES, VARIANTS, fishGeometry, makeFishMaterials, disposeFishGeometry, type Shared, type SpeciesDef } from './fish';
import { buildWorld, rng } from './world';
import { createLiquidTitle } from './liquidTitle';
import { frameIndex, isMobile } from '../lib/perf';

export interface AquariumOptions {
  /** Called once the first frame is on screen. `portraits` maps catalogue id → rendered image (data URL). */
  onReady?: (portraits: Record<string, string>) => void;
  /** A fish was picked (hover / tap), or the selection was cleared. */
  onSelect?: (productId: string | null) => void;
  /** Screen centre and radius (px) of the selected fish, every frame, for the info panel. */
  onAnchor?: (x: number, y: number, radius: number, visible: boolean) => void;
}

export interface AquariumHandle {
  /** 0 → 1 across the immersive scroll journey, up to ~1.35 behind the shop. */
  setPath(t: number): void;
  setInteractive(on: boolean): void;
  select(productId: string | null): void;
  /** Hand over a heading to be re-drawn inside the water (see liquidTitle.ts). Pass null to release it. */
  attachTitle(el: HTMLElement | null): void;
  dispose(): void;
}

interface Home { c: THREE.Vector3; h: THREE.Vector3 }

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const wrapPi = (a: number) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const tmp = new THREE.Vector3();

class School {
  target = new THREE.Vector3();
  next = 0;
  speed = 1;
  constructor(public home: Home, private R: () => number) { this.target.copy(home.c); }
  step(t: number) {
    if (t > this.next) {
      const h = this.home;
      this.target.set(h.c.x + (this.R() * 2 - 1) * h.h.x, h.c.y + (this.R() * 2 - 1) * h.h.y, h.c.z + (this.R() * 2 - 1) * h.h.z);
      this.next = t + 4 + this.R() * 5;
      this.speed = 0.7 + this.R() * 0.7;
    }
  }
}

class Fish {
  group = new THREE.Group();
  u: Record<string, { value: unknown }>;
  mats: THREE.ShaderMaterial[];
  pos = new THREE.Vector3();
  target = new THREE.Vector3();
  yaw = 0; pitch = 0; yawVel = 0; speed = 0; tSpeed = 0; phase = 0; amp = 0;
  next = 0; hoverUntil = 0; hi = 0; seed: number;
  offset = new THREE.Vector3();
  screen = new THREE.Vector3();
  constructor(
    public def: SpeciesDef, public productId: string, public home: Home, shared: Shared,
    private R: () => number, public interactive: boolean, public school: School | null, scale = 1,
  ) {
    this.seed = R();
    const geo = fishGeometry(VARIANTS[productId].species);
    const m = makeFishMaterials(def, VARIANTS[productId], shared, this.seed);
    this.u = m.u; this.mats = [m.body, m.fins];
    const body = new THREE.Mesh(geo.body, m.body);
    const fins = new THREE.Mesh(geo.fins, m.fins);
    fins.renderOrder = 2;
    this.group.add(body, fins);
    this.group.scale.setScalar(scale);
    this.pos.set(home.c.x + (R() * 2 - 1) * home.h.x, home.c.y + (R() * 2 - 1) * home.h.y, home.c.z + (R() * 2 - 1) * home.h.z);
    this.yaw = R() * Math.PI * 2;
    this.speed = def.sim.cruise * 0.6;
    this.offset.set((R() * 2 - 1) * 1.0, (R() * 2 - 1) * 0.45, (R() * 2 - 1) * 0.8);
    this.pick(0);
  }
  pick(t: number) {
    const h = this.home, R = this.R, s = this.def.sim;
    this.target.set(h.c.x + (R() * 2 - 1) * h.h.x, h.c.y + (R() * 2 - 1) * h.h.y, h.c.z + (R() * 2 - 1) * h.h.z);
    this.next = t + 4 + R() * 6;
    this.tSpeed = s.cruise * (0.55 + R() * 0.75);
    if (R() < s.hover) this.hoverUntil = t + 1.5 + R() * 3;
  }
  step(dt: number, t: number, cam: THREE.Vector3, held: boolean) {
    const s = this.def.sim;
    if (this.school) {
      this.target.copy(this.school.target).add(this.offset);
      this.tSpeed = s.cruise * this.school.speed;
    } else {
      if (t > this.next || this.pos.distanceTo(this.target) < 0.45) this.pick(t);
      // keep a polite distance from the glass (the camera)
      if (this.pos.distanceTo(cam) < 1.3) {
        tmp.subVectors(this.pos, cam).setY(0).normalize().multiplyScalar(2.6);
        this.target.copy(this.pos).add(tmp);
        this.target.z = Math.min(this.target.z, cam.z - 1.2);
      }
    }
    const to = tmp.subVectors(this.target, this.pos);
    const d = Math.max(to.length(), 1e-3);
    const desYaw = Math.atan2(-to.z, to.x);
    const desPitch = clamp(Math.asin(clamp(to.y / d, -1, 1)), -s.pitch, s.pitch);
    const dy = wrapPi(desYaw - this.yaw);
    const hovering = t < this.hoverUntil || held;
    const sr = s.turn * (0.35 + 0.65 * Math.min(1, this.speed / s.cruise));
    const rate = clamp(dy * 2.2, -sr, sr);
    this.yawVel += (rate - this.yawVel) * Math.min(1, dt * 5);
    this.yaw += this.yawVel * dt;
    this.pitch += ((hovering ? 0 : desPitch) - this.pitch) * Math.min(1, dt * 1.6);
    const turnSlow = 1 - 0.45 * Math.min(1, Math.abs(dy) / 1.5);
    const arrive = this.school ? clamp(d / 1.2, 0.35, 1.25) : 1;
    const want = this.tSpeed * turnSlow * arrive * (held ? 0.1 : hovering ? 0.16 : 1);
    // burst quickly, glide down slowly
    this.speed += (want - this.speed) * Math.min(1, dt * (want > this.speed ? 2.4 : 0.9));
    this.phase += dt * (s.idle + this.speed * s.beat);
    const wantAmp = this.def.amp * (0.4 + 0.6 * Math.min(1.4, this.speed / s.cruise)) + Math.abs(this.yawVel) * 0.03;
    this.amp += (wantAmp - this.amp) * Math.min(1, dt * 3);
    const cp = Math.cos(this.pitch);
    this.pos.x += Math.cos(this.yaw) * cp * this.speed * dt;
    this.pos.y += Math.sin(this.pitch) * this.speed * dt + Math.sin(t * 0.7 + this.seed * 20) * 0.012 * dt;
    this.pos.z += -Math.sin(this.yaw) * cp * this.speed * dt;
    this.group.position.copy(this.pos);
    this.group.rotation.set(-this.yawVel * 0.12, this.yaw, this.pitch, 'YZX');
    this.u.uPhase.value = this.phase;
    this.u.uAmp.value = this.amp;
    this.u.uTurn.value = clamp(-this.yawVel / s.turn, -1, 1);
    this.hi += ((held ? 1 : 0) - this.hi) * Math.min(1, dt * 7);
    this.u.uHi.value = this.hi;
  }
}

/* Camera journey: scroll position → place in the tank. */
const KEY_T = [0, 0.21, 0.43, 0.64, 0.82, 1.0, 1.35];
const KEY_POS: [number, number, number][] = [[0, 0.35, 10.5], [-1.0, 0.1, 4.5], [1.2, -0.45, -2.5], [-0.4, -0.5, -9], [0, -0.2, -13.6], [0, -0.15, -14.6], [0, 0.9, -17]];
const KEY_LOOK: [number, number, number][] = [[0, 0.15, 0], [0.8, -0.1, -5], [-0.6, -0.5, -12], [0.2, -0.35, -19], [0, -0.2, -21], [0, -0.15, -21], [0, 1.7, -30]];

export function createAquarium(canvas: HTMLCanvasElement, opts: AquariumOptions = {}): AquariumHandle {
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const low = coarse || window.innerWidth < 820 || (navigator.hardwareConcurrency || 8) <= 4;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = isMobile();

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, alpha: false, powerPreference: 'high-performance' });
  let dpr = Math.min(window.devicePixelRatio || 1, low ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 80);

  const shared: Shared = {
    uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
    uWaterTop: { value: new THREE.Vector3() }, uWaterDeep: { value: new THREE.Vector3() },
    uFog: { value: 0.05 }, uSunDir: { value: new THREE.Vector3(0.18, 0.93, 0.32).normalize() },
    uSunCol: { value: new THREE.Vector3(1.0, 0.97, 0.86) }, uAmbCol: { value: new THREE.Vector3(0.5, 0.76, 0.84) },
    uRay: { value: 1 }, uAspect: { value: 1 }, uCam: { value: camera.position }, uPointScale: { value: 1 },
  };

  let aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
  const xs0 = clamp(aspect / 1.6, 0.42, 1);
  const world = buildWorld(scene, shared, xs0, low);
  const title = createLiquidTitle(shared, canvas);
  scene.add(title.mesh);

  /* ------------------------------ fish ------------------------------ */
  const R = rng(7);
  const home = (cx: number, cy: number, cz: number, hx: number, hy: number, hz: number): Home => ({ c: new THREE.Vector3(cx * xs0, cy, cz), h: new THREE.Vector3(hx * xs0, hy, hz) });
  const hero = home(0, 0.3, 1.5, 6, 1.7, 3.8);
  const front = home(0.4, 0.1, 6.2, 2.4, 0.9, 1.4);
  const mid = home(0, -0.3, -8.5, 5, 1.5, 3.6);
  const narrow = xs0 < 0.7;
  const arena = narrow ? home(0, 0.1, -21.2, 4.6, 1.75, 3.3) : home(0, -0.15, -20.6, 4.0, 1.25, 2.3);
  const all: Fish[] = [];
  const spawn = (id: string, h: Home, n: number, interactive = true, school: School | null = null, scale = 1) => {
    for (let i = 0; i < n; i++) {
      const f = new Fish(SPECIES[VARIANTS[id].species], id, h, shared, R, interactive, school, scale * (0.88 + R() * 0.24));
      all.push(f); scene.add(f.group);
    }
  };
  // hero
  spawn('goldfish-red', hero, 1); spawn('goldfish-red-white', hero, 1); spawn('angelfish-zebra', hero, 2);
  spawn('betta-royal-blue', front, 1); spawn('guppy-sunset', hero, low ? 1 : 2); spawn('guppy-blue', hero, 1); spawn('molly-black', hero, 1);
  // mid tank
  spawn('gourami-dwarf', mid, low ? 1 : 2); spawn('molly-black', mid, 1); spawn('guppy-blue', mid, low ? 1 : 2); spawn('betta-crimson', mid, 1); spawn('goldfish-red', mid, 1);
  spawn('angelfish-zebra', mid, 1);
  // discovery clearing: one of everything, close and unhurried
  const arenaStart = all.length;
  ['betta-royal-blue', 'betta-crimson', 'guppy-sunset', 'guppy-blue', 'goldfish-red', 'goldfish-red-white', 'angelfish-zebra', 'molly-black', 'gourami-dwarf']
    .forEach((id) => spawn(id, arena, 1, true, null, narrow ? 0.92 : 1.12));
  // tetra schools
  const schoolA = new School(home(0, 0.4, -1.5, 5.5, 1.3, 6), R);
  const schoolB = new School(home(0, 0.1, -20.4, 3.4, 1.1, 2.0), R);
  spawn('neon-tetra', schoolA.home, low ? 12 : 26, true, schoolA);
  spawn('neon-tetra', schoolB.home, low ? 9 : 16, true, schoolB, 1.1);
  const arenaFish = all.slice(arenaStart);

  /* ---------------------------- sizing ---------------------------- */
  let lastW = 0, lastH = 0, lastDpr = 0;
  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    // mobile address bars fire resize constantly while scrolling: only react to real changes
    if (w === lastW && h === lastH && dpr === lastDpr) return;
    lastW = w; lastH = h; lastDpr = dpr;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    aspect = w / h;
    camera.aspect = aspect;
    camera.fov = aspect >= 1.2 ? 45 : clamp(45 + (1.2 - aspect) * 38, 45, 68);
    camera.updateProjectionMatrix();
    (shared.uRes.value as THREE.Vector2).set(w * dpr, h * dpr);
    shared.uAspect.value = aspect;
    shared.uPointScale.value = (h * dpr * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
  };

  /* --------------------------- portraits --------------------------- */
  const renderPortraits = () => {
    const out: Record<string, string> = {};
    const W = 640, H = 480;
    const pScene = new THREE.Scene();
    pScene.add(world.bg.clone());
    const pCam = new THREE.PerspectiveCamera(28, W / H, 0.1, 20);
    const keep = { top: (shared.uWaterTop.value as THREE.Vector3).clone(), deep: (shared.uWaterDeep.value as THREE.Vector3).clone(), fog: shared.uFog.value, ray: shared.uRay.value };
    renderer.setPixelRatio(1); renderer.setSize(W, H, false);
    (shared.uRes.value as THREE.Vector2).set(W, H); shared.uAspect.value = W / H;
    (shared.uWaterTop.value as THREE.Vector3).set(0.06, 0.3, 0.38); (shared.uWaterDeep.value as THREE.Vector3).set(0.008, 0.06, 0.1);
    shared.uFog.value = 0.02; shared.uRay.value = 0.7; shared.uTime.value = 3.1;
    const PR = rng(3);
    for (const id of Object.keys(VARIANTS)) {
      const def = SPECIES[VARIANTS[id].species];
      const f = new Fish(def, id, { c: new THREE.Vector3(), h: new THREE.Vector3() }, shared, PR, false, null, 1);
      f.group.position.set(0, 0, 0);
      f.group.rotation.set(0, -0.36, 0.03, 'YZX');
      f.u.uPhase.value = 1.2; f.u.uAmp.value = def.amp * 0.8;
      pScene.add(f.group);
      const span = def.len * (1 + def.caudal.len * 0.9);
      const tall = def.len * (def.hh * 2 + (def.dorsal.h + def.anal.h) * 0.75);
      const dist = Math.max(span / (2 * Math.tan((28 * Math.PI) / 360) * (W / H)) * 1.28, tall / (2 * Math.tan((28 * Math.PI) / 360)) * 1.22);
      pCam.position.set(-def.len * def.caudal.len * 0.36, 0.02, dist);
      pCam.lookAt(-def.len * def.caudal.len * 0.36, (def.dorsal.h - def.anal.h) * def.len * 0.3, 0);
      renderer.render(pScene, pCam);
      out[id] = canvas.toDataURL('image/webp', 0.9);
      pScene.remove(f.group);
      f.mats.forEach((m) => m.dispose());
    }
    (shared.uWaterTop.value as THREE.Vector3).copy(keep.top); (shared.uWaterDeep.value as THREE.Vector3).copy(keep.deep);
    shared.uFog.value = keep.fog; shared.uRay.value = keep.ray; shared.uTime.value = 0;
    return out;
  };

  /* ------------------------------ camera ------------------------------ */
  const posCurve = new THREE.CatmullRomCurve3(KEY_POS.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const lookCurve = new THREE.CatmullRomCurve3(KEY_LOOK.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const curveU = (t: number) => {
    const n = KEY_T.length - 1;
    for (let i = 0; i < n; i++) {
      if (t <= KEY_T[i + 1]) return (i + clamp((t - KEY_T[i]) / (KEY_T[i + 1] - KEY_T[i]), 0, 1)) / n;
    }
    return 1;
  };
  const TOP: [number, number, number][] = [[0.12, 0.55, 0.66], [0.08, 0.44, 0.58], [0.06, 0.33, 0.46]];
  const DEEP: [number, number, number][] = [[0.012, 0.13, 0.2], [0.008, 0.085, 0.15], [0.006, 0.06, 0.11]];
  const mix3 = (out: THREE.Vector3, k: [number, number, number][], t: number) => {
    const a = t <= 1 ? k[0] : k[1], b = t <= 1 ? k[1] : k[2];
    const f = t <= 1 ? t : clamp((t - 1) / 0.35, 0, 1);
    out.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
  };

  let targetT = 0, curT = 0;
  const look = new THREE.Vector3();
  const pointer = { x: 0, y: 0, sx: 0, sy: 0, px: -1, py: -1, moved: false, mouse: false, ax: -1, ay: -1, at: 0 };
  let lastScrollY = window.scrollY;
  let interactive = true;
  let selected: Fish | null = null;
  let lostFor = 0, byHover = false, idle = 0;

  const placeCamera = (t: number, time: number) => {
    const u = curveU(t);
    posCurve.getPoint(u, camera.position);
    lookCurve.getPoint(u, look);
    camera.position.x *= xs0 * 0.5 + 0.5;
    look.x *= xs0 * 0.5 + 0.5;
    if (!reduced) {
      camera.position.x += Math.sin(time * 0.21) * 0.09;
      camera.position.y += Math.sin(time * 0.17 + 1) * 0.06;
    }
    camera.lookAt(look);
    camera.rotateY(-pointer.sx * 0.035);
    camera.rotateX(-pointer.sy * 0.022);
    camera.updateMatrixWorld();
    mix3(shared.uWaterTop.value as THREE.Vector3, TOP, t);
    mix3(shared.uWaterDeep.value as THREE.Vector3, DEEP, t);
    shared.uFog.value = 0.048 + 0.01 * clamp(t, 0, 1.35);
    shared.uRay.value = 1 - 0.4 * clamp(t, 0, 1);
  };

  /* ------------------------------ picking ------------------------------ */
  // lastW / lastH are the canvas size in CSS px (kept current by resize()); reading them avoids a layout query per frame
  const project = (f: Fish) => {
    f.screen.copy(f.pos).project(camera);
    const w = lastW, h = lastH;
    return { x: (f.screen.x * 0.5 + 0.5) * w, y: (-f.screen.y * 0.5 + 0.5) * h, z: f.screen.z };
  };
  const pickAt = (x: number, y: number, slack: number): Fish | null => {
    let best: Fish | null = null, bestD = Infinity;
    const h = lastH;
    const focal = (h * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
    for (const f of all) {
      if (!f.interactive) continue;
      const dist = f.pos.distanceTo(camera.position);
      if (dist > 15 || dist < 0.4) continue;
      const p = project(f);
      if (p.z > 1 || p.z < -1) continue;
      const rpx = Math.max(slack, (f.def.radius * f.group.scale.x * focal) / dist * 0.75);
      if (Math.hypot(p.x - x, p.y - y) < rpx && dist < bestD) { best = f; bestD = dist; }
    }
    return best;
  };
  const setSelected = (f: Fish | null) => {
    if (f === selected) return;
    selected = f; lostFor = 0; idle = 0; byHover = false;
    opts.onSelect?.(f ? f.productId : null);
    if (!f) opts.onAnchor?.(0, 0, 0, false);
  };
  const isUi = (e: Event) => {
    const el = e.target as Element | null;
    return !!(el && el.closest && el.closest('a,button,input,textarea,select,label,[data-ui]'));
  };
  const onMove = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    pointer.ax = e.clientX; pointer.ay = e.clientY; pointer.at = performance.now();
    if (e.pointerType === 'mouse') { pointer.px = e.clientX; pointer.py = e.clientY; pointer.moved = true; pointer.mouse = !isUi(e); }
  };
  let down: { x: number; y: number; t: number } | null = null;
  const onDown = (e: PointerEvent) => { down = isUi(e) ? null : { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e: PointerEvent) => {
    if (!down || !interactive) { down = null; return; }
    const tap = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12 && performance.now() - down.t < 500;
    down = null;
    if (!tap || isUi(e)) return;
    setSelected(pickAt(e.clientX, e.clientY, e.pointerType === 'mouse' ? 22 : 40));
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });
  window.addEventListener('resize', resize);

  /* ------------------------------ loop ------------------------------ */
  let raf = 0, last = performance.now(), time = 0, frame = 0, slow = 0, avg = 1 / 60, disposed = false, ready = false, stepDown = false;
  const tick = (now: number) => {
    if (disposed) return;
    raf = requestAnimationFrame(tick);
    const rawDt = (now - last) / 1000; last = now;
    if (document.hidden) return;
    const dt = Math.min(rawDt, 0.05);
    frame++;
    // behind the shop the tank is only a backdrop: half rate is plenty. It takes the even
    // frames of the shared counter, which leaves the odd ones to the shop cards (lib/perf.ts).
    if (curT > 1.06 && frameIndex(now) % 2 === 1) return;
    const step = curT > 1.06 ? Math.min(rawDt * 2, 0.08) : dt;
    time += step;
    shared.uTime.value = time;
    curT += (targetT - curT) * (1 - Math.exp(-step * (reduced ? 12 : 3.4)));
    pointer.sx += (pointer.x - pointer.sx) * Math.min(1, step * 2.5);
    pointer.sy += (pointer.y - pointer.sy) * Math.min(1, step * 2.5);
    placeCamera(curT, time);

    // resizing clears the canvas, so it must happen before this frame's draw, never after it
    if (stepDown) { stepDown = false; resize(); }
    const sy = window.scrollY;
    title.update(step, camera, { px: pointer.ax, py: pointer.ay, active: now - pointer.at < 400, scrollVel: (sy - lastScrollY) / Math.max(rawDt, 0.008) });
    lastScrollY = sy;

    schoolA.step(time); schoolB.step(time);
    for (const f of all) f.step(step, time, camera.position, f === selected);

    if (interactive && pointer.moved && pointer.mouse) {
      pointer.moved = false;
      const f = pickAt(pointer.px, pointer.py, 20);
      canvas.style.cursor = f ? 'pointer' : '';
      document.documentElement.style.cursor = f ? 'pointer' : '';
      if (f && f !== selected) { setSelected(f); byHover = true; }
    }
    if (selected) {
      const p = project(selected);
      const w = lastW, h = lastH;
      const dist = selected.pos.distanceTo(camera.position);
      const ok = p.z < 1 && p.x > -40 && p.x < w + 40 && p.y > -40 && p.y < h + 40 && dist < 17;
      lostFor = ok ? 0 : lostFor + Math.min(rawDt, 0.5);
      if (lostFor > 1.2 || !interactive) setSelected(null);
      else {
        const focal = (h * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
        const rpx = (selected.def.radius * selected.group.scale.x * focal) / dist;
        opts.onAnchor?.(p.x, p.y, rpx, ok);
        // a fish picked by hovering lets go once the pointer has wandered off for a while
        if (byHover) {
          const near = !pointer.mouse || Math.hypot(pointer.px - p.x, pointer.py - p.y) < Math.max(40, rpx * 1.4);
          idle = near ? 0 : idle + Math.min(rawDt, 0.5);
          if (idle > 3.5) setSelected(null);
        }
      }
    }

    renderer.render(scene, camera);

    if (!ready) { ready = true; opts.onReady?.(portraits); }
    // adaptive resolution: protect frame rate on weaker GPUs (applied before the next frame is drawn)
    if (!mobile) {
      if (rawDt > 0.03) slow++; else slow = Math.max(0, slow - 1);
      if (slow > 50 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); slow = 0; stepDown = true; }
    } else if (frame > 90 && curT <= 1.06) {
      // phones: react to a sustained average below ~48 fps (a few dropped frames in every
      // second never trip the desktop rule above), and allow one step below 1x
      avg += (Math.min(rawDt, 0.1) - avg) * 0.06;
      if (avg > 0.0205) slow++; else slow = Math.max(0, slow - 1);
      if (slow > 45 && dpr > 0.8) { dpr = Math.max(0.8, dpr - 0.25); slow = 0; avg = 1 / 60; stepDown = true; }
    }
  };

  const portraits = renderPortraits();
  lastW = 0;
  resize();
  placeCamera(0, 0);
  raf = requestAnimationFrame(tick);

  return {
    setPath: (t) => { targetT = clamp(t, 0, 1.35); },
    setInteractive: (on) => {
      interactive = on;
      if (!on) { document.documentElement.style.cursor = ''; canvas.style.cursor = ''; }
    },
    attachTitle: (el) => { if (!reduced) title.attach(el); },
    select: (id) => {
      if (!id) return setSelected(null);
      let best: Fish | null = null, bestD = Infinity;
      for (const f of arenaFish.concat(all)) {
        if (f.productId !== id || !f.interactive) continue;
        const d = f.pos.distanceTo(camera.position);
        const p = project(f);
        const on = p.z < 1 && Math.abs(f.screen.x) < 0.9 && Math.abs(f.screen.y) < 0.8;
        const score = d + (on ? 0 : 100);
        if (score < bestD) { best = f; bestD = score; }
      }
      setSelected(best);
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', resize);
      document.documentElement.style.cursor = '';
      all.forEach((f) => f.mats.forEach((m) => m.dispose()));
      title.dispose();
      world.dispose();
      disposeFishGeometry();
      renderer.dispose();
    },
  };
}
