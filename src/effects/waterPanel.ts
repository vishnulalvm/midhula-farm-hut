import * as THREE from 'three';
import { NOISE } from '../aquarium/glsl';
import { isMobile } from '../lib/perf';

/**
 * Water panel.
 *
 * Gives a small floating panel (the fish info card) a body made of water:
 * tinted depth, caustics drifting through it, glints on a slowly moving
 * surface that rises under the pointer, a soft liquid edge and a shadow.
 *
 * It draws into a small canvas that sits INSIDE the panel, under its text, so
 * it layers correctly over everything else on the page and moves and fades
 * with the panel for free. Text and buttons stay ordinary DOM.
 *
 * One tiny WebGL context, created the first time the panel opens, and it only
 * renders while the panel is open. See components/WaterPanel.tsx.
 */

export interface WaterPanelHandle { setOpen(open: boolean): void; dispose(): void }

export const WATER_PANEL_EDGE = 44;   // px of canvas around the panel, for its shadow

const VS = /* glsl */ `
uniform vec2 uSize; uniform float uEdge;
varying vec2 vP;
void main(){
  vec2 t = vec2(uv.x, 1.0 - uv.y) - 0.5;
  vP = t*(uSize + 2.0*uEdge);                    // px from the panel centre, y down
  gl_Position = vec4(position.xy*2.0, 0.0, 1.0);
}`;

