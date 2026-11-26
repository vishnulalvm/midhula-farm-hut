import * as THREE from 'three';
import { UNI, NOISE, FOG } from './glsl';

/* ------------------------------------------------------------------ */
/*  Species definitions: body plan, fins, surface, swimming character  */
/* ------------------------------------------------------------------ */

export type V3 = [number, number, number];
export type SpeciesId = 'betta' | 'guppy' | 'goldfish' | 'angelfish' | 'molly' | 'tetra' | 'gourami';
type FinShape = 'round' | 'fan' | 'long' | 'flag' | 'sail' | 'spike';
interface FinDef { s0: number; s1: number; h: number; lean: number; shape: FinShape }

export interface SpeciesDef {
  pattern: number;
  len: number; hh: number; hw: number; peak: number; blunt: number; ped: number; belly: number;
  caudal: { type: 'veil' | 'delta' | 'fork' | 'round'; len: number; spread: number; fork?: number };
  dorsal: FinDef; anal: FinDef;
  ventral: { s: number; len: number; w: number };
  pectoral: { s: number; len: number };
  eye: { s: number; y: number; r: number };
  scaleN: number; scaleVis: number; spec: number; irid: number; finAlpha: number; rayN: number;
  amp: number; finAmp: number; flow: number;
  sim: { cruise: number; turn: number; hover: number; beat: number; idle: number; pitch: number };
  radius: number;
}

