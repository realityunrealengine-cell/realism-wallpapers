// Shared GLSL helpers (hashes, value/gradient noise, fbm, SDFs, colour utilities).
// All procedural content of Realism Wallpapers is written from scratch on top of these.
export const COMMON_GLSL = /* glsl */ `
#define PI 3.14159265359
#define TAU 6.28318530718
#define S(a,b,x) smoothstep(a,b,x)

float hash11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2  hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
vec3  hash32(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
float hash13(vec3 p3){ p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }

float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i), b = hash12(i + vec2(1, 0)), c = hash12(i + vec2(0, 1)), d = hash12(i + vec2(1, 1));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float vnoise3(vec3 p){
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float n000 = hash13(i), n100 = hash13(i + vec3(1,0,0)), n010 = hash13(i + vec3(0,1,0)), n110 = hash13(i + vec3(1,1,0));
  float n001 = hash13(i + vec3(0,0,1)), n101 = hash13(i + vec3(1,0,1)), n011 = hash13(i + vec3(0,1,1)), n111 = hash13(i + vec3(1,1,1));
  return mix(mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y), mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y), u.z);
}
// Gradient noise in [-1,1]
float gnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 ga = hash22(i) * 2.0 - 1.0, gb = hash22(i + vec2(1,0)) * 2.0 - 1.0;
  vec2 gc = hash22(i + vec2(0,1)) * 2.0 - 1.0, gd = hash22(i + vec2(1,1)) * 2.0 - 1.0;
  float va = dot(ga, f), vb = dot(gb, f - vec2(1,0)), vc = dot(gc, f - vec2(0,1)), vd = dot(gd, f - vec2(1,1));
  return 1.4 * mix(mix(va, vb, u.x), mix(vc, vd, u.x), u.y);
}
const mat2 FBM_R = mat2(0.8, 0.6, -0.6, 0.8);
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++){ s += a * vnoise(p); p = FBM_R * p * 2.03 + 17.1; a *= 0.5; } return s; }
float fbm4(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = FBM_R * p * 2.03 + 17.1; a *= 0.5; } return s; }
float fbm8(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 8; i++){ s += a * vnoise(p); p = FBM_R * p * 2.01 + 11.3; a *= 0.5; } return s; }
float gfbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++){ s += a * gnoise(p); p = FBM_R * p * 2.02 + 5.7; a *= 0.5; } return s; }
float fbm3(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * vnoise3(p); p = p * 2.02 + vec3(13.1, 7.7, 3.3); a *= 0.5; } return s; }
float ridged(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 7; i++){ float n = 1.0 - abs(gnoise(p)); s += a * n * n; p = FBM_R * p * 2.05 + 3.1; a *= 0.5; } return s; }

mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float sat(float x){ return clamp(x, 0.0, 1.0); }
vec3 sat3(vec3 x){ return clamp(x, 0.0, 1.0); }
float remap(float x, float a, float b){ return clamp((x - a) / (b - a), 0.0, 1.0); }

float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float sdCircle(vec2 p, float r){ return length(p) - r; }
float sdSegment(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
float sdTri(vec2 p, vec2 a, vec2 b, vec2 c){
  vec2 e0 = b - a, e1 = c - b, e2 = a - c, v0 = p - a, v1 = p - b, v2 = p - c;
  vec2 pq0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0);
  vec2 pq1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0);
  vec2 pq2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(pq0, pq0), s * (v0.x * e0.y - v0.y * e0.x)), vec2(dot(pq1, pq1), s * (v1.x * e1.y - v1.y * e1.x))), vec2(dot(pq2, pq2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}
float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }

// Smooth cosine palette (Inigo Quilez's well-known formula).
vec3 pal(float t, vec3 a, vec3 b, vec3 c, vec3 d){ return a + b * cos(TAU * (c * t + d)); }
// Filmic tone mapping (ACES approximation by K. Narkowicz)
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 gammaOut(vec3 c){ return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float vignette(vec2 uv, float k){ uv = uv * (1.0 - uv.yx); return pow(uv.x * uv.y * 16.0, k); }

// Star field: one star per cell, with size/brightness variation and optional twinkle.
float starLayer(vec2 p, float density, float t){
  vec2 id = floor(p), f = fract(p) - 0.5;
  vec3 h = hash32(id);
  if (h.z > density) return 0.0;
  vec2 o = (h.xy - 0.5) * 0.7;
  float d = length(f - o);
  float size = mix(0.015, 0.06, pow(hash12(id + 3.1), 6.0));
  float tw = 0.75 + 0.25 * sin(t * (1.0 + h.x * 3.0) + h.y * 40.0);
  return S(size, 0.0, d) * tw * (0.35 + 0.65 * hash12(id + 9.7));
}
vec3 starColor(vec2 id){ float h = hash12(id + 5.3); return mix(vec3(0.75, 0.82, 1.0), mix(vec3(1.0), vec3(1.0, 0.85, 0.65), S(0.6, 1.0, h)), S(0.2, 0.6, h)); }
`;
