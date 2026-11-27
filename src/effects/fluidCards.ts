import * as THREE from 'three';
import { NOISE } from '../aquarium/glsl';
import { frameIndex, isMobile } from '../lib/perf';

/**
 * Underwater fish cards — the shared renderer.
 *
 * Every product picture in the grid is re-drawn by ONE WebGL canvas as a small
 * window into the tank:
 *   always     the picture is under water: it is seen through a slowly moving
 *              surface (noise swell), with caustics, scattered light and a
 *              soft vignette. There is no waterline and no fill/drain animation.
 *   on hover   the pointer pushes a soft mound of water that follows it and
 *              leaves spreading rings; the card lifts, leans a few degrees and
 *              its shadow deepens. Moving away lets all of that ease back.
 *
 * Scrolling does not move, bend or tilt the cards.
 *
 * Only pictures are drawn here. Names, prices and buttons are ordinary DOM,
 * layered above the canvas, so they stay crisp and accessible.
 *
 * How it stays in step with the page: the canvas lives INSIDE the grid, so it
 * scrolls with the content natively (no chasing the scroll position, no
 * jitter). It is a window about one viewport tall that hops along the grid as
 * you scroll, so the catalogue can be any length without a giant canvas.
 *
 * Markup contract (see UnderwaterFishCard.tsx):
 *   root                 positioned wrapper around the grid
 *   [data-uw-card]       one per card; gets --mx / --my (eased pointer offset)
 *                        and may carry data-active (touch / keyboard focus)
 *   [data-fluid-card]    the picture box inside it, containing one <img>
 */

export interface FluidHandle { refresh(): void; dispose(): void }

const PAD = 64;        // canvas overhang left/right
const MARGIN = 420;    // canvas overhang above/below the viewport
const EDGE = 58;       // room around each card for its shadow and tilt
const SEG = 22;
const DROPS = 4;

const VS = /* glsl */ `
uniform vec4 uRect; uniform vec2 uCanvas; uniform vec2 uTilt;
uniform float uTime, uSeed, uSub, uEdge;
varying vec2 vP;
void main(){
  vec2 t = vec2(uv.x, 1.0 - uv.y) - 0.5;
  vec2 l = t*(uRect.zw + 2.0*uEdge);          // px from the card centre, y down
  vP = l;
  // on hover: lift and lean toward the pointer (a few degrees, with real perspective)
  vec2 a = uTilt*0.1;
  float z = -(l.x*a.x + l.y*a.y);
  vec2 q = l*(1.0 + 0.035*uSub);
  q = vec2(q.x*cos(a.x), q.y*cos(a.y))/(1.0 - z/1200.0);
  vec2 p = uRect.xy + uRect.zw*0.5 + q;
  // at rest: very gently suspended
  p.y += sin(uTime*0.7 + uSeed*6.0)*1.6;
  p.x += cos(uTime*0.55 + uSeed*4.0)*1.0;
  gl_Position = vec4(p.x/uCanvas.x*2.0 - 1.0, 1.0 - p.y/uCanvas.y*2.0, 0.0, 1.0);
}`;