export const SPECIES: Record<SpeciesId, SpeciesDef> = {
  betta: {
    pattern: 0, len: 0.62, hh: 0.17, hw: 0.085, peak: 0.36, blunt: 0.55, ped: 0.34, belly: 0.1,
    caudal: { type: 'veil', len: 0.95, spread: 1.32 },
    dorsal: { s0: 0.48, s1: 0.95, h: 0.72, lean: 0.95, shape: 'fan' },
    anal: { s0: 0.4, s1: 0.97, h: 0.62, lean: 0.6, shape: 'long' },
    ventral: { s: 0.3, len: 0.7, w: 0.07 }, pectoral: { s: 0.24, len: 0.22 },
    eye: { s: 0.085, y: 0.22, r: 0.03 },
    scaleN: 54, scaleVis: 0.45, spec: 0.5, irid: 0.5, finAlpha: 0.86, rayN: 26,
    amp: 0.1, finAmp: 0.1, flow: 0.11,
    sim: { cruise: 0.3, turn: 1.5, hover: 0.4, beat: 15, idle: 2.2, pitch: 0.35 }, radius: 0.62,
  },
  guppy: {
    pattern: 1, len: 0.42, hh: 0.13, hw: 0.075, peak: 0.38, blunt: 0.6, ped: 0.32, belly: 0.3,
    caudal: { type: 'delta', len: 0.8, spread: 0.6 },
    dorsal: { s0: 0.48, s1: 0.68, h: 0.45, lean: 1.3, shape: 'flag' },
    anal: { s0: 0.58, s1: 0.7, h: 0.18, lean: 0.7, shape: 'round' },
    ventral: { s: 0.44, len: 0.16, w: 0.08 }, pectoral: { s: 0.25, len: 0.2 },
    eye: { s: 0.1, y: 0.25, r: 0.034 },
    scaleN: 48, scaleVis: 0.35, spec: 0.55, irid: 0.35, finAlpha: 0.84, rayN: 20,
    amp: 0.11, finAmp: 0.09, flow: 0.06,
    sim: { cruise: 0.5, turn: 2.6, hover: 0.12, beat: 17, idle: 4, pitch: 0.4 }, radius: 0.4,
  },
  goldfish: {
    pattern: 2, len: 0.86, hh: 0.26, hw: 0.165, peak: 0.4, blunt: 0.5, ped: 0.3, belly: 0.35,
    caudal: { type: 'fork', len: 0.68, spread: 0.95, fork: 0.42 },
    dorsal: { s0: 0.32, s1: 0.78, h: 0.36, lean: 0.55, shape: 'sail' },
    anal: { s0: 0.68, s1: 0.83, h: 0.26, lean: 0.7, shape: 'round' },
    ventral: { s: 0.46, len: 0.25, w: 0.1 }, pectoral: { s: 0.27, len: 0.22 },
    eye: { s: 0.1, y: 0.3, r: 0.03 },
    scaleN: 38, scaleVis: 0.50, spec: 0.7, irid: 0.3, finAlpha: 0.8, rayN: 18,
    amp: 0.1, finAmp: 0.08, flow: 0.07,
    sim: { cruise: 0.45, turn: 1.6, hover: 0.15, beat: 11, idle: 2.6, pitch: 0.3 }, radius: 0.72,
  },
  angelfish: {
    pattern: 3, len: 0.62, hh: 0.45, hw: 0.065, peak: 0.47, blunt: 0.78, ped: 0.17, belly: 0.0,
    caudal: { type: 'fork', len: 0.55, spread: 0.72, fork: 0.16 },
    dorsal: { s0: 0.36, s1: 0.9, h: 1.05, lean: 0.75, shape: 'spike' },
    anal: { s0: 0.44, s1: 0.9, h: 1.1, lean: 0.85, shape: 'spike' },
    ventral: { s: 0.34, len: 1.2, w: 0.03 }, pectoral: { s: 0.3, len: 0.22 },
    eye: { s: 0.13, y: 0.18, r: 0.042 },
    scaleN: 48, scaleVis: 0.25, spec: 0.85, irid: 0.3, finAlpha: 0.8, rayN: 22,
    amp: 0.075, finAmp: 0.05, flow: 0.04,
    sim: { cruise: 0.28, turn: 1.3, hover: 0.45, beat: 13, idle: 2, pitch: 0.25 }, radius: 0.85,
  },
  molly: {
    pattern: 4, len: 0.52, hh: 0.16, hw: 0.09, peak: 0.4, blunt: 0.55, ped: 0.42, belly: 0.22,
    caudal: { type: 'round', len: 0.42, spread: 0.8 },
    dorsal: { s0: 0.36, s1: 0.7, h: 0.36, lean: 0.5, shape: 'round' },
    anal: { s0: 0.6, s1: 0.72, h: 0.2, lean: 0.8, shape: 'round' },
    ventral: { s: 0.42, len: 0.18, w: 0.07 }, pectoral: { s: 0.26, len: 0.2 },
    eye: { s: 0.1, y: 0.25, r: 0.03 },
    scaleN: 48, scaleVis: 0.25, spec: 0.75, irid: 0.5, finAlpha: 0.93, rayN: 16,
    amp: 0.1, finAmp: 0.06, flow: 0.04,
    sim: { cruise: 0.48, turn: 2.2, hover: 0.12, beat: 15, idle: 3.4, pitch: 0.35 }, radius: 0.42,
  },
  tetra: {
    pattern: 5, len: 0.3, hh: 0.125, hw: 0.06, peak: 0.38, blunt: 0.6, ped: 0.28, belly: 0.15,
    caudal: { type: 'fork', len: 0.42, spread: 0.75, fork: 0.52 },
    dorsal: { s0: 0.42, s1: 0.58, h: 0.36, lean: 0.8, shape: 'flag' },
    anal: { s0: 0.6, s1: 0.82, h: 0.22, lean: 0.7, shape: 'round' },
    ventral: { s: 0.42, len: 0.15, w: 0.06 }, pectoral: { s: 0.26, len: 0.17 },
    eye: { s: 0.1, y: 0.22, r: 0.045 },
    scaleN: 35, scaleVis: 0.12, spec: 0.6, irid: 0.25, finAlpha: 0.28, rayN: 14,
    amp: 0.12, finAmp: 0.05, flow: 0.02,
    sim: { cruise: 0.62, turn: 3.2, hover: 0, beat: 19, idle: 5, pitch: 0.35 }, radius: 0.3,
  },
  gourami: {
    pattern: 6, len: 0.6, hh: 0.24, hw: 0.08, peak: 0.45, blunt: 0.6, ped: 0.5, belly: 0.1,
    caudal: { type: 'round', len: 0.38, spread: 0.85 },
    dorsal: { s0: 0.3, s1: 0.93, h: 0.26, lean: 0.5, shape: 'long' },
    anal: { s0: 0.36, s1: 0.95, h: 0.27, lean: 0.4, shape: 'long' },
    ventral: { s: 0.3, len: 1.0, w: 0.025 }, pectoral: { s: 0.27, len: 0.2 },
    eye: { s: 0.1, y: 0.25, r: 0.032 },
    scaleN: 48, scaleVis: 0.30, spec: 0.6, irid: 0.35, finAlpha: 0.85, rayN: 30,
    amp: 0.085, finAmp: 0.05, flow: 0.04,
    sim: { cruise: 0.3, turn: 1.6, hover: 0.35, beat: 13, idle: 2.4, pitch: 0.3 }, radius: 0.5,
  },
};

