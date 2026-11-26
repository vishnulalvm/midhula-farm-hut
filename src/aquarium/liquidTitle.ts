import * as THREE from 'three';
import { UNI, NOISE, FOG } from './glsl';
import type { Shared } from './fish';

/**
 * Liquid title.
 *
 * Takes a real DOM heading and re-draws it INSIDE the tank: the letters sit at
 * a fixed depth in the water (fish and plants can pass in front of them), are
 * lit by the same caustics and fogged by the same water, and their shape is
 * bent by a small simulated water surface that the pointer and the scroll push
 * around. The DOM heading stays in place, invisible but selectable, for SEO,
 * screen readers and as the fallback when WebGL or motion is unavailable.
 *
 * It is drawn by the tank's own renderer and loop: no extra canvas, no extra
 * render loop, and nothing is simulated once the heading has scrolled away.
 */

const GX = 44, GY = 14;          // resolution of the simulated water surface
const DEPTH = 6.2;               // how far into the tank the letters sit (world units)
const PAD_EM = 0.5;              // room around the heading for letters to move into

const VS = /* glsl */ `
uniform vec4 uRectN; uniform float uDepth;
varying vec2 vUv;
void main(){
  vUv = uv;
  vec2 ndc = mix(uRectN.xy, uRectN.zw, uv);
  vec4 c = projectionMatrix*vec4(0.0, 0.0, -uDepth, 1.0);
  gl_Position = vec4(ndc*c.w, c.z, c.w);
}`;

const FS = /* glsl */ `
${UNI}
${NOISE}
${FOG}
uniform sampler2D uText;   // R: crisp letters, G: softened, B: wide halo
uniform sampler2D uFlow;   // simulated displacement, in em
uniform vec2 uSize; uniform vec2 uMouse;
uniform float uEm, uPresence, uIntro, uScroll, uDepth;
varying vec2 vUv;
void main(){
  vec2 uv = vUv;
  vec2 p = uv*uSize/uEm;                         // position in em
  float t = uTime;
  // ambient current: broad, slow, barely there
  vec2 amb = vec2(fbm(p*0.55 + vec2(t*0.07, 0.0)), fbm(p*0.5 + vec2(3.1, t*0.06))) - 0.5;
  float swell = sin(p.x*0.85 - t*0.65)*0.011 + sin(p.x*0.37 + t*0.4)*0.008;
  // the simulated surface the pointer and the scroll disturb
  vec2 flow = (texture2D(uFlow, uv).rg - 0.5)*2.0*0.5;
  // agitation: strong while the title surfaces, and again as it is left behind
  float enter = 1.0 - uIntro;
  float agit = enter*enter + uScroll*uScroll*0.9;
  vec2 churn = vec2(fbm(p*0.9 + vec2(t*0.22, 7.0)), fbm(p*0.8 + vec2(1.7, -t*0.19))) - 0.5;
  vec2 disp = amb*0.05 + vec2(0.0, swell) + flow + churn*agit*0.6;
  disp.y += enter*enter*-0.35 + uScroll*0.12;    // rises into place, lifts away
  // a moving lens of water under the pointer
  vec2 dm = (uv - uMouse)*uSize/uEm;
  disp -= dm*exp(-dot(dm, dm)*1.5)*0.075*uPresence;
  vec2 st = uv - disp*uEm/uSize;
  // refraction: colours part slightly where the water bends the most
  vec2 ca = disp*uEm/uSize*0.07;
  vec3 crisp = vec3(texture2D(uText, st + ca).r, texture2D(uText, st).r, texture2D(uText, st - ca).r);
  vec3 tex = texture2D(uText, st).rgb;
  float soft = clamp(agit*1.3, 0.0, 1.0);
  vec3 cov = mix(crisp, vec3(tex.g*1.1), soft);
  float a = max(cov.r, max(cov.g, cov.b));
  // light: top-lit, with the tank's caustics drifting across the letters
  float cau = caustics(p*0.7 + vec2(4.0, 1.0), t);
  vec3 ink = mix(vec3(0.76, 0.93, 0.93), vec3(0.98, 1.0, 0.97), smoothstep(0.25, 0.8, uv.y));
  ink *= 0.86 + 0.26*cau;
  // the water between the glass and the letters
  float f = (1.0 - exp(-uFog*uDepth))*0.45;
  ink = mix(ink*mix(vec3(1.0), vec3(0.72, 0.94, 1.0), f), waterColor(gl_FragCoord.y/uRes.y), f);
  // reveal sweeps along the line; dissolve on the way out
  float reveal = smoothstep(0.0, 0.5, uIntro*1.5 - uv.x*0.5);
  float vis = reveal*(1.0 - smoothstep(0.3, 1.0, uScroll));
  float halo = tex.b*0.42*(1.0 - soft*0.6);
  float alpha = clamp(a + halo*(1.0 - a), 0.0, 1.0)*vis;
  gl_FragColor = vec4(ink*cov*vis, alpha);
}`;