const FS = /* glsl */ `
precision highp float;
${NOISE}
uniform sampler2D uTex;
uniform vec4 uRect; uniform vec2 uMouse; uniform vec2 uCover; uniform vec2 uTilt;
uniform vec3 uDrops[${DROPS}];
uniform float uTime, uSeed, uSub, uReveal, uRadius, uRipple;
varying vec2 vP;

float roundBox(vec2 p, vec2 hs, float r){
  vec2 q = abs(p) - (hs - r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float swell(vec2 p){ return vnoise(p)*0.6 + vnoise(p*2.1 + 11.3)*0.3 + vnoise(p*4.3 + 4.7)*0.1; }

// Height of the water surface over the card (w: card space, height = 1).
float surface(vec2 w, vec2 m, float asp){
  float t = uTime;
  float h = swell(w*2.1 + vec2(t*0.16, -t*0.12) + uSeed) + 0.45*swell(w*4.6 - vec2(t*0.22, t*0.17) + uSeed*2.0);
  // the pointer pushes a soft mound of water ahead of it
  vec2 dm = w - m;
  h += 0.26*exp(-dot(dm, dm)*8.0)*uSub;
  // rings left behind by the pointer spread and die away
  if(uRipple > 0.5){   // skipped entirely while no ring is alive on this card
    for(int i = 0; i < ${DROPS}; i++){
      float age = t - uDrops[i].z;
      if(age > 0.0 && age < 3.2){
        float front = length(w - vec2(uDrops[i].x*asp, uDrops[i].y)) - age*0.5;
        h += 0.13*sin(front*32.0)*exp(-front*front*36.0)*exp(-age*1.5);
      }
    }
  }
  return h;
}

void main(){
  vec2 hs = uRect.zw*0.5;
  float sd = roundBox(vP, hs, uRadius);
  float inside = 1.0 - smoothstep(-1.2, 0.4, sd);
  // soft shadow on the water behind the card; it drops and spreads as the card lifts
  vec2 so = vec2(-uTilt.x*7.0, 9.0 + 12.0*uSub - uTilt.y*4.0);
  float blur = 16.0 + 18.0*uSub;
  float shadow = (1.0 - smoothstep(-blur*0.5, blur, roundBox(vP - so, hs, uRadius)))*(0.3 + 0.2*uSub);
  if(inside < 0.002){ gl_FragColor = vec4(0.0, 0.0, 0.0, shadow*uReveal); return; }

  vec2 uv = vP/uRect.zw + 0.5; uv.y = 1.0 - uv.y;
  float asp = uRect.z/uRect.w;
  vec2 w = vec2(uv.x*asp, uv.y);
  vec2 m = vec2(uMouse.x*asp, uMouse.y);

  // refraction: bend the view along the slope of the water surface (stronger while hovered)
  float e = 0.012;
  float h0 = surface(w, m, asp);
  vec2 slope = vec2(surface(w + vec2(e, 0.0), m, asp) - h0, surface(w + vec2(0.0, e), m, asp) - h0)/e;
  float depth = 0.0046 + 0.0036*uSub;
  vec2 bend = slope*depth*vec2(1.0/asp, 1.0);
  // the picture sits below the surface, so it shifts slightly against the pointer
  vec2 par = (uMouse - 0.5)*-0.028*uSub;
  vec2 st = (uv - 0.5)/(1.05 + 0.035*uSub) + 0.5 + bend + par;
  st = (st - 0.5)*uCover + 0.5;
  vec2 ca = bend*0.1;
  vec3 col = vec3(texture2D(uTex, st + ca).r, texture2D(uTex, st).g, texture2D(uTex, st - ca).b);

  // light scattering in the water above the fish
  col = mix(col, col*vec3(0.84, 0.97, 1.0) + vec3(0.0, 0.025, 0.04), 0.4);
  col *= 1.0 - 0.2*smoothstep(0.3, 0.85, length(uv - 0.5));
  float shaft = smoothstep(0.55, 1.0, vnoise(vec2((uv.x + (uv.y - 1.0)*0.25)*7.0 + uSeed, uTime*0.12)));
  col += vec3(0.6, 0.95, 0.92)*shaft*uv.y*uv.y*0.07;
  // caustics ride on the surface layer, which slides the other way from the picture
  float cau = caustics(w*3.1 + (uMouse - 0.5)*0.22*uSub + slope*0.05 + uSeed, uTime*0.85);
  col += vec3(0.78, 1.0, 0.95)*cau*(0.075 + 0.04*uSub)*(0.4 + 0.6*uv.y);
  // glints where the surface tilts toward the light
  float glint = pow(clamp(dot(normalize(vec3(-slope*0.55, 1.0)), normalize(vec3(0.25, 0.55, 1.0))), 0.0, 1.0), 48.0);
  col += vec3(0.9, 1.0, 0.98)*glint*(0.12 + 0.08*uSub);
  // glass edge of the window
  col += vec3(0.6, 0.92, 0.9)*smoothstep(-3.5, -0.6, sd)*(0.05 + 0.07*uSub);

  float alpha = inside + shadow*(1.0 - inside);
  gl_FragColor = vec4(col*inside*uReveal, alpha*uReveal);
}`;