/* ---------------- Colour variants (keyed by catalogue id) ---------------- */

export interface Variant {
  species: SpeciesId;
  a: V3; b: V3; c: V3; d?: V3; finA: V3; finB: V3; sheen: V3; eye: V3; patch?: number;
}

export const VARIANTS: Record<string, Variant> = {
  'betta-royal-blue': { species: 'betta', a: [0.03, 0.07, 0.3], b: [0.08, 0.27, 0.85], c: [0.2, 0.8, 1], finA: [0.07, 0.22, 0.82], finB: [0.78, 0.08, 0.22], sheen: [0.25, 0.75, 1], eye: [0.12, 0.3, 0.5] },
  'betta-crimson': { species: 'betta', a: [0.3, 0.03, 0.05], b: [0.86, 0.07, 0.09], c: [1, 0.5, 0.4], finA: [0.82, 0.06, 0.09], finB: [0.98, 0.3, 0.16], sheen: [1, 0.45, 0.35], eye: [0.4, 0.12, 0.1] },
  'guppy-sunset': { species: 'guppy', a: [0.56, 0.58, 0.46], b: [0.97, 0.52, 0.1], c: [0.1, 0.08, 0.1], finA: [1, 0.5, 0.07], finB: [0.95, 0.2, 0.08], sheen: [1, 0.85, 0.5], eye: [0.75, 0.75, 0.7] },
  'guppy-blue': { species: 'guppy', a: [0.55, 0.6, 0.6], b: [0.12, 0.42, 0.92], c: [0.03, 0.06, 0.22], finA: [0.14, 0.5, 0.96], finB: [0.08, 0.18, 0.7], sheen: [0.5, 0.9, 1], eye: [0.75, 0.78, 0.8] },
  'goldfish-red': { species: 'goldfish', a: [0.98, 0.4, 0.05], b: [1, 0.74, 0.3], c: [0.97, 0.95, 0.9], finA: [1, 0.5, 0.1], finB: [1, 0.76, 0.42], sheen: [1, 0.85, 0.5], eye: [0.95, 0.75, 0.3], patch: 2 },
  'goldfish-red-white': { species: 'goldfish', a: [0.97, 0.3, 0.05], b: [1, 0.86, 0.7], c: [0.97, 0.95, 0.9], finA: [1, 0.86, 0.78], finB: [1, 0.95, 0.9], sheen: [1, 0.9, 0.8], eye: [0.9, 0.9, 0.85], patch: 0.46 },
  'angelfish-zebra': { species: 'angelfish', a: [0.82, 0.84, 0.8], b: [0.05, 0.06, 0.07], c: [0.9, 0.8, 0.45], finA: [0.74, 0.78, 0.74], finB: [0.6, 0.66, 0.62], sheen: [0.85, 0.95, 1], eye: [0.85, 0.3, 0.12] },
  'molly-black': { species: 'molly', a: [0.03, 0.03, 0.04], b: [0.06, 0.06, 0.08], c: [0.2, 0.3, 0.5], finA: [0.035, 0.035, 0.045], finB: [0.08, 0.08, 0.1], sheen: [0.25, 0.4, 0.6], eye: [0.5, 0.5, 0.45] },
  'neon-tetra': { species: 'tetra', a: [0.3, 0.33, 0.2], b: [0.08, 0.78, 1], c: [0.9, 0.93, 0.9], d: [0.93, 0.1, 0.1], finA: [0.8, 0.9, 0.9], finB: [0.85, 0.95, 0.95], sheen: [0.4, 0.9, 1], eye: [0.25, 0.8, 0.9] },
  'gourami-dwarf': { species: 'gourami', a: [0.92, 0.35, 0.1], b: [0.18, 0.72, 0.86], c: [0.2, 0.75, 0.9], finA: [0.88, 0.4, 0.14], finB: [0.22, 0.7, 0.85], sheen: [0.5, 0.9, 1], eye: [0.85, 0.25, 0.1] },
};

