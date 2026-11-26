// Shared GLSL chunks for every material in the tank.
// Colours are authored and written in display (sRGB) space on purpose:
// every material here is a raw ShaderMaterial, so nothing is converted twice.

export const UNI = /* glsl */ `
uniform float uTime;
uniform vec2 uRes;
uniform vec3 uWaterTop;
uniform vec3 uWaterDeep;
uniform float uFog;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uAmbCol;
`;

export const NOISE = /* glsl */ `
float hash11(float p){ p = fract(p*0.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)); p3 += dot(p3, p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(hash21(i), hash21(i+vec2(1.0,0.0)), f.x),
             mix(hash21(i+vec2(0.0,1.0)), hash21(i+vec2(1.0,1.0)), f.x), f.y);
}
float fbm(vec2 p){
  float a = 0.5, s = 0.0;
  for(int i=0;i<4;i++){ s += a*vnoise(p); p = p*2.03+17.1; a *= 0.5; }
  return s;
}
// Animated cellular field: returns (nearest, second nearest) distances.
vec2 cells(vec2 p, float t){
  vec2 ip = floor(p), fp = fract(p);
  float d1 = 8.0, d2 = 8.0;
  for(int j=-1;j<=1;j++){
    for(int i=-1;i<=1;i++){
      vec2 g = vec2(float(i), float(j));
      vec2 o = 0.5 + 0.42*sin(t + 6.2831*hash22(ip+g));
      vec2 r = g + o - fp;
      float d = dot(r,r);
      if(d < d1){ d2 = d1; d1 = d; } else if(d < d2){ d2 = d; }
    }
  }
  return sqrt(vec2(d1,d2));
}
// Light network that sunlit water throws on everything below it.
float caustics(vec2 p, float t){
  p += 0.22*vec2(sin(p.y*1.3+t*0.6), cos(p.x*1.1-t*0.5));
  vec2 a = cells(p, t*0.7);
  vec2 b = cells(p*1.83+7.3, t*0.9+3.0);
  float e1 = 1.0 - smoothstep(0.0, 0.22, a.y-a.x);
  float e2 = 1.0 - smoothstep(0.0, 0.26, b.y-b.x);
  return e1*e1*0.85 + e2*e2*0.35 + a.x*a.x*0.35;
}
`;

export const FOG = /* glsl */ `
vec3 waterColor(float sy){
  float k = clamp(sy, 0.0, 1.0);
  k = k*k*(3.0-2.0*k);
  return mix(uWaterDeep, uWaterTop, k*(0.55+0.45*k));
}
vec3 applyFog(vec3 col, float dist){
  float f = 1.0 - exp(-uFog*dist);
  col *= mix(vec3(1.0), vec3(0.6,0.9,1.0), f);
  return mix(col, waterColor(gl_FragCoord.y/uRes.y), f);
}
`;

export const RAYS = /* glsl */ `
uniform float uRay;
uniform float uAspect;
float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(hash11(i), hash11(i+1.0), f); }
float godRays(vec2 uv){
  vec2 o = vec2(0.5 + 0.06*sin(uTime*0.05), 1.5);
  vec2 d = uv - o; d.x *= uAspect;
  float a = atan(d.x, -d.y);
  float r = n1(a*8.0 + uTime*0.06)*0.55 + n1(a*21.0 - uTime*0.1 + 4.0)*0.3 + n1(a*47.0 + uTime*0.17)*0.15;
  r = smoothstep(0.4, 0.85, r);
  float cone = exp(-a*a*1.5);
  float fall = smoothstep(-0.3, 1.0, uv.y);
  return r*cone*fall*fall;
}
`;