interface Card {
  el: HTMLElement; host: HTMLElement | null; img: HTMLImageElement | null; reveal: HTMLElement | null;
  mesh: THREE.Mesh; u: Record<string, { value: unknown }>;
  x: number; y: number; w: number; h: number;
  src: string; ready: boolean; alpha: number; onLoad: (() => void) | null;
  sub: number; tx: number; ty: number; mx: number; my: number; tiltX: number; tiltY: number;
  drop: number; dropX: number; dropY: number; dropT: number; cssX: number; cssY: number;
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export function createFluidCards(root: HTMLElement, canvas: HTMLCanvasElement): FluidHandle {
  // Phones: the card edges are already smoothed in the shader, so multisampling buys nothing there;
  // the canvas also overhangs the viewport less and starts at a lower resolution cap.
  const mobile = isMobile();
  const margin = mobile ? 300 : MARGIN;
  let cap = mobile ? 1.5 : 2;          // resolution cap; lowered on phones that cannot keep up
  let share = false;                   // phones that still cannot keep up: take turns with the tank
  let slow = 0, avg = 1/60, warm = 0;
  let stableVh = window.innerHeight, seenW = window.innerWidth, cleared = true;
  let sizedW = 0, sizedH = 0, sizedR = 0;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !mobile, premultipliedAlpha: true });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const geo = new THREE.PlaneGeometry(1, 1, SEG, SEG);
  const shared = { uTime: { value: 0 }, uCanvas: { value: new THREE.Vector2(1, 1) }, uEdge: { value: EDGE } };
  const cards = new Map<HTMLElement, Card>();

  let rootW = 0, rootH = 0, canvasH = 0, canvasTop = 0, placed = false;
  let hovered: Card | null = null;
  let visible = false, disposed = false, raf = 0;
  let lastT = performance.now(), time = 0;

  const offsetIn = (el: HTMLElement) => {
    let x = 0, y = 0; let n: HTMLElement | null = el;
    while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent as HTMLElement | null; }
    return { x, y };
  };

  // same framing as CSS object-fit: cover
  const cover = (c: Card) => {
    const img = c.img;
    if (!img || !img.naturalWidth || !c.h) return;
    const ia = img.naturalWidth/img.naturalHeight, ra = c.w/c.h;
    (c.u.uCover.value as THREE.Vector2).set(ia > ra ? ra/ia : 1, ia > ra ? 1 : ia/ra);
  };
  const setTexture = (c: Card) => {
    const img = c.img;
    if (!img) return;
    const src = img.currentSrc || img.src;
    if (src === c.src && c.ready) return;
    if (c.onLoad) { img.removeEventListener('load', c.onLoad); c.onLoad = null; }
    const apply = () => {
      if (disposed || !img.naturalWidth) return;
      const old = c.u.uTex.value as THREE.Texture | null;
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.NoColorSpace;
      tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
      tex.needsUpdate = true;
      c.u.uTex.value = tex; old?.dispose();
      c.src = img.currentSrc || img.src; c.ready = true;
      cover(c);
      c.el.setAttribute('data-fluid-live', '');
    };
    if (img.complete && img.naturalWidth) apply();
    else { c.ready = false; c.el.removeAttribute('data-fluid-live'); c.onLoad = apply; img.addEventListener('load', apply, { once: true }); }
  };

  const drop = (c: Card) => {
    if (c.onLoad && c.img) c.img.removeEventListener('load', c.onLoad);
    c.el.removeAttribute('data-fluid-live');
    c.host?.style.removeProperty('--mx'); c.host?.style.removeProperty('--my');
    scene.remove(c.mesh);
    (c.mesh.material as THREE.Material).dispose();
    (c.u.uTex.value as THREE.Texture | null)?.dispose();
    cards.delete(c.el);
  };

  const refresh = () => {
    if (disposed) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>('[data-fluid-card]'));
    const keep = new Set(els);
    cards.forEach((c) => { if (!keep.has(c.el)) drop(c); });
    rootW = root.offsetWidth; rootH = root.offsetHeight;
    els.forEach((el, i) => {
      let c = cards.get(el);
      if (!c) {
        const u = {
          ...shared,
          uRect: { value: new THREE.Vector4() }, uMouse: { value: new THREE.Vector2(0.5, 0.5) }, uCover: { value: new THREE.Vector2(1, 1) },
          uTilt: { value: new THREE.Vector2() },
          uDrops: { value: Array.from({ length: DROPS }, () => new THREE.Vector3(0.5, 0.5, -100)) },
          uTex: { value: null as THREE.Texture | null }, uSeed: { value: 0 }, uSub: { value: 0 }, uReveal: { value: 0 }, uRadius: { value: 18 }, uRipple: { value: 0 },
        };
        const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u as never, vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true }));
        mesh.frustumCulled = false; mesh.visible = false;
        scene.add(mesh);
        c = {
          el, host: el.closest<HTMLElement>('[data-uw-card]'), img: null, reveal: el.closest<HTMLElement>('.reveal'), mesh, u,
          x: 0, y: 0, w: 0, h: 0, src: '', ready: false, alpha: 0, onLoad: null,
          sub: 0, tx: 0.5, ty: 0.5, mx: 0.5, my: 0.5, tiltX: 0, tiltY: 0, drop: 0, dropX: -1, dropY: -1, dropT: -10, cssX: 0, cssY: 0,
        };
        cards.set(el, c);
      }
      const img = el.querySelector('img');
      if (img !== c.img) { c.img = img; c.ready = false; c.src = ''; }
      const o = offsetIn(el);
      c.x = o.x; c.y = o.y; c.w = el.offsetWidth; c.h = el.offsetHeight;
      c.u.uSeed.value = (i*2.399) % 6.283;
      c.u.uRadius.value = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 18;
      cover(c);
      setTexture(c);
    });
    const W = rootW + PAD*2;
    // phones: the address bar sliding away changes innerHeight mid-scroll; size for the tallest viewport seen
    // so that never reallocates the canvas
    if (window.innerWidth !== seenW) { seenW = window.innerWidth; stableVh = window.innerHeight; }
    stableVh = mobile ? Math.max(stableVh, window.innerHeight) : window.innerHeight;
    canvasH = Math.min(rootH + PAD*2, stableVh + margin*2);
    const budget = Math.sqrt((mobile ? 2.4e6 : 5.5e6)/Math.max(1, W*canvasH));
    const ratio = clamp(Math.min(window.devicePixelRatio || 1, cap, budget), 0.75, 2);
    // Resizing reallocates and blanks the canvas, so only do it when its size really changed. A card
    // opening its drawer changes the grid height on every frame of that animation, but not the canvas.
    if (W !== sizedW || canvasH !== sizedH || ratio !== sizedR) {
      sizedW = W; sizedH = canvasH; sizedR = ratio;
      renderer.setPixelRatio(ratio);
      renderer.setSize(W, canvasH, false);
      canvas.style.height = `${canvasH}px`;
      shared.uCanvas.value.set(W, canvasH);
      cleared = true;
    }
    placed = false;
  };

  /* pointer: which card, where on it, and the rings it leaves */
  const cardAt = (e: PointerEvent) => {
    const host = (e.target as Element | null)?.closest?.('[data-uw-card]');
    const el = host?.querySelector<HTMLElement>('[data-fluid-card]') ?? null;
    return el ? cards.get(el) ?? null : null;
  };
  const aim = (c: Card, e: PointerEvent, force: boolean) => {
    const r = c.el.getBoundingClientRect();
    c.tx = clamp((e.clientX - r.left)/r.width, -0.2, 1.2);
    c.ty = clamp(1 - (e.clientY - r.top)/r.height, -0.6, 1.2);
    const onPicture = c.tx > 0 && c.tx < 1 && c.ty > 0 && c.ty < 1;
    const moved = Math.hypot(c.tx - c.dropX, c.ty - c.dropY);
    if (onPicture && (force || moved > 0.16 || (moved > 0.05 && time - c.dropT > 0.45))) {
      (c.u.uDrops.value as THREE.Vector3[])[c.drop].set(c.tx, c.ty, time);
      c.drop = (c.drop + 1) % DROPS; c.dropX = c.tx; c.dropY = c.ty; c.dropT = time;
    }
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    hovered = cardAt(e);
    if (hovered) aim(hovered, e, false);
  };
  const onDown = (e: PointerEvent) => { const c = cardAt(e); if (c) aim(c, e, true); };
  const onLeave = () => { hovered = null; };
  root.addEventListener('pointermove', onMove, { passive: true });
  root.addEventListener('pointerdown', onDown, { passive: true });
  root.addEventListener('pointerleave', onLeave, { passive: true });

  const io = new IntersectionObserver((entries) => { visible = entries.some((e) => e.isIntersecting); }, { rootMargin: '300px 0px' });
  io.observe(root);
  const ro = new ResizeObserver(() => refresh());
  ro.observe(root);
  // phones: a height-only change is the address bar, not a new layout (the ResizeObserver covers real ones)
  const onResize = () => { if (!mobile || window.innerWidth !== seenW) refresh(); };
  window.addEventListener('resize', onResize);

  const frame = (now: number) => {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const raw = (now - lastT)/1000;
    if (!visible || document.hidden) { lastT = now; return; }
    if (mobile) {
      // sustained average below ~48 fps: first draw fewer pixels, then alternate frames with the tank
      if (++warm > 90) {
        avg += (Math.min(raw, 0.1) - avg)*0.06;
        if (avg > 0.0205) slow++; else slow = Math.max(0, slow - 1);
        if (slow > 45) {
          slow = 0; avg = 1/60;
          if (cap > 1.15) { cap = 1.15; refresh(); } else share = true;
        }
      }
      // lastT is kept, so the next frame covers both. A canvas that was just resized is blank and must be drawn now.
      if (share && !cleared && frameIndex(now) % 2 === 0) return;
    }
    const dt = clamp(raw, 0.001, 0.05); lastT = now; cleared = false;
    time += dt;
    shared.uTime.value = time;

    // hop the canvas window along the grid when the viewport nears its edge
    const viewTop = -root.getBoundingClientRect().top, vh = window.innerHeight;
    const maxTop = rootH + PAD - canvasH;
    if (!placed || (viewTop < canvasTop + 140 && canvasTop > -PAD) || (viewTop + vh > canvasTop + canvasH - 140 && canvasTop < maxTop)) {
      canvasTop = Math.round(clamp(viewTop + vh/2 - canvasH/2, -PAD, Math.max(-PAD, maxTop)));
      canvas.style.transform = `translate3d(0, ${canvasTop}px, 0)`;
      placed = true;
    }
    cards.forEach((c) => {
      const top = c.y - canvasTop;
      const on = c.ready && top + c.h > -160 && top < canvasH + 160;
      c.mesh.visible = on;
      if (!on) return;
      (c.u.uRect.value as THREE.Vector4).set(c.x + PAD, top, c.w, c.h);
      c.u.uRipple.value = time - c.dropT < 3.3 ? 1 : 0;
      // hover state eases in and out at the same unhurried pace
      const want = c === hovered || (c.host !== null && c.host.hasAttribute('data-active')) ? 1 : 0;
      c.sub += (want - c.sub)*Math.min(1, dt*2.4);
      c.u.uSub.value = c.sub*c.sub*(3 - 2*c.sub);
      // the wake follows the pointer with a little delay
      const f = Math.min(1, dt*6);
      c.mx += (c.tx - c.mx)*f; c.my += (c.ty - c.my)*f;
      (c.u.uMouse.value as THREE.Vector2).set(c.mx, c.my);
      const wantX = want ? clamp((c.mx - 0.5)*2, -1, 1) : 0, wantY = want ? clamp((0.5 - c.my)*2, -1, 1) : 0;
      const g = Math.min(1, dt*4.5);
      c.tiltX += (wantX - c.tiltX)*g; c.tiltY += (wantY - c.tiltY)*g;
      (c.u.uTilt.value as THREE.Vector2).set(c.tiltX, c.tiltY);
      // the text layer drifts slightly against the picture
      if (c.host && (Math.abs(c.tiltX - c.cssX) > 0.01 || Math.abs(c.tiltY - c.cssY) > 0.01)) {
        c.cssX = c.tiltX; c.cssY = c.tiltY;
        c.host.style.setProperty('--mx', c.tiltX.toFixed(2)); c.host.style.setProperty('--my', c.tiltY.toFixed(2));
      }
      const shown = !c.reveal || c.reveal.classList.contains('in') ? 1 : 0;
      c.alpha += (shown - c.alpha)*Math.min(1, dt*3.2);
      c.u.uReveal.value = c.alpha;
    });
    renderer.render(scene, camera);
  };

  refresh();
  raf = requestAnimationFrame(frame);

  return {
    refresh,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect();
      window.removeEventListener('resize', onResize);
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerdown', onDown);
      root.removeEventListener('pointerleave', onLeave);
      Array.from(cards.values()).forEach(drop);
      geo.dispose();
      renderer.dispose();
    },
  };
}
