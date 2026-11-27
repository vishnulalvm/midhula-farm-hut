import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { UNI, NOISE, FOG, RAYS } from './glsl';
import type { Shared } from './fish';

/* The tank itself: water column, light, substrate, hardscape, plants, bubbles. */

export const floorY = (x: number, z: number) =>
  -2.5 + 0.22 * Math.sin(x * 0.31 + 1.3) * Math.cos(z * 0.27 + 0.4) + 0.1 * Math.sin(x * 0.83 + z * 0.61) + 0.05 * Math.sin(x * 1.9 - z * 1.4);

const FLOOR_GLSL = /* glsl */ `
float floorH(vec2 p){
  return -2.5 + 0.22*sin(p.x*0.31+1.3)*cos(p.y*0.27+0.4) + 0.10*sin(p.x*0.83+p.y*0.61) + 0.05*sin(p.x*1.9-p.y*1.4);
}`;

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const h3 = (x: number, y: number, z: number) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const f = (t: number) => t * t * (3 - 2 * t);
  const u = f(x - xi), v = f(y - yi), w = f(z - zi);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(
    l(l(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), l(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u), v),
    l(l(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), l(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u), v), w);
}
const fbm3 = (x: number, y: number, z: number) => noise3(x, y, z) * 0.55 + noise3(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise3(x * 4.3, y * 4.3, z * 4.3) * 0.15;

/* ---------------------------- materials ---------------------------- */

const SOLID_VS = /* glsl */ `
${UNI}
varying vec3 vW; varying vec3 vN; varying float vDist; varying vec2 vUv2;
void main(){
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = modelMatrix*instanceMatrix;
  #endif
  vec4 wp = m*vec4(position, 1.0);
  vec4 mv = viewMatrix*wp;
  vW = wp.xyz; vN = normalize(mat3(m)*normal); vDist = length(mv.xyz); vUv2 = uv;
  gl_Position = projectionMatrix*mv;
}`;

const SOLID_FS = /* glsl */ `
${UNI}
${NOISE}
${FOG}
varying vec3 vW; varying vec3 vN; varying float vDist; varying vec2 vUv2;
void main(){
  vec3 N = normalize(vN);
  vec3 col;
  #ifdef WOOD
    float g = fbm(vec2(vUv2.y*5.0, vUv2.x*46.0));
    col = mix(vec3(0.2,0.12,0.07), vec3(0.52,0.36,0.22), g);
    col *= 0.75 + 0.5*vnoise(vUv2*vec2(120.0, 9.0));
    float moss = smoothstep(0.35, 0.9, N.y)*smoothstep(0.45, 0.7, fbm(vW.xz*3.1+2.0));
    col = mix(col, vec3(0.1,0.26,0.1), moss*0.7);
  #else
    float n = fbm(vW.xy*1.7 + vW.z*1.3);
    float n2 = fbm(vW.zy*4.3 + vW.x*3.1);
    col = mix(vec3(0.17,0.19,0.2), vec3(0.4,0.42,0.41), n);
    float vein = 1.0 - smoothstep(0.0, 0.035, abs(fbm(vW.xy*2.6 + vW.z*2.1) - 0.5));
    col = mix(col, vec3(0.62,0.63,0.6), vein*0.35);
    col *= 0.86 + 0.28*vnoise(vW.xz*38.0 + vW.y*31.0);
    col *= 0.72 + 0.55*n2;
    float moss = smoothstep(0.25, 0.85, N.y)*smoothstep(0.4, 0.62, fbm(vW.xz*2.3+5.0));
    col = mix(col, vec3(0.1,0.27,0.11), moss*0.85);
  #endif
  float diff = 0.5 + 0.5*dot(N, uSunDir); diff *= diff;
  float cau = caustics(vW.xz*0.55 + vW.y*0.15, uTime)*smoothstep(0.05, 0.8, N.y);
  vec3 lit = col*(uAmbCol*0.5 + uSunCol*diff*0.85 + uSunCol*cau*0.38);
  lit *= mix(0.5, 1.0, smoothstep(-2.7, -1.5, vW.y));
  gl_FragColor = vec4(applyFog(lit, vDist), 1.0);
}`;

const SAND_VS = /* glsl */ `
${UNI}
${FLOOR_GLSL}
varying vec3 vW; varying vec3 vN; varying float vDist;
void main(){
  vec4 wp = modelMatrix*vec4(position, 1.0);
  wp.y = floorH(wp.xz);
  float e = 0.25;
  float hx = floorH(wp.xz + vec2(e, 0.0)) - floorH(wp.xz - vec2(e, 0.0));
  float hz = floorH(wp.xz + vec2(0.0, e)) - floorH(wp.xz - vec2(0.0, e));
  vN = normalize(vec3(-hx, 2.0*e, -hz));
  vec4 mv = viewMatrix*wp;
  vW = wp.xyz; vDist = length(mv.xyz);
  gl_Position = projectionMatrix*mv;
}`;

const SAND_FS = /* glsl */ `
${UNI}
${NOISE}
${FOG}
varying vec3 vW; varying vec3 vN; varying float vDist;
void main(){
  vec3 N = normalize(vN);
  float grain = hash21(floor(vW.xz*90.0));
  float grain2 = vnoise(vW.xz*26.0);
  float patchy = fbm(vW.xz*0.55);
  vec3 col = mix(vec3(0.5,0.44,0.32), vec3(0.8,0.73,0.56), patchy);
  col *= 0.8 + 0.25*grain + 0.15*grain2;
  // ripple marks combed by the current
  float rip = sin(vW.x*5.5 + sin(vW.z*1.3)*1.6 + fbm(vW.xz*0.9)*5.0);
  col *= 0.93 + 0.07*rip;
  float diff = clamp(dot(N, uSunDir), 0.0, 1.0);
  float cau = caustics(vW.xz*0.55, uTime);
  vec3 lit = col*(uAmbCol*0.45 + uSunCol*diff*0.55 + uSunCol*cau*0.75);
  gl_FragColor = vec4(applyFog(lit, vDist), 1.0);
}`;

const PLANT_VS = /* glsl */ `
${UNI}
attribute vec3 iPos; attribute vec4 iDim; attribute vec3 iCol1; attribute vec3 iCol2; attribute vec3 iMisc;
varying vec3 vCol; varying float vT; varying float vX; varying float vDist; varying vec3 vW;
void main(){
  float t = position.y;
  float w = iDim.x, h = iDim.y, yaw = iDim.z, bend = iDim.w;
  float prof = iMisc.y < 0.5 ? mix(1.0, 0.22, pow(t, 2.5)) : sin(3.14159*pow(t, 0.72))*0.97 + 0.03;
  float ribbon = iMisc.y < 0.5 ? 1.0 : 0.0;
  float tw = ribbon*t*1.1*sin(iMisc.x*3.0);
  vec3 p = vec3(position.x*w*prof*cos(tw), h*t*(1.0 - 0.3*t*abs(sin(bend))), h*t*t*sin(bend) + position.x*w*prof*sin(tw));
  p.x += ribbon*sin(t*2.7 + iMisc.x)*h*0.04*t;
  float ph = uTime*0.85 + iMisc.x + iPos.x*0.6 + iPos.z*0.4;
  float st = t*t*h*iMisc.z;
  vec2 sway = vec2(sin(ph + t*1.8), cos(ph*0.8 + t*1.3))*st*0.085;
  sway.x += sin(uTime*0.23 + iPos.z*0.2 + iPos.x*0.1)*st*0.07;
  float cy = cos(yaw), sy = sin(yaw);
  vec3 q = vec3(p.x*cy + p.z*sy, p.y, -p.x*sy + p.z*cy);
  q.xz += sway;
  vec3 wp = iPos + q;
  vec4 mv = viewMatrix*vec4(wp, 1.0);
  vCol = mix(iCol1, iCol2, t); vT = t; vX = position.x*2.0; vW = wp; vDist = length(mv.xyz);
  gl_Position = projectionMatrix*mv;
}`;

const PLANT_FS = /* glsl */ `
${UNI}
${NOISE}
${FOG}
varying vec3 vCol; varying float vT; varying float vX; varying float vDist; varying vec3 vW;
void main(){
  float mid = smoothstep(0.0, 0.2, abs(vX));
  vec3 col = vCol*mix(0.68, 1.0, mid);
  col *= 0.45 + 0.8*vT;
  float fl = sin(vW.x*3.1 + uTime*1.1)*sin(vW.z*2.7 - uTime*0.8);
  col *= 0.95 + 0.22*fl*smoothstep(0.2, 1.0, vT);
  col += vCol*0.14*smoothstep(0.55, 1.0, vT);
  vec3 lit = col*(uAmbCol*0.7 + uSunCol*0.58);
  gl_FragColor = vec4(applyFog(lit, vDist), 1.0);
}`;

const BG_VS = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = position.xy*0.5 + 0.5; gl_Position = vec4(position.xy, 0.9999, 1.0); }`;

const BG_FS = /* glsl */ `
${UNI}
${NOISE}
${FOG}
${RAYS}
varying vec2 vUv;
void main(){
  vec3 col = waterColor(vUv.y);
  float glow = exp(-length((vUv - vec2(0.5, 1.12))*vec2(uAspect*0.5, 1.0))*2.3);
  col += uSunCol*glow*0.24*uRay;
  col += uSunCol*godRays(vUv)*0.17*uRay;
  col *= 0.9 + 0.2*fbm(vUv*vec2(uAspect, 1.0)*2.2 + uTime*0.02);
  gl_FragColor = vec4(col, 1.0);
}`;

const RAY_FS = /* glsl */ `
${UNI}
${NOISE}
${RAYS}
varying vec2 vUv;
void main(){
  float v = smoothstep(1.25, 0.35, length((vUv - 0.5)*vec2(1.0, 1.1))*1.5);
  gl_FragColor = vec4(uSunCol*godRays(vUv)*0.085*uRay*v, 1.0);
}`;

const DUST_VS = /* glsl */ `
${UNI}
attribute vec3 aSeed;
uniform vec3 uCam; uniform float uPointScale;
varying float vA;
void main(){
  vec3 box = vec3(22.0, 9.0, 22.0);
  vec3 p = aSeed*box + vec3(sin(uTime*0.11 + aSeed.y*40.0)*0.4, uTime*0.035*(0.4 + aSeed.x), cos(uTime*0.09 + aSeed.x*40.0)*0.4);
  p = mod(p - uCam, box) - box*0.5 + uCam;
  vec4 mv = viewMatrix*vec4(p, 1.0);
  float d = -mv.z;
  float size = mix(0.01, 0.034, fract(aSeed.z*13.0));
  gl_PointSize = clamp(size*uPointScale/max(d, 0.1), 1.0, 36.0);
  vA = smoothstep(0.25, 1.4, d)*exp(-d*0.1)*(0.3 + 0.7*fract(aSeed.z*7.0));
  gl_Position = projectionMatrix*mv;
}`;

const DUST_FS = /* glsl */ `
varying float vA;
void main(){
  float r = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.08, r)*vA*0.55;
  gl_FragColor = vec4(vec3(0.82, 0.96, 0.9), a);
}`;

const BUBBLE_VS = /* glsl */ `
${UNI}
attribute vec3 aOrigin; attribute vec3 aSeed;
uniform float uPointScale;
varying float vA;
void main(){
  float H = 8.4;
  float y = mod(aSeed.x*H + uTime*(0.75 + aSeed.y*0.7), H);
  float wob = 0.05 + y*0.035;
  vec3 p = aOrigin + vec3(sin(y*2.6 + aSeed.z*30.0)*wob, y, cos(y*2.1 + aSeed.z*17.0)*wob);
  vec4 mv = viewMatrix*vec4(p, 1.0);
  float d = length(mv.xyz);
  float size = (0.025 + aSeed.y*0.05)*(0.6 + y*0.09);
  gl_PointSize = clamp(size*uPointScale/max(-mv.z, 0.1), 1.5, 48.0);
  vA = smoothstep(0.0, 0.5, y)*smoothstep(H, H - 1.2, y)*exp(-d*uFog*0.9);
  gl_Position = projectionMatrix*mv;
}`;

const BUBBLE_FS = /* glsl */ `
varying float vA;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c)*2.0;
  float body = smoothstep(1.0, 0.86, r);
  float ring = smoothstep(0.5, 0.95, r);
  float hl = smoothstep(0.26, 0.0, length(c - vec2(-0.16, -0.18)));
  float a = body*(0.1 + 0.5*ring) + hl*0.75*body;
  gl_FragColor = vec4(vec3(0.85, 1.0, 0.98), a*vA);
}`;

const SURF_FS = /* glsl */ `
${UNI}
${NOISE}
uniform float uRay;
varying vec3 vW; varying vec3 vN; varying float vDist; varying vec2 vUv2;
void main(){
  float c = caustics(vW.xz*0.2, uTime*0.6);
  float fade = exp(-vDist*0.075);
  gl_FragColor = vec4(uSunCol*c*0.1*fade*uRay, 1.0);
}`;

/* ------------------------------ builders ------------------------------ */

function rockGeometry(seed: number) {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 9);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = fbm3(x * 1.25 + seed, y * 1.25 + seed * 1.7, z * 1.25 - seed);
    const ridge = Math.abs(noise3(x * 2.6 - seed, y * 2.6, z * 2.6 + seed) - 0.5) * 2;
    let k = 0.62 + n * 0.75 - ridge * 0.14;
    // strata: stepped layers read as real stone
    const layer = Math.sin((y + n * 0.6) * 7);
    k += layer * 0.03;
    const ny = y * k;
    p.setXYZ(i, x * k, ny < -0.55 ? -0.55 + (ny + 0.55) * 0.2 : ny, z * k);
  }
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.count * 2), 2));
  return g;
}

function branchGeometry(pts: THREE.Vector3[], r0: number, r1: number, seed: number) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const N = 44, R = 9;
  const fr = curve.computeFrenetFrames(N, false);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N; const c = curve.getPointAt(u);
    const rad = (r0 + (r1 - r0) * Math.pow(u, 0.8)) * (0.85 + 0.3 * noise3(u * 9 + seed, seed, 0));
    for (let j = 0; j <= R; j++) {
      const a = (j / R) * Math.PI * 2;
      const kn = 1 + 0.22 * (noise3(u * 14 + seed, Math.cos(a) * 1.5, Math.sin(a) * 1.5) - 0.5);
      const cx = Math.cos(a) * rad * kn, cy = Math.sin(a) * rad * kn;
      pos.push(c.x + fr.normals[i].x * cx + fr.binormals[i].x * cy, c.y + fr.normals[i].y * cx + fr.binormals[i].y * cy, c.z + fr.normals[i].z * cx + fr.binormals[i].z * cy);
      uv.push(u, j / R);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) {
    const a = i * (R + 1) + j, b = a + R + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

interface Blade { x: number; y: number; z: number; w: number; h: number; yaw: number; bend: number; c1: number[]; c2: number[]; phase: number; shape: number; sway: number }

export interface World { dispose(): void; bg: THREE.Mesh }

export function buildWorld(scene: THREE.Scene, shared: Shared, xs: number, low: boolean): World {
  const R = rng(20261126);
  const rr = (a: number, b: number) => a + (b - a) * R();
  const disposables: { dispose(): void }[] = [];
  const mat = (o: THREE.ShaderMaterialParameters) => { const m = new THREE.ShaderMaterial({ ...o, uniforms: shared as never }); disposables.push(m); return m; };
  const add = <T extends THREE.Object3D>(o: T) => { scene.add(o); return o; };

  /* water column + light */
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  disposables.push(tri);
  // drawn after everything solid, at the far plane, so the water is only shaded where nothing covers it
  const bg = new THREE.Mesh(tri, mat({ vertexShader: BG_VS, fragmentShader: BG_FS, depthTest: true, depthWrite: false }));
  bg.frustumCulled = false; bg.renderOrder = 500; add(bg);
  const rays = new THREE.Mesh(tri, mat({ vertexShader: BG_VS, fragmentShader: RAY_FS, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
  rays.frustumCulled = false; rays.renderOrder = 1000; add(rays);

  /* surface seen from below */
  const surfG = new THREE.PlaneGeometry(90, 100, 1, 1); surfG.rotateX(Math.PI / 2); disposables.push(surfG);
  const surf = new THREE.Mesh(surfG, mat({ vertexShader: SOLID_VS, fragmentShader: SURF_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  surf.position.set(0, 5.6, -10); add(surf);

  /* sand */
  const sandG = new THREE.PlaneGeometry(70, 96, low ? 70 : 140, low ? 96 : 190); sandG.rotateX(-Math.PI / 2); disposables.push(sandG);
  const sand = new THREE.Mesh(sandG, mat({ vertexShader: SAND_VS, fragmentShader: SAND_FS }));
  sand.position.set(0, 0, -12); sand.frustumCulled = false; add(sand);

  /* stone */
  const rockMat = mat({ vertexShader: SOLID_VS, fragmentShader: SOLID_FS });
  const rockGeos = [rockGeometry(1.7), rockGeometry(5.2), rockGeometry(9.4), rockGeometry(13.9)];
  disposables.push(...rockGeos);
  const rocks: [number, number, number, number, number][] = [
    [-5.2, 1.5, 2.2, 1.6, 1.8], [-3.3, 2.7, 1.1, 0.8, 1.0], [6.0, -1.5, 2.6, 2.3, 2.2], [4.2, 0.9, 1.2, 0.9, 1.1], [-7.6, -4, 3.0, 2.9, 2.5],
    [0.6, -3.2, 0.9, 0.55, 0.8], [-4.5, -9, 2.0, 1.5, 1.8], [5.5, -11, 2.8, 2.5, 2.3], [2.6, -7.6, 1.0, 0.7, 0.9], [-1.4, -10.6, 0.8, 0.5, 0.75],
    [-6, -24.2, 3.2, 2.7, 2.4], [6.5, -25, 3.4, 3.1, 2.6], [0.5, -27, 2.6, 1.7, 2.2], [-3, -25.8, 1.4, 1.0, 1.2], [3.4, -23.6, 1.2, 0.8, 1.1],
    [-8.2, -17, 2.4, 2.3, 2.0], [8.4, -18, 2.2, 2.1, 2.0], [-1.8, -22.6, 0.7, 0.45, 0.65],
  ];
  rocks.forEach(([x, z, sx, sy, sz], i) => {
    const m = new THREE.Mesh(rockGeos[i % rockGeos.length], rockMat);
    const px = x * xs;
    m.position.set(px, floorY(px, z) + sy * 0.38, z);
    m.scale.set(sx * (0.6 + 0.4 * xs), sy, sz);
    m.rotation.set(rr(-0.15, 0.15), rr(0, 6.28), rr(-0.15, 0.15));
    add(m);
  });
  // gravel
  const pebG = new THREE.IcosahedronGeometry(1, 1); disposables.push(pebG);
  const nPeb = low ? 260 : 620;
  const peb = new THREE.InstancedMesh(pebG, rockMat, nPeb);
  const dm = new THREE.Object3D();
  for (let i = 0; i < nPeb; i++) {
    const x = rr(-9, 9) * xs, z = rr(-30, 9);
    const s = rr(0.03, 0.13);
    dm.position.set(x, floorY(x, z) + s * 0.2, z);
    dm.scale.set(s * rr(0.8, 1.5), s * rr(0.45, 0.8), s * rr(0.8, 1.4));
    dm.rotation.set(rr(-0.3, 0.3), rr(0, 6.28), rr(-0.3, 0.3));
    dm.updateMatrix(); peb.setMatrixAt(i, dm.matrix);
  }
  peb.frustumCulled = false; add(peb);

  /* driftwood */
  const woodMat = new THREE.ShaderMaterial({ uniforms: shared as never, vertexShader: SOLID_VS, fragmentShader: SOLID_FS, defines: { WOOD: 1 } });
  disposables.push(woodMat);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x * xs, y, z);
  const wood: [THREE.Vector3[], number, number][] = [
    [[V(-5.6, -2.5, -0.6), V(-4.4, -1.4, -1.0), V(-2.8, -0.2, -1.6), V(-1.2, 0.9, -2.0), V(0.4, 1.3, -2.6)], 0.34, 0.07],
    [[V(-3.4, -0.7, -1.4), V(-3.0, 0.4, -0.6), V(-3.3, 1.5, 0.1)], 0.12, 0.03],
    [[V(-1.9, 0.4, -1.9), V(-1.0, 0.2, -1.0), V(-0.2, -0.5, -0.4)], 0.09, 0.025],
    [[V(-4.2, -2.5, -6.2), V(-3.2, -0.6, -6.0), V(-1.4, 1.2, -6.4), V(0.8, 1.7, -6.9), V(2.8, 0.9, -7.6), V(4.2, -0.4, -8.2)], 0.4, 0.08],
    [[V(0.6, 1.7, -6.9), V(1.1, 2.6, -6.3), V(1.0, 3.4, -5.6)], 0.11, 0.03],
    [[V(-1.6, 1.0, -6.4), V(-2.2, 1.9, -7.2), V(-2.0, 2.8, -8.0)], 0.1, 0.025],
    [[V(5.6, -2.5, -23.4), V(4.6, -1.0, -24.2), V(2.9, 0.4, -25.2), V(1.0, 1.0, -25.6)], 0.36, 0.07],
    [[V(3.4, 0.0, -24.9), V(3.2, 1.2, -24.2), V(3.8, 2.2, -23.8)], 0.1, 0.03],
    [[V(-6.4, -2.5, -19.8), V(-5.6, -1.2, -20.8), V(-4.9, 0.2, -22.4), V(-4.6, 1.4, -23.4)], 0.22, 0.04],
  ];
  wood.forEach(([pts, r0, r1], i) => {
    const g = branchGeometry(pts, r0, r1, i * 3.7 + 1); disposables.push(g);
    add(new THREE.Mesh(g, woodMat));
  });

  /* plants */
  const blades: Blade[][] = [[], [], []];
  const zone = (z: number) => (z > -5 ? 0 : z > -16 ? 1 : 2);
  const push = (b: Blade) => blades[zone(b.z)].push(b);
  const dens = low ? 0.5 : 1;
  const G = { vd: [0.03, 0.2, 0.08], vl: [0.2, 0.5, 0.17], gd: [0.04, 0.22, 0.07], gl: [0.36, 0.7, 0.22], sd: [0.03, 0.16, 0.07], sl: [0.2, 0.52, 0.18], rd: [0.2, 0.25, 0.1], rl: [0.86, 0.28, 0.2], rl2: [0.95, 0.45, 0.25] };
  const jit = (c: number[], k = 0.12) => c.map((v) => v * (1 + rr(-k, k)));

  const vallis = (cx: number, cz: number, n: number, spread: number, hMin: number, hMax: number) => {
    for (let i = 0; i < Math.round(n * dens); i++) {
      const a = rr(0, 6.28), r = Math.sqrt(R()) * spread;
      const x = (cx + Math.cos(a) * r) * xs, z = cz + Math.sin(a) * r * 0.7;
      push({ x, y: floorY(x, z) - 0.05, z, w: rr(0.16, 0.3), h: rr(hMin, hMax), yaw: rr(0, 6.28), bend: rr(-0.55, 0.55), c1: jit(G.vd), c2: jit(G.vl), phase: rr(0, 6.28), shape: 0, sway: rr(0.8, 1.3) });
    }
  };
  const curtain = (z0: number, n: number, hMin: number, hMax: number) => {
    for (let i = 0; i < Math.round(n * dens); i++) {
      const x = rr(-10.5, 10.5) * xs, z = z0 + rr(-1.2, 1.2);
      push({ x, y: floorY(x, z) - 0.05, z, w: rr(0.2, 0.38), h: rr(hMin, hMax), yaw: rr(0, 6.28), bend: rr(-0.5, 0.5), c1: jit(G.vd), c2: jit(G.vl), phase: rr(0, 6.28), shape: 0, sway: rr(0.8, 1.3) });
    }
  };
  const rosette = (cx: number, cz: number, n: number, h: number) => {
    const x0 = cx * xs;
    for (let i = 0; i < n; i++) {
      const yaw = (i / n) * 6.28 + rr(-0.3, 0.3);
      push({ x: x0 + rr(-0.06, 0.06), y: floorY(x0, cz) - 0.03, z: cz + rr(-0.06, 0.06), w: h * rr(0.16, 0.24), h: h * rr(0.7, 1.15), yaw, bend: rr(0.35, 1.0), c1: jit(G.sd), c2: jit(G.sl), phase: rr(0, 6.28), shape: 1, sway: rr(0.35, 0.6) });
    }
  };
  const bush = (cx: number, cz: number, n: number, spread: number, h: number) => {
    for (let i = 0; i < Math.round(n * dens); i++) {
      const a = rr(0, 6.28), r = Math.sqrt(R()) * spread;
      const x = (cx + Math.cos(a) * r) * xs, z = cz + Math.sin(a) * r;
      const hh = h * rr(0.55, 1.1) * (1 - 0.45 * (r / spread));
      const y0 = floorY(x, z);
      const leaves = 5 + Math.floor(R() * 4);
      for (let l = 0; l < leaves; l++) {
        const t = (l + 0.5) / leaves;
        push({ x, y: y0 + hh * t * 0.82, z, w: rr(0.07, 0.11), h: rr(0.2, 0.34), yaw: rr(0, 6.28), bend: rr(0.6, 1.2), c1: jit(t > 0.5 ? G.rl : G.rd), c2: jit(t > 0.5 ? G.rl2 : G.rl), phase: rr(0, 6.28), shape: 1, sway: 0.5 + t });
      }
      push({ x, y: y0, z, w: 0.035, h: hh * 0.9, yaw: rr(0, 6.28), bend: rr(-0.1, 0.1), c1: [0.1, 0.16, 0.06], c2: [0.4, 0.25, 0.12], phase: rr(0, 6.28), shape: 0, sway: 0.4 });
    }
  };
  const carpet = (cx: number, cz: number, radius: number, n: number) => {
    for (let i = 0; i < Math.round((n * dens) / 5); i++) {
      const a = rr(0, 6.28), r = Math.pow(R(), 0.6) * radius;
      const x = (cx + Math.cos(a) * r) * xs, z = cz + Math.sin(a) * r;
      const edge = 1 - r / radius;
      const y = floorY(x, z) - 0.02, c1 = jit(G.gd), c2 = jit(G.gl), hh = rr(0.16, 0.36) * (0.45 + edge);
      for (let b = 0; b < 6; b++) {
        push({ x: x + rr(-0.04, 0.04), y, z: z + rr(-0.04, 0.04), w: rr(0.022, 0.04), h: hh * rr(0.6, 1.15), yaw: rr(0, 6.28), bend: rr(0.15, 1.0), c1, c2, phase: rr(0, 6.28), shape: 0, sway: rr(0.6, 1.2) });
      }
    }
  };

  // hero framing, mid jungle, arena backdrop
  if (xs > 0.7) { vallis(-3.5, 6.4, 22, 0.8, 3.2, 5.6); vallis(3.7, 5.9, 18, 0.75, 3.0, 5.2); }
  else { vallis(-4.6, 6.2, 12, 0.5, 3.0, 5.0); vallis(4.9, 5.6, 10, 0.5, 2.8, 4.6); }
  vallis(-7.2, 0.5, 26, 1.3, 3.4, 6.5); vallis(7.6, 1.0, 24, 1.2, 3.4, 6.5);
  curtain(-6.2, 90, 3.5, 7.2);
  vallis(-6.2, -8, 22, 1.2, 3.4, 6.5); vallis(6.8, -9.5, 24, 1.2, 3.4, 6.8);
  vallis(-5.8, -13.2, 20, 1.1, 3.2, 6.2); vallis(6.0, -14.6, 22, 1.1, 3.2, 6.4);
  curtain(-28.6, 110, 3.8, 7.6);
  vallis(-7.8, -21, 20, 1.2, 3.4, 6.6); vallis(8.0, -21.6, 20, 1.2, 3.4, 6.6);
  ([[-4.2, 3.4, 11, 1.3], [2.6, 2.2, 10, 1.0], [5.4, 2.6, 12, 1.5], [-2.0, -0.4, 9, 0.9], [-6.4, -2.2, 12, 1.6], [3.6, -3.8, 10, 1.2],
    [-2.6, -7.8, 11, 1.3], [4.0, -6.2, 10, 1.1], [-5.8, -11, 12, 1.5], [1.2, -12.4, 9, 1.0], [6.6, -13, 12, 1.5],
    [-4.6, -19.6, 11, 1.3], [5.0, -20.4, 12, 1.4], [-2.2, -24.6, 12, 1.5], [2.2, -26, 12, 1.5], [7.4, -23, 12, 1.6], [-7.6, -24, 12, 1.6]] as number[][])
    .forEach(([x, z, n, h]) => rosette(x, z, n, h));
  bush(4.9, 2.4, 20, 0.7, 1.7); bush(-6.3, -3.4, 24, 0.85, 2.2); bush(7.4, -5, 22, 0.8, 2.3);
  bush(3.2, -9.4, 20, 0.7, 1.8); bush(-3.0, -12.6, 22, 0.75, 2.0); bush(5.4, -22.6, 22, 0.8, 2.0); bush(-5.4, -23.2, 24, 0.85, 2.2);
  bush(0.4, -25.6, 16, 0.6, 1.5);
  carpet(0, 3.2, 4.4, 3400); carpet(-1.8, -4.2, 3.6, 2400); carpet(1.8, -10.4, 3.6, 2400); carpet(0, -21, 5.6, 4200); carpet(-4.4, -15.6, 2.8, 1500); carpet(4.4, -16.6, 2.8, 1500);

  const bladeG = new THREE.PlaneGeometry(1, 1, 2, 8); bladeG.translate(0, 0.5, 0);
  // carpet grass is a few centimetres tall: on light devices its blades use 3 segments instead of 8
  const shortG = new THREE.PlaneGeometry(1, 1, 2, 3); shortG.translate(0, 0.5, 0);
  const isShort = (b: Blade) => low && b.shape === 0 && b.h < 0.5;
  const plantMat = mat({ vertexShader: PLANT_VS, fragmentShader: PLANT_FS, side: THREE.DoubleSide });
  const groups: [Blade[], THREE.BufferGeometry][] = [];
  blades.forEach((zoneList) => { groups.push([zoneList.filter((b) => !isShort(b)), bladeG], [zoneList.filter(isShort), shortG]); });
  groups.forEach(([list, bladeG]) => {
    if (!list.length) return;
    const g = new THREE.InstancedBufferGeometry();
    g.index = bladeG.index;
    g.setAttribute('position', bladeG.getAttribute('position'));
    const n = list.length;
    const iPos = new Float32Array(n * 3), iDim = new Float32Array(n * 4), c1 = new Float32Array(n * 3), c2 = new Float32Array(n * 3), misc = new Float32Array(n * 3);
    const box = new THREE.Box3();
    list.forEach((b, i) => {
      iPos.set([b.x, b.y, b.z], i * 3); iDim.set([b.w, b.h, b.yaw, b.bend], i * 4);
      c1.set(b.c1, i * 3); c2.set(b.c2, i * 3); misc.set([b.phase, b.shape, b.sway], i * 3);
      box.expandByPoint(new THREE.Vector3(b.x, b.y, b.z)); box.expandByPoint(new THREE.Vector3(b.x, b.y + b.h, b.z));
    });
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(iPos, 3));
    g.setAttribute('iDim', new THREE.InstancedBufferAttribute(iDim, 4));
    g.setAttribute('iCol1', new THREE.InstancedBufferAttribute(c1, 3));
    g.setAttribute('iCol2', new THREE.InstancedBufferAttribute(c2, 3));
    g.setAttribute('iMisc', new THREE.InstancedBufferAttribute(misc, 3));
    g.instanceCount = n;
    g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    g.boundingSphere.radius += 2;
    disposables.push(g);
    add(new THREE.Mesh(g, plantMat));
  });
  disposables.push(bladeG, shortG);

  /* suspended particles */
  const nDust = low ? 380 : 900;
  const dustG = new THREE.BufferGeometry();
  const ds = new Float32Array(nDust * 3); for (let i = 0; i < ds.length; i++) ds[i] = R();
  dustG.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(nDust * 3), 3));
  dustG.setAttribute('aSeed', new THREE.Float32BufferAttribute(ds, 3));
  disposables.push(dustG);
  const dust = new THREE.Points(dustG, mat({ vertexShader: DUST_VS, fragmentShader: DUST_FS, transparent: true, depthWrite: false }));
  dust.frustumCulled = false; add(dust);

  /* bubble columns */
  const streams: [number, number][] = [[4.5, 1.3], [-4.0, -8.6], [3.1, -23.2], [-6.6, -1.2]];
  const per = low ? 22 : 38;
  const bo = new Float32Array(streams.length * per * 3), bs = new Float32Array(streams.length * per * 3);
  streams.forEach(([x, z], si) => {
    for (let i = 0; i < per; i++) {
      const k = (si * per + i) * 3; const px = x * xs;
      bo.set([px + rr(-0.12, 0.12), floorY(px, z) + 0.3, z + rr(-0.12, 0.12)], k);
      bs.set([R(), R(), R()], k);
    }
  });
  const bubG = new THREE.BufferGeometry();
  bubG.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(bo.length), 3));
  bubG.setAttribute('aOrigin', new THREE.Float32BufferAttribute(bo, 3));
  bubG.setAttribute('aSeed', new THREE.Float32BufferAttribute(bs, 3));
  disposables.push(bubG);
  const bub = new THREE.Points(bubG, mat({ vertexShader: BUBBLE_VS, fragmentShader: BUBBLE_FS, transparent: true, depthWrite: false }));
  bub.frustumCulled = false; add(bub);

  return { bg, dispose: () => disposables.forEach((d) => d.dispose()) };
}