export interface TitleInput { px: number; py: number; active: boolean; scrollVel: number }

export interface LiquidTitle {
  mesh: THREE.Mesh;
  attach(el: HTMLElement | null): void;
  update(dt: number, camera: THREE.PerspectiveCamera, input: TitleInput): void;
  dispose(): void;
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export function createLiquidTitle(shared: Shared, canvas: HTMLCanvasElement): LiquidTitle {
  const textCanvas = document.createElement('canvas');
  const ctx = textCanvas.getContext('2d')!;
  const textTex = new THREE.CanvasTexture(textCanvas);
  textTex.colorSpace = THREE.NoColorSpace; textTex.generateMipmaps = false;
  textTex.minFilter = THREE.LinearFilter; textTex.magFilter = THREE.LinearFilter;

  const flowData = new Uint8Array(GX*GY*4).fill(128);
  const flowTex = new THREE.DataTexture(flowData, GX, GY, THREE.RGBAFormat, THREE.UnsignedByteType);
  flowTex.colorSpace = THREE.NoColorSpace; flowTex.minFilter = THREE.LinearFilter; flowTex.magFilter = THREE.LinearFilter;
  flowTex.needsUpdate = true;

  const u = {
    ...shared,
    uText: { value: textTex }, uFlow: { value: flowTex },
    uRectN: { value: new THREE.Vector4() }, uSize: { value: new THREE.Vector2(1, 1) }, uMouse: { value: new THREE.Vector2(0.5, 0.5) },
    uEm: { value: 100 }, uPresence: { value: 0 }, uIntro: { value: 0 }, uScroll: { value: 0 }, uDepth: { value: DEPTH },
  };
  const geo = new THREE.PlaneGeometry(1, 1);
  const mat = new THREE.ShaderMaterial({ uniforms: u as never, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, premultipliedAlpha: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 2;

  // water surface: displacement + velocity per cell (a damped membrane)
  const N = GX*GY;
  const dx = new Float32Array(N), dy = new Float32Array(N), vx = new Float32Array(N), vy = new Float32Array(N);
  const ax = new Float32Array(N), ay = new Float32Array(N);

  let el: HTMLElement | null = null;
  let live = false, drawnW = 0, drawnH = 0, em = 100, redrawAt = 0, disposed = false;
  let introT = -0.4, lastU = 0, lastV = 0, hadPointer = false, energy = 0;
  const dir = new THREE.Vector3(), aim = new THREE.Vector2();

  /* Draw the heading's own text, in its own font, into the texture. */
  const draw = () => {
    if (!el || disposed) return;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    em = parseFloat(cs.fontSize) || 100;
    const pad = em*PAD_EM;
    const W = r.width + pad*2, H = r.height + pad*2;
    const scale = Math.min(Math.min(window.devicePixelRatio || 1, 2), 2048/W, 1024/H);
    textCanvas.width = Math.max(2, Math.round(W*scale)); textCanvas.height = Math.max(2, Math.round(H*scale));
    let lines = (el.innerText || el.textContent || '').split('\n').map((s) => s.trim()).filter(Boolean);
    if (cs.textTransform === 'uppercase') lines = lines.map((s) => s.toUpperCase());
    const ls = parseFloat(cs.letterSpacing) || 0;
    const lh = parseFloat(cs.lineHeight) || em*1.1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, textCanvas.width, textCanvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${em}px ${cs.fontFamily}`;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    const spaced = typeof (ctx as unknown as { letterSpacing?: string }).letterSpacing === 'string';
    if (spaced) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${ls}px`;
    const m = ctx.measureText('Hg');
    const asc = m.fontBoundingBoxAscent ?? em*0.8, desc = m.fontBoundingBoxDescent ?? em*0.2;
    const widthOf = (s: string) => (spaced ? ctx.measureText(s).width : Array.from(s).reduce((w, ch) => w + ctx.measureText(ch).width + ls, 0));
    const put = (s: string, x: number, y: number) => {
      if (spaced) { ctx.fillText(s, x, y); return; }
      for (const ch of Array.from(s)) { ctx.fillText(ch, x, y); x += ctx.measureText(ch).width + ls; }
    };
    const pass = (offset: number) => lines.forEach((s, i) => {
      const w = widthOf(s);
      const x = cs.textAlign === 'left' || cs.textAlign === 'start' ? pad : pad + (r.width - w)/2;
      put(s, x - offset, pad + i*lh + (lh - (asc + desc))/2 + asc);
    });
    // Blurred copies are made with the canvas shadow (works in every browser):
    // the text itself is drawn far off-canvas and only its shadow lands in view.
    const OFF = 20000;
    const blurred = (color: string, radius: number) => {
      ctx.shadowColor = color; ctx.shadowBlur = radius*scale; ctx.shadowOffsetX = OFF*scale; ctx.fillStyle = color;
      pass(OFF);
    };
    ctx.globalCompositeOperation = 'lighter';
    blurred('#0000ff', em*0.42);
    blurred('#00ff00', em*0.09);
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0;
    ctx.fillStyle = '#ff0000';
    pass(0);
    textTex.needsUpdate = true;
    drawnW = r.width; drawnH = r.height;
    if (!live) { live = true; el.setAttribute('data-liquid-live', ''); }
  };

  const onFonts = () => draw();
  const attach = (next: HTMLElement | null) => {
    if (el) el.removeAttribute('data-liquid-live');
    el = next; live = false; mesh.visible = false; introT = -0.4;
    if (!el) return;
    const cs = getComputedStyle(el);
    const font = `${cs.fontStyle} ${cs.fontWeight} 64px ${cs.fontFamily}`;
    // wait for the real typeface; if it never arrives, draw with whatever the heading shows
    const fonts = document.fonts;
    if (fonts && fonts.load) fonts.load(font, el.textContent || 'A').then(draw, draw);
    else draw();
  };
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', onFonts);

  const update = (dt: number, camera: THREE.PerspectiveCamera, input: TitleInput) => {
    if (!el || !live) { mesh.visible = false; return; }
    const r = el.getBoundingClientRect();
    const vw = canvas.clientWidth, vh = canvas.clientHeight;
    const scroll = clamp(window.scrollY/(window.innerHeight*0.62), 0, 1);
    const pad = em*PAD_EM;
    if (scroll >= 1 || r.bottom + pad < 0 || r.width < 2) { mesh.visible = false; hadPointer = false; return; }
    mesh.visible = true;
    // re-draw only when the heading itself changed size (resize, font swap)
    if (Math.abs(r.width - drawnW) > 1 || Math.abs(r.height - drawnH) > 1) {
      const now = performance.now();
      if (now > redrawAt) { redrawAt = now + 160; draw(); }
    }
    const x0 = r.left - pad, y0 = r.top - pad, W = r.width + pad*2, H = r.height + pad*2;
    u.uRectN.value.set((x0/vw)*2 - 1, 1 - ((y0 + H)/vh)*2, ((x0 + W)/vw)*2 - 1, 1 - (y0/vh)*2);
    u.uSize.value.set(W, H); u.uEm.value = em; u.uScroll.value = scroll;
    introT += dt;
    const k = clamp(introT/2.6, 0, 1);
    u.uIntro.value = 1 - Math.pow(1 - k, 3);
    // keep the sheet sorted against fins and other translucent things at its true depth
    camera.getWorldDirection(dir);
    mesh.position.copy(camera.position).addScaledVector(dir, DEPTH);
    mesh.updateMatrixWorld();

    /* pointer → surface */
    const pu = (input.px - x0)/W, pv = 1 - (input.py - y0)/H;
    const near = input.active && pu > -0.12 && pu < 1.12 && pv > -0.5 && pv < 1.5;
    let fx = 0, fy = 0;
    if (near && hadPointer) {
      fx = clamp(((pu - lastU)*W/em)/dt, -16, 16);
      fy = clamp(((pv - lastV)*H/em)/dt, -16, 16);
    }
    lastU = pu; lastV = pv; hadPointer = near;
    u.uPresence.value += ((near ? 1 : 0) - u.uPresence.value)*Math.min(1, dt*(near ? 3.5 : 1.6));
    if (near) u.uMouse.value.lerp(aim.set(pu, pv), Math.min(1, dt*5.5));

    /* simulate: each cell is pulled back to rest and tugged by its neighbours, so a push travels and settles */
    const sv = clamp(input.scrollVel/em, -30, 30);
    energy = Math.max(energy*Math.exp(-dt*1.5), Math.abs(fx) + Math.abs(fy) + Math.abs(sv));
    if (energy > 0.002 || k < 1) {
      const steps = clamp(Math.round(dt*120), 1, 4), h = dt/steps;
      const cw = W/em/GX, chh = H/em/GY;
      for (let s = 0; s < steps; s++) {
        for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
          const n = j*GX + i;
          const l = i > 0 ? n - 1 : n, rr = i < GX - 1 ? n + 1 : n, d = j > 0 ? n - GX : n, up = j < GY - 1 ? n + GX : n;
          let fxn = ((dx[l] + dx[rr] + dx[d] + dx[up])*0.25 - dx[n])*210 - dx[n]*34 - vx[n]*4.2;
          let fyn = ((dy[l] + dy[rr] + dy[d] + dy[up])*0.25 - dy[n])*210 - dy[n]*34 - vy[n]*4.2;
          if (near) {
            const ex = ((i + 0.5)/GX - pu)*GX*cw, ey = ((j + 0.5)/GY - pv)*GY*chh;
            const g = Math.exp(-(ex*ex + ey*ey)*2.6);
            fxn += fx*g*2.3; fyn += fy*g*2.3;
          }
          // scrolling drags the letters: they trail, unevenly, then catch up
          fyn -= sv*0.25*(0.55 + 0.45*Math.sin(i*0.55 + j*0.9));
          ax[n] = fxn; ay[n] = fyn;
        }
        for (let n = 0; n < N; n++) {
          vx[n] += ax[n]*h; vy[n] += ay[n]*h;
          dx[n] = clamp(dx[n] + vx[n]*h, -0.5, 0.5); dy[n] = clamp(dy[n] + vy[n]*h, -0.5, 0.5);
        }
      }
      for (let n = 0; n < N; n++) {
        flowData[n*4] = Math.round(clamp(dx[n]*2*127 + 128, 0, 255));
        flowData[n*4 + 1] = Math.round(clamp(dy[n]*2*127 + 128, 0, 255));
      }
      flowTex.needsUpdate = true;
    }
  };

  return {
    mesh, attach, update,
    dispose: () => {
      disposed = true;
      if (el) el.removeAttribute('data-liquid-live');
      if (document.fonts && document.fonts.removeEventListener) document.fonts.removeEventListener('loadingdone', onFonts);
      geo.dispose(); mat.dispose(); textTex.dispose(); flowTex.dispose();
    },
  };
}