/* ------------------------------ Geometry ------------------------------ */

const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function finProfile(shape: FinShape, a: number): number {
  const sin = (x: number) => Math.max(0, Math.sin(Math.PI * x));
  switch (shape) {
    case 'round': return Math.pow(sin(a), 0.6);
    case 'fan': return Math.pow(sin(Math.pow(a, 1.5)), 0.5);
    case 'long': return (0.6 + 0.4 * sin(a)) * sstep(0, 0.1, a) * sstep(1, 0.9, a);
    case 'flag': return Math.pow(sin(Math.pow(a, 0.7)), 0.7);
    case 'sail': return Math.pow(sin(Math.pow(a, 0.6)), 0.8) * (1 - 0.3 * a);
    case 'spike': return Math.pow(sin(Math.pow(a, 0.55)), 1.6);
  }
}

export function buildFishGeometry(d: SpeciesDef): { body: THREE.BufferGeometry; fins: THREE.BufferGeometry } {
  const L = d.len;
  const aH = Math.log(0.5) / Math.log(d.peak);
  const aW = Math.log(0.5) / Math.log(d.peak * 0.85);
  const hN = (s: number) => Math.max(Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(s, aH))), d.blunt), d.ped * sstep(0.5, 0.95, s));
  const wN = (s: number) => Math.max(Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(s, aW))), 0.7), 0.15 * sstep(0.5, 0.95, s));
  const hTop = (s: number) => d.hh * L * hN(s);
  const hBot = (s: number) => hTop(s) * (1 + d.belly * Math.sin(Math.PI * Math.min(1, s)));
  const hw = (s: number) => d.hw * L * wN(s);
  const xOf = (s: number) => L * (0.5 - s);

  /* ---- body: lofted elliptical sections, capped at the tail ---- */
  const NS = 28, NR = 14;
  const pos: number[] = [], uv: number[] = [], kind: number[] = [], flex: number[] = [], idx: number[] = [];
  for (let i = 0; i <= NS + 1; i++) {
    const s = Math.min(1, i / NS);
    const cap = i === NS + 1 ? 0 : 1;
    for (let j = 0; j <= NR; j++) {
      const th = (j / NR) * Math.PI * 2;
      const cy = Math.cos(th), sz = Math.sin(th);
      pos.push(xOf(s), (cy >= 0 ? hTop(s) : hBot(s)) * cy * cap, hw(s) * sz * cap);
      uv.push(s, cy); kind.push(0); flex.push(0);
    }
  }
  for (let i = 0; i <= NS; i++) {
    for (let j = 0; j < NR; j++) {
      const a = i * (NR + 1) + j, b = a + NR + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2));
  body.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
  body.setAttribute('aFlex', new THREE.Float32BufferAttribute(flex, 1));
  body.setIndex(idx);
  body.computeVertexNormals();
  const nrm = body.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i <= NS + 1; i++) {
    const a = i * (NR + 1), b = a + NR;
    const x = nrm.getX(a) + nrm.getX(b), y = nrm.getY(a) + nrm.getY(b), z = nrm.getZ(a) + nrm.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    nrm.setXYZ(a, x / l, y / l, z / l); nrm.setXYZ(b, x / l, y / l, z / l);
  }

  /* ---- fins: thin membranes spanned between a base curve and an outline ---- */
  const fp: number[] = [], fuv: number[] = [], fk: number[] = [], ff: number[] = [], fi: number[] = [];
  const grid = (B: (a: number) => V3, T: (a: number) => V3, na: number, nr: number, k: number, flexPow = 1.4) => {
    const base = fp.length / 3;
    for (let i = 0; i <= na; i++) {
      const a = i / na; const b = B(a), t = T(a);
      for (let j = 0; j <= nr; j++) {
        const r = j / nr;
        fp.push(b[0] + (t[0] - b[0]) * r, b[1] + (t[1] - b[1]) * r, b[2] + (t[2] - b[2]) * r);
        fuv.push(a, r); fk.push(k); ff.push(Math.pow(r, flexPow));
      }
    }
    for (let i = 0; i < na; i++) for (let j = 0; j < nr; j++) {
      const a = base + i * (nr + 1) + j, b = a + nr + 1;
      fi.push(a, b, a + 1, b, b + 1, a + 1);
    }
  };

  // caudal (tail) fin
  const c = d.caudal;
  const hp = hTop(1) * 0.95;
  const xb = -L / 2 + 0.04 * L;
  const Rf = (a: number, phi: number) => {
    const m = Math.abs(a * 2 - 1);
    switch (c.type) {
      case 'veil': return 0.82 + 0.18 * Math.sin(Math.PI * a);
      case 'delta': return Math.min(1.22, 1 / Math.cos(phi * 0.85)) * 0.86;
      case 'fork': return (1 - (c.fork ?? 0.4) * (1 - Math.pow(m, 1.4))) * (0.92 + 0.08 * Math.sin(Math.PI * m));
      default: return 0.8 + 0.2 * Math.sin(Math.PI * a);
    }
  };
  grid(
    (a) => [xb, (a * 2 - 1) * hp, 0],
    (a) => { const phi = (a * 2 - 1) * c.spread; const R = L * c.len * Rf(a, phi); return [xb - R * Math.cos(phi), R * Math.sin(phi), 0]; },
    20, 9, 1,
  );

  // dorsal + anal
  const median = (f: FinDef, sign: number, k: number) => grid(
    (a) => { const s = f.s0 + (f.s1 - f.s0) * a; return [xOf(s), sign * (sign > 0 ? hTop(s) : hBot(s)) * 0.88, 0]; },
    (a) => {
      const s = f.s0 + (f.s1 - f.s0) * a;
      const hf = L * f.h * finProfile(f.shape, a);
      const sweep = f.shape === 'spike' ? (hf * hf / L) * 0.45 : 0;
      return [xOf(s) - f.lean * hf - sweep, sign * ((sign > 0 ? hTop(s) : hBot(s)) * 0.88 + hf), 0];
    },
    22, 7, k,
  );
  median(d.dorsal, 1, 2);
  median(d.anal, -1, 3);

  // paired fins
  for (const sd of [-1, 1]) {
    const v = d.ventral, p = d.pectoral;
    const vy = -hBot(v.s) * 0.82, vz = hw(v.s) * 0.5;
    grid(
      (a) => [xOf(v.s) - (a - 0.5) * v.w * L, vy, sd * vz],
      (a) => [xOf(v.s) - (a - 0.5) * v.w * L * 0.3 - 0.5 * v.len * L, vy - 0.85 * v.len * L, sd * (vz + 0.18 * v.len * L)],
      3, 8, 5, 1.2,
    );
    const py = -0.12 * hTop(p.s), pz = hw(p.s) * 0.92, pl = p.len * L;
    grid(
      (a) => [xOf(p.s), py + (a - 0.5) * 0.1 * L, sd * pz],
      (a) => { const ang = (a - 0.5) * 1.1; return [xOf(p.s) - pl * Math.cos(ang) * 0.85, py + pl * Math.sin(ang) * 0.9 - pl * 0.25, sd * (pz + pl * 0.55)]; },
      5, 4, 4, 1,
    );
  }

  const fins = new THREE.BufferGeometry();
  fins.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
  fins.setAttribute('aUv', new THREE.Float32BufferAttribute(fuv, 2));
  fins.setAttribute('aKind', new THREE.Float32BufferAttribute(fk, 1));
  fins.setAttribute('aFlex', new THREE.Float32BufferAttribute(ff, 1));
  fins.setIndex(fi);
  fins.computeVertexNormals();

  const sphere = new THREE.Sphere(new THREE.Vector3(-L * 0.2, 0, 0), L * (1.1 + c.len));
  body.boundingSphere = sphere.clone();
  fins.boundingSphere = sphere.clone();
  return { body, fins };
}