const FS = /* glsl */ `
precision highp float;
${NOISE}
uniform vec2 uSize; uniform vec2 uPointer;
uniform float uTime, uNear, uRadius;
varying vec2 vP;
float roundBox(vec2 p, vec2 hs, float r){
  vec2 q = abs(p) - (hs - r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float swell(vec2 p){ return vnoise(p)*0.6 + vnoise(p*2.1 + 11.3)*0.3 + vnoise(p*4.3 + 4.7)*0.1; }
float surface(vec2 w, vec2 m){
  float h = swell(w*1.9 + vec2(uTime*0.15, -uTime*0.11)) + 0.45*swell(w*4.2 - vec2(uTime*0.2, uTime*0.16) + 5.0);
  vec2 dm = w - m;
  return h + 0.3*exp(-dot(dm, dm)*7.0)*uNear;   // the pointer raises a soft mound
}
void main(){
  vec2 hs = uSize*0.5;
  // a liquid edge: the outline breathes by a pixel or so
  float sd = roundBox(vP, hs, uRadius) + (vnoise(vP*0.03 + uTime*0.22) - 0.5)*2.2;
  float inside = 1.0 - smoothstep(-1.0, 0.7, sd);
  float blur = 24.0;
  float shadow = (1.0 - smoothstep(-blur*0.5, blur, roundBox(vP - vec2(0.0, 12.0), hs, uRadius)))*0.34;
  if(inside < 0.002){ gl_FragColor = vec4(0.0, 0.0, 0.0, shadow); return; }

  vec2 uv = vP/uSize + 0.5; uv.y = 1.0 - uv.y;
  float asp = uSize.x/uSize.y;
  vec2 w = vec2(uv.x*asp, uv.y);
  vec2 m = vec2(uPointer.x*asp, uPointer.y);
  float e = 0.014;
  float h0 = surface(w, m);
  vec2 slope = vec2(surface(w + vec2(e, 0.0), m) - h0, surface(w + vec2(0.0, e), m) - h0)/e;

  // depth: darker toward the bottom, light arriving from above
  vec3 col = mix(vec3(0.008, 0.07, 0.11), vec3(0.03, 0.2, 0.27), uv.y*uv.y*0.85);
  float shaft = smoothstep(0.5, 1.0, vnoise(vec2((uv.x + (uv.y - 1.0)*0.3)*5.0, uTime*0.1)));
  col += vec3(0.25, 0.6, 0.6)*shaft*uv.y*0.1;
  // caustics pass through it
  float cau = caustics(w*2.4 + slope*0.06 + 3.0, uTime*0.8);
  col += vec3(0.5, 0.95, 0.9)*cau*0.15*(0.3 + 0.7*uv.y);
  // glints where the surface tilts toward the light
  float glint = pow(clamp(dot(normalize(vec3(-slope*0.5, 1.0)), normalize(vec3(0.25, 0.55, 1.0))), 0.0, 1.0), 56.0);
  col += vec3(0.8, 1.0, 0.97)*glint*0.12;
  // a little light gathers under the pointer
  vec2 dm = w - m;
  col += vec3(0.2, 0.55, 0.55)*exp(-dot(dm, dm)*5.0)*0.1*uNear;
  // meniscus: a bright rim, strongest along the top where the light comes in
  float rim = smoothstep(-3.2, -0.5, sd);
  col += vec3(0.55, 0.95, 0.92)*rim*(0.07 + 0.22*smoothstep(0.55, 1.0, uv.y));

  float body = (0.6 + 0.06*(h0 - 0.7))*inside;
  gl_FragColor = vec4(col*body, body + shadow*(1.0 - inside));
}`;

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export function createWaterPanel(host: HTMLElement, canvas: HTMLCanvasElement): WaterPanelHandle {
  const mobile = isMobile();   // the panel's edge is smoothed in the shader, so phones skip multisampling
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !mobile, premultipliedAlpha: true });
  renderer.setClearColor(0x000000, 0);
  const u = {
    uSize: { value: new THREE.Vector2(1, 1) }, uPointer: { value: new THREE.Vector2(0.5, 0.5) },
    uTime: { value: 0 }, uNear: { value: 0 }, uRadius: { value: 20 }, uEdge: { value: WATER_PANEL_EDGE },
  };
  const geo = new THREE.PlaneGeometry(1, 1);
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(mesh);
  const camera = new THREE.Camera();
  const aim = new THREE.Vector2();

  let open = false, disposed = false, raf = 0, last = 0, w = 0, h = 0, px = -1e4, py = -1e4;
  const onMove = (e: PointerEvent) => { px = e.clientX; py = e.clientY; };

  const frame = (now: number) => {
    raf = 0;
    if (disposed || !open) return;
    raf = requestAnimationFrame(frame);
    const dt = clamp((now - last)/1000, 0.001, 0.05); last = now;
    const cw = host.offsetWidth, ch = host.offsetHeight;
    if (cw < 8 || ch < 8) return;                 // panel content not laid out yet
    if (cw !== w || ch !== h) {
      w = cw; h = ch;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
      renderer.setSize(w + WATER_PANEL_EDGE*2, h + WATER_PANEL_EDGE*2, false);
      u.uSize.value.set(w, h);
    }
    u.uTime.value += dt;
    const r = host.getBoundingClientRect();
    const ux = (px - r.left)/r.width, uy = 1 - (py - r.top)/r.height;
    const near = ux > -0.15 && ux < 1.15 && uy > -0.2 && uy < 1.2;
    u.uNear.value += ((near ? 1 : 0) - u.uNear.value)*Math.min(1, dt*3);
    if (near) u.uPointer.value.lerp(aim.set(clamp(ux, 0, 1), clamp(uy, 0, 1)), Math.min(1, dt*5));
    renderer.render(scene, camera);
  };

  host.setAttribute('data-water-live', '');
  return {
    setOpen: (next) => {
      if (next === open || disposed) return;
      open = next;
      if (open) {
        window.addEventListener('pointermove', onMove, { passive: true });
        last = performance.now();
        if (!raf) raf = requestAnimationFrame(frame);
      } else {
        window.removeEventListener('pointermove', onMove);
      }
    },
    dispose: () => {
      disposed = true; open = false;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      host.removeAttribute('data-water-live');
      geo.dispose(); mat.dispose(); renderer.dispose();
    },
  };
}