/* ------------------------------ Shaders ------------------------------ */

const FISH_VS = /* glsl */ `
${UNI}
attribute vec2 aUv;
attribute float aKind;
attribute float aFlex;
uniform float uPhase, uAmp, uTurn, uLen, uFinAmp, uFlow, uSeed;
varying vec2 vUv; varying float vKind; varying vec3 vObj; varying vec3 vW; varying vec3 vN; varying float vDist; varying float vS;
void main(){
  vec3 p = position;
  float s = (0.5*uLen - p.x)/uLen;
  float sc = clamp(s, 0.0, 2.4);
  // travelling wave: almost still at the head, strongest through the tail
  float env = 0.04 + min(sc*sc, 1.0) + max(sc-1.0, 0.0)*0.75;
  float k = 5.4;
  float ph = uPhase - sc*k;
  float wave = sin(ph)*uAmp*env;
  float dwave = -cos(ph)*k*uAmp*env;
  // the spine curls into a turn
  float bend = uTurn*sc*sc*0.3;
  float dbend = uTurn*2.0*sc*0.3;
  // fin membranes lag behind the body and drift in the current
  float fl = aFlex;
  float flut = fl*(sin(ph - fl*2.4 - 0.9)*uFinAmp + sin(uTime*1.6 + sc*4.0 + aUv.x*5.0 + uSeed)*uFlow*fl);
  if(aKind > 3.5){
    float sd = position.z >= 0.0 ? 1.0 : -1.0;
    float rate = aKind < 4.5 ? 8.5 : 1.7;
    flut += sd*fl*sin(uTime*rate + uSeed*3.0)*0.045;
  }
  p.z += (wave + bend + flut)*uLen;
  float dzdx = -(dwave + dbend);
  vec3 n = normalize(vec3(normal.x - dzdx*normal.z, normal.y, normal.z + dzdx*normal.x));
  vec4 wp = modelMatrix*vec4(p, 1.0);
  vec4 mv = viewMatrix*wp;
  vUv = aUv; vKind = aKind; vObj = position; vS = s;
  vW = wp.xyz; vN = normalize(mat3(modelMatrix)*n); vDist = length(mv.xyz);
  gl_Position = projectionMatrix*mv;
}
`;

const FISH_FS = /* glsl */ `
${UNI}
${NOISE}
${FOG}
uniform int uPattern;
uniform vec3 uA, uB, uC, uD, uFinA, uFinB, uSheen, uEye, uEyeCol;
uniform float uSpec, uIrid, uFinAlpha, uHi, uSeed, uPatch, uScaleN, uScaleVis, uRayN;
varying vec2 vUv; varying float vKind; varying vec3 vObj; varying vec3 vW; varying vec3 vN; varying float vDist; varying float vS;

float bar(float s, float c, float w){ return 1.0 - smoothstep(w*0.55, w, abs(s-c)); }
float angelBars(float s, float y){
  float q = s + 0.035*y*y;
  return clamp(bar(q,0.13,0.035) + bar(q,0.46,0.06) + bar(q,0.8,0.055) + 0.35*bar(q,0.3,0.03), 0.0, 1.0);
}

void main(){
  bool isFin = vKind > 0.5;
  vec3 N = normalize(vN);
  if(!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vW);
  float s = vS;
  vec3 alb = uA;
  float alpha = 1.0, spec = uSpec, emis = 0.0, glint = 0.0;

  if(!isFin){
    float y = vUv.y;
    if(uPattern == 0){
      alb = mix(uA, uB, smoothstep(0.1, 0.9, s));
      alb *= mix(0.6, 1.0, smoothstep(0.0, 0.25, s));
    } else if(uPattern == 1){
      alb = mix(uA, uB, smoothstep(0.4, 0.65, s));
      float sp = smoothstep(0.6, 0.68, vnoise(vec2(s*22.0, y*9.0)+uSeed));
      alb = mix(alb, uC, sp*smoothstep(0.5, 0.7, s)*0.7);
    } else if(uPattern == 2){
      alb = mix(uA, uB, smoothstep(0.1, -0.9, y)*0.6);
      float pt = fbm(vec2(s*3.2, y*1.6) + uSeed*7.0);
      alb = mix(alb, uC, smoothstep(uPatch, uPatch+0.07, pt));
    } else if(uPattern == 3){
      alb = mix(uA, uC, smoothstep(0.3, 1.0, y)*smoothstep(0.45, 0.05, s)*0.5);
      alb = mix(alb, uB, angelBars(s, y));
    } else if(uPattern == 4){
      alb = uA + uC*0.05*vnoise(vec2(s*30.0, y*12.0));
    } else if(uPattern == 5){
      alb = uC;
      alb = mix(alb, uD, smoothstep(0.42, 0.52, s)*smoothstep(0.16, 0.02, y));
      float st = smoothstep(0.02, 0.1, y)*smoothstep(0.5, 0.4, y)*smoothstep(0.04, 0.1, s)*smoothstep(0.9, 0.8, s);
      alb = mix(alb, uA, smoothstep(0.38, 0.5, y));
      alb = mix(alb, uB, st);
      emis = st*0.55;
    } else {
      float st = sin((s*13.0 + y*1.5)*3.14159);
      alb = mix(uA, uB, smoothstep(0.15, 0.55, st)*smoothstep(0.12, 0.3, s));
      alb = mix(alb, uB, smoothstep(0.26, 0.06, s)*smoothstep(0.2, -0.5, y));
    }
    // scales: staggered rows that catch the light individually
    vec2 g = vec2(s*uScaleN, acos(clamp(y, -1.0, 1.0))/3.14159*uScaleN*0.55);
    g.x += 0.5*floor(g.y);
    vec2 f = fract(g) - 0.5;
    float edge = smoothstep(0.3, 0.5, length(f*vec2(1.0, 1.15)));
    alb *= 1.0 - 0.17*edge*uScaleVis;
    spec *= 0.5 + 0.9*(1.0-edge);
    // countershading: dark back, pale belly
    alb *= mix(0.76, 1.12, smoothstep(0.95, -0.7, y));
    // eye
    vec2 e = (vObj.xy - uEye.xy)/uEye.z;
    float de = length(e);
    float em = 1.0 - smoothstep(1.0, 1.14, de);
    vec3 ec = mix(vec3(0.015), uEyeCol, smoothstep(0.5, 0.62, de));
    ec = mix(ec, vec3(0.02), smoothstep(0.88, 1.0, de));
    alb = mix(alb, ec, em);
    spec = mix(spec, 0.0, em);
    glint = em*(1.0 - smoothstep(0.0, 0.22, length(e - vec2(0.22, 0.3))));
  } else {
    float a = vUv.x, r = vUv.y;
    float rc = clamp(1.5 - vDist*0.14, 0.15, 1.0);
    float rays = 0.5 + 0.5*cos(a*uRayN*6.2831);
    alb = mix(uFinA, uFinB, smoothstep(0.25, 1.0, r));
    if(uPattern == 1 && vKind < 1.5){
      float m = vnoise(vec2(a*9.0, r*7.0) + uSeed*3.0);
      alb = mix(alb, uC, smoothstep(0.55, 0.62, m)*0.8);
    }
    if(uPattern == 3) alb = mix(alb, uB, angelBars(s, 0.0)*0.85);
    if(uPattern == 6){
      float dt = smoothstep(0.55, 0.65, vnoise(vec2(a*16.0, r*10.0)));
      alb = mix(alb, uFinB, dt*0.7);
    }
    alb *= 1.0 - 0.2*rc*(1.0 - rays);
    float ragged = 1.0 - smoothstep(0.86 + 0.08*sin(a*uRayN*6.2831), 1.0, r);
    alpha = uFinAlpha*(1.0 - 0.2*rc*(1.0 - rays))*mix(1.0, 0.62, r)*ragged;
    if(vKind < 3.5) alpha *= smoothstep(0.0, 0.04, a)*smoothstep(1.0, 0.96, a);
    if(vKind > 3.5 && vKind < 4.5) alpha *= 0.5;
    spec *= 0.3;
  }

  float diff = 0.5 + 0.5*dot(N, uSunDir);
  diff = diff*diff*1.1;
  float cau = caustics(vW.xz*0.7 + vW.y*0.2, uTime)*smoothstep(-0.1, 0.7, N.y);
  vec3 lit = isFin
    ? alb*(uAmbCol*0.72 + uSunCol*0.5 + uSunCol*cau*0.15)
    : alb*(uAmbCol*0.62 + uSunCol*diff*0.8 + uSunCol*cau*0.45);
  vec3 H = normalize(uSunDir + V);
  lit += uSunCol*pow(max(dot(N, H), 0.0), 36.0)*spec;
  float fr = pow(1.0 - abs(dot(N, V)), 3.0);
  lit += uSheen*fr*uIrid*(isFin ? 0.3 : 1.0);
  lit += alb*emis + vec3(glint)*0.9;
  lit += (vec3(0.55, 1.0, 0.92)*(fr*0.9 + 0.08) + lit*0.35)*uHi;
  gl_FragColor = vec4(applyFog(lit, vDist), alpha);
}
`;

export type Shared = Record<string, { value: unknown }>;
const vec = (v: V3) => new THREE.Vector3(v[0], v[1], v[2]);

export function makeFishMaterials(d: SpeciesDef, v: Variant, shared: Shared, seed: number) {
  const u: Record<string, { value: unknown }> = {
    ...shared,
    uPhase: { value: seed * 6 }, uAmp: { value: d.amp }, uTurn: { value: 0 }, uLen: { value: d.len },
    uFinAmp: { value: d.finAmp }, uFlow: { value: d.flow }, uSeed: { value: seed * 10 },
    uPattern: { value: d.pattern },
    uA: { value: vec(v.a) }, uB: { value: vec(v.b) }, uC: { value: vec(v.c) }, uD: { value: vec(v.d ?? v.c) },
    uFinA: { value: vec(v.finA) }, uFinB: { value: vec(v.finB) }, uSheen: { value: vec(v.sheen) },
    uEye: { value: new THREE.Vector3(d.len * (0.5 - d.eye.s), d.eye.y * d.hh * d.len, d.eye.r * d.len) },
    uEyeCol: { value: vec(v.eye) },
    uSpec: { value: d.spec }, uIrid: { value: d.irid }, uFinAlpha: { value: d.finAlpha }, uHi: { value: 0 },
    uPatch: { value: v.patch ?? 2 }, uScaleN: { value: d.scaleN }, uScaleVis: { value: d.scaleVis }, uRayN: { value: d.rayN },
  };
  const body = new THREE.ShaderMaterial({ uniforms: u as never, vertexShader: FISH_VS, fragmentShader: FISH_FS });
  const fins = new THREE.ShaderMaterial({
    uniforms: u as never, vertexShader: FISH_VS, fragmentShader: FISH_FS,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  return { body, fins, u };
}

const geoCache = new Map<SpeciesId, { body: THREE.BufferGeometry; fins: THREE.BufferGeometry }>();
export function fishGeometry(id: SpeciesId) {
  let g = geoCache.get(id);
  if (!g) { g = buildFishGeometry(SPECIES[id]); geoCache.set(id, g); }
  return g;
}
export function disposeFishGeometry() {
  geoCache.forEach((g) => { g.body.dispose(); g.fins.dispose(); });
  geoCache.clear();
}
