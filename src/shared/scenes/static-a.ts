// Static wallpapers, part A: nature, space, anime-style, games.
// Each is an original procedural scene rendered offline at 3840×2160 with 2×2 supersampling.

// ------------------------------------------------------------------ nature
const alpineLake = /* glsl */ `
float range(float x, float seed, float amp, float base){ return base + amp * ridged(vec2(x * 1.3 + seed, seed * 1.7)); }
float ridged3(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 3; i++){ float n = 1.0 - abs(gnoise(p)); s += a * n * n; p = FBM_R * p * 2.05 + 3.1; a *= 0.5; } return s; }
float rangeLow(float x, float seed, float amp, float base){ return base + amp * ridged3(vec2(x * 1.3 + seed, seed * 1.7)); }
vec3 skyAt(vec2 uv, vec2 sun){
  vec3 c = mix(vec3(1.0, 0.72, 0.55), vec3(0.42, 0.55, 0.82), S(0.36, 0.75, uv.y));
  c = mix(c, vec3(0.2, 0.3, 0.6), S(0.7, 1.1, uv.y));
  float sd = length(uv - sun);
  c += vec3(1.0, 0.75, 0.5) * (0.35 * exp(-sd * 6.0) + 0.6 * exp(-sd * 30.0));
  float cl = fbm(vec2(uv.x * 2.0, uv.y * 7.0) + 4.0);
  c = mix(c, vec3(1.0, 0.82, 0.78), S(0.55, 0.85, cl) * S(0.5, 0.75, uv.y) * 0.7);
  return c;
}
vec3 scene(vec2 uv, float ar){
  vec2 sun = vec2(ar * 0.62, 0.47);
  vec3 col = skyAt(uv, sun);
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    float base = 0.36 + 0.13 - fi * 0.045, amp = 0.36 - fi * 0.08;
    float h = range(uv.x * (1.0 + fi * 0.5), fi * 13.0 + 2.0, amp, base - 0.06);
    if (uv.y < h){
      float e = 0.012;
      float slope = (rangeLow((uv.x + e) * (1.0 + fi * 0.5), fi * 13.0 + 2.0, amp, base - 0.06) - rangeLow((uv.x - e) * (1.0 + fi * 0.5), fi * 13.0 + 2.0, amp, base - 0.06)) / (2.0 * e);
      slope = clamp(slope, -1.5, 1.5);
      vec2 rp = rot(0.5) * uv * vec2(10.0, 18.0) + fi * 5.0;
      float rk = gfbm(rp);
      float lit = sat(0.5 - slope * 0.35 + 0.3 * rk);
      vec3 rock = mix(vec3(0.3, 0.26, 0.36), vec3(0.72, 0.56, 0.5), lit);
      float snowLine = 0.53 - fi * 0.04 + 0.04 * fbm(uv * 12.0);
      float snow = S(snowLine, snowLine + 0.02, uv.y) * S(0.0, 0.05, h - uv.y + 0.05);
      vec3 snowC = mix(vec3(0.55, 0.6, 0.8), vec3(1.0, 0.9, 0.85), lit);
      vec3 m = mix(rock, snowC, snow);
      m *= 0.9 + 0.15 * fbm(uv * vec2(50.0, 70.0));
      float haze = 0.5 - fi * 0.18 + 0.35 * S(0.1, 0.0, uv.y - 0.36);
      col = mix(m, skyAt(vec2(uv.x, 0.4), sun) * 0.95, haze);
    }
  }
  // shoreline pines
  float tree = 0.0;
  for (int k = 0; k < 2; k++){
    float fk = float(k);
    float x = uv.x * (55.0 + fk * 40.0) + fk * 3.3;
    float id = floor(x), fx = fract(x) - 0.5 - (hash11(id * 9.1 + fk) - 0.5) * 0.5;
    float clump = S(0.35, 0.65, fbm(vec2(uv.x * 4.0, fk * 5.0)));
    float th = 0.366 + (0.008 + 0.03 * hash11(id + fk * 17.0)) * clump * (1.0 - fk * 0.4);
    float w = (th - uv.y) / max(th - 0.36, 1e-3) * 0.32;
    tree = max(tree, step(abs(fx), w) * step(uv.y, th) * step(0.2, clump));
  }
  float shore = step(uv.y, 0.366 + 0.006 * fbm(vec2(uv.x * 9.0, 0.0)));
  col = mix(col, vec3(0.05, 0.07, 0.1), max(tree, shore));
  return col;
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = p / iResolution.y; float ar = iResolution.x / iResolution.y;
  float hz = 0.36;
  vec3 col;
  if (uv.y >= hz) col = scene(uv, ar);
  else {
    float d = hz - uv.y;
    vec2 r = vec2(uv.x + gnoise(vec2(uv.x * 6.0, d * 220.0)) * 0.002 * S(0.0, 0.1, d), hz + d * 1.02);
    col = scene(r, ar) * vec3(0.78, 0.84, 0.9);
    col = mix(col, vec3(0.1, 0.16, 0.25), S(0.0, 0.36, d) * 0.6);
    col += vec3(1.0, 0.8, 0.6) * 0.12 * exp(-abs(uv.x - ar * 0.62) * 8.0) * S(0.36, 0.0, d) * (0.6 + 0.4 * gnoise(vec2(uv.x * 30.0, d * 300.0)));
  }
  float mist = fbm(vec2(uv.x * 3.0, uv.y * 20.0));
  col = mix(col, vec3(0.95, 0.85, 0.85), exp(-abs(uv.y - hz) * 40.0) * mist * 0.45);
  col *= 0.85 + 0.15 * vignette(p / iResolution.xy, 0.3);
  o = vec4(col, 1.0);
}`;

const aurora = /* glsl */ `
vec3 aur(vec2 uv){
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 4; i++){
    float fi = float(i);
    float yc = 0.42 + fi * 0.07 + 0.2 * gfbm(vec2(uv.x * 0.45 + fi * 3.1, fi)) + 0.08 * sin(uv.x * 1.3 + fi * 2.0);
    float d = uv.y - yc;
    float rays = 0.45 + 0.55 * fbm(vec2(uv.x * 45.0 + gfbm(vec2(uv.x * 2.0, fi)) * 8.0, fi * 2.0));
    float above = exp(-max(d, 0.0) * (3.2 + fi * 0.8)) * S(-0.005, 0.012, d);
    float below = exp(min(d, 0.0) * 90.0);
    float inten = (above * rays + below * 0.6) * (0.7 - fi * 0.12);
    vec3 c = mix(vec3(0.15, 1.0, 0.55), vec3(0.6, 0.25, 1.0), S(0.0, 0.25, d));
    c = mix(c, vec3(1.0, 0.2, 0.5), S(0.2, 0.4, d) * 0.6);
    acc += c * inten;
  }
  return acc;
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = p / iResolution.y;
  vec2 q = p / iResolution.xy;
  vec3 col = mix(vec3(0.02, 0.08, 0.12), vec3(0.005, 0.01, 0.03), S(0.2, 1.0, uv.y));
  vec2 sg = uv * 160.0; col += starLayer(sg, 0.3, 0.0) * starColor(floor(sg)) * 0.9;
  sg = uv * 400.0; col += starLayer(sg, 0.35, 1.0) * 0.4;
  col += aur(uv) * 0.85;
  // snowy mountains
  float m1 = 0.26 + 0.14 * fbm4(vec2(uv.x * 1.6, 3.0)) + 0.06 * abs(gnoise(vec2(uv.x * 4.0, 1.0)));
  float m2 = 0.2 + 0.08 * fbm(vec2(uv.x * 3.0, 7.0));
  if (uv.y < m1){
    float sl = (0.26 + 0.14 * fbm4(vec2((uv.x + 0.004) * 1.6, 3.0)) + 0.06 * abs(gnoise(vec2((uv.x + 0.004) * 4.0, 1.0))) - m1) / 0.004;
    vec3 sn = mix(vec3(0.05, 0.08, 0.14), vec3(0.25, 0.42, 0.5), sat(0.5 + sl * 0.4));
    sn += vec3(0.05, 0.3, 0.2) * 0.25 * S(0.0, 0.1, uv.y - m1 + 0.1);
    col = sn * (0.9 + 0.1 * fbm(uv * 40.0));
  }
  if (uv.y < m2){
    col = vec3(0.02, 0.035, 0.06);
    float tx = uv.x * 55.0; float id = floor(tx); float fx = fract(tx) - 0.5;
  }
  // frozen lake reflection
  if (uv.y < 0.12){
    float d = 0.12 - uv.y;
    vec3 r = aur(vec2(uv.x, 0.12 + d * 3.2)) * 0.35;
    col = vec3(0.02, 0.05, 0.08) + r + vec3(0.1, 0.2, 0.25) * 0.15 * gnoise(vec2(uv.x * 4.0, d * 60.0));
  }
  col *= 0.8 + 0.2 * vignette(q, 0.3);
  col = aces(col * 1.2);
  o = vec4(col, 1.0);
}`;

const oceanSunset = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = p / iResolution.y; float ar = iResolution.x / iResolution.y;
  float hz = 0.38;
  vec2 sun = vec2(ar * 0.5, hz + 0.06);
  vec3 col;
  if (uv.y > hz){
    float y = uv.y - hz;
    col = mix(vec3(1.0, 0.45, 0.15), vec3(0.85, 0.3, 0.35), S(0.0, 0.25, y));
    col = mix(col, vec3(0.2, 0.12, 0.35), S(0.2, 0.62, y));
    float sd = length(uv - sun);
    col += vec3(1.0, 0.6, 0.25) * (0.5 * exp(-sd * 5.0) + 0.3 * exp(-sd * 1.5));
    col = mix(col, vec3(1.0, 0.95, 0.75), S(0.075, 0.07, sd));
    // stratus clouds lit from below
    for (int i = 0; i < 3; i++){
      float fi = float(i);
      vec2 cp = vec2(uv.x * (1.5 + fi), y * (14.0 - fi * 3.0) + fi * 5.0);
      float c = fbm(cp + vec2(fi * 7.0, 0.0));
      float m = S(0.52, 0.75, c) * S(0.04, 0.12 + fi * 0.1, y) * S(0.65, 0.3, y);
      vec3 cc = mix(vec3(0.45, 0.15, 0.3), vec3(1.0, 0.55, 0.3), exp(-length(uv - sun) * 2.2));
      cc *= 0.7 + 0.5 * S(0.5, 0.8, fbm(cp * 1.7 - vec2(0.0, 0.3)));
      col = mix(col, cc, m * 0.9);
    }
  } else {
    float d = hz - uv.y;
    float z = 0.02 / (d + 0.002);
    vec2 wp = vec2((uv.x - ar * 0.5) * z * 8.0, z * 3.0);
    float w = gfbm(wp * vec2(1.0, 3.0));
    col = mix(vec3(0.35, 0.14, 0.2), vec3(0.05, 0.04, 0.1), S(0.0, 0.3, d));
    col += vec3(1.0, 0.45, 0.2) * 0.25 * exp(-d * 6.0);
    // sun glitter path
    float path = exp(-abs(uv.x - sun.x) / (0.05 + d * 0.7) * 1.4);
    float glint = S(0.25, 0.7, w + 0.3 * gnoise(wp * 6.0));
    col += vec3(1.0, 0.7, 0.35) * path * glint * 1.3;
    col += vec3(0.4, 0.2, 0.3) * w * 0.12;
  }
  col *= 0.85 + 0.15 * vignette(p / iResolution.xy, 0.25);
  col = aces(col * 1.1);
  o = vec4(col, 1.0);
}`;

const mistyPines = /* glsl */ `
float pines(vec2 uv, float density, float hmin, float hmax, float seed){
  float x = uv.x * density;
  float id0 = floor(x), m = 0.0;
  for (int k = -1; k <= 1; k++){
    float id = id0 + float(k);
    float h = hash11(id * 1.31 + seed);
    float cx = (id + 0.5 + (hash11(id * 4.7 + seed) - 0.5) * 0.7) / density;
    float H = mix(hmin, hmax, h);
    float y = uv.y;
    if (y < 0.0) { m = 1.0; continue; }
    if (y > H) continue;
    float rel = y / H;
    float w = (1.0 - rel) * H * 0.2 * (0.7 + 0.3 * abs(fract(rel * mix(8.0, 13.0, h)) * 2.0 - 1.0));
    w += H * 0.06 * (gnoise(vec2(y * 160.0, id)) * 0.15);
    m = max(m, S(w + 0.0008, w - 0.0008, abs(uv.x - cx)));
  }
  return m;
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = p / iResolution.y; float ar = iResolution.x / iResolution.y;
  vec2 q = p / iResolution.xy;
  vec3 fogC = vec3(0.78, 0.84, 0.86);
  vec3 col = mix(vec3(0.92, 0.93, 0.9), vec3(0.62, 0.72, 0.8), q.y);
  vec2 sun = vec2(ar * 0.78, 0.86);
  col += vec3(1.0, 0.95, 0.8) * 0.4 * exp(-length(uv - sun) * 3.0);
  for (int i = 0; i < 6; i++){
    float fi = float(i);
    float depth = 1.0 - fi / 5.0;
    float g = mix(0.46, 0.0, 1.0 - depth) + 0.03 * fbm4(vec2(uv.x * 1.5 + fi * 3.0, fi));
    float m = pines(vec2(uv.x + fi * 2.3, uv.y - g), mix(14.0, 3.5, 1.0 - depth), mix(0.12, 0.45, 1.0 - depth), mix(0.22, 0.95, 1.0 - depth), fi * 7.0);
    vec3 lc = mix(vec3(0.04, 0.08, 0.07), fogC * 0.92, pow(max(depth, 0.0), 0.8) * 0.92);
    col = mix(col, lc, m);
    float fog = fbm(vec2(uv.x * 2.0 + fi * 4.0, (uv.y - g) * 5.0)) * exp(-max(uv.y - g, 0.0) * 4.0);
    col = mix(col, fogC, S(0.25, 0.8, fog) * 0.35 * depth);
  }
  // god rays
  vec2 d = uv - sun;
  float ang = atan(d.y, d.x);
  float rays = fbm(vec2(ang * 10.0, 0.0)) * S(1.6, 0.0, length(d));
  col += vec3(1.0, 0.95, 0.8) * S(0.45, 0.8, rays) * 0.18;
  col *= 0.9 + 0.1 * vignette(q, 0.3);
  o = vec4(col, 1.0);
}`;

const dunes = /* glsl */ `
float duneH(float x, float seed){
  float t = x * 1.1 + seed + 0.7 * fbm4(vec2(x * 0.6, seed));
  float tri = abs(fract(t) - 0.5) * 2.0;
  float crest = 1.0 - pow(tri, 1.6);
  return crest * (0.05 + 0.05 * fbm4(vec2(x * 0.8, seed + 4.0))) + 0.03 * fbm4(vec2(x * 2.0, seed));
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = p / iResolution.y; float ar = iResolution.x / iResolution.y;
  vec3 col = mix(vec3(0.98, 0.78, 0.55), vec3(0.35, 0.55, 0.85), S(0.3, 0.95, uv.y));
  col += vec3(1.0, 0.8, 0.6) * 0.3 * exp(-length(uv - vec2(ar * 0.2, 0.42)) * 3.0);
  // moon
  col = mix(col, vec3(1.0, 0.98, 0.95), S(0.033, 0.03, length(uv - vec2(ar * 0.8, 0.78))) * 0.8);
  for (int i = 0; i < 6; i++){
    float fi = float(i);
    float base = 0.5 - fi * 0.085;
    float sc = 1.0 + fi * 0.35;
    float h = base + duneH(uv.x * sc, fi * 3.7) * (1.0 + fi * 0.6);
    if (uv.y < h){
      float e = 0.001;
      float s = (duneH((uv.x + e) * sc, fi * 3.7) - duneH((uv.x - e) * sc, fi * 3.7)) / (2.0 * e);
      float lit = S(-0.05, 0.08, -s);
      float depthIn = h - uv.y;
      vec3 light = mix(vec3(0.95, 0.55, 0.3), vec3(1.0, 0.75, 0.5), S(0.0, 0.1, depthIn));
      vec3 shade = vec3(0.45, 0.22, 0.25);
      vec3 c = mix(shade, light, lit);
      // wind ripples
      c *= 0.92 + 0.08 * sin(uv.x * 900.0 + uv.y * 300.0 + gnoise(uv * 40.0) * 6.0);
      float haze = (5.0 - fi) / 5.0 * 0.5;
      col = mix(c, vec3(0.98, 0.8, 0.62), haze);
    }
  }
  o = vec4(col, 1.0);
}`;

// ------------------------------------------------------------------ space
const nebula = /* glsl */ `
float warp(vec2 p){ vec2 q = vec2(fbm(p), fbm(p + vec2(5.2, 1.3))); vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2)), fbm(p + 3.0 * q + vec2(8.3, 2.8))); return fbm(p + 3.0 * r); }
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y;
  vec2 w = uv * 1.6 + vec2(2.0, 1.0);
  float n = warp(w);
  float n2 = fbm8(uv * 4.0 + n * 2.0);
  vec3 col = vec3(0.0);
  col += vec3(0.1, 0.55, 0.65) * pow(n, 3.0) * 2.2;
  col += vec3(0.85, 0.2, 0.55) * pow(n2, 3.2) * 2.4;
  col += vec3(1.0, 0.55, 0.2) * pow(max(n * n2 - 0.25, 0.0), 1.5) * 4.0;
  float dust = S(0.45, 0.75, fbm8(uv * 5.0 + 7.0 + n));
  col *= 1.0 - dust * 0.75;
  vec2 sg = uv * 250.0; col += starLayer(sg, 0.4, 0.0) * starColor(floor(sg)) * 0.8;
  sg = uv * 90.0; col += starLayer(sg, 0.15, 0.0) * starColor(floor(sg));
  // bright stars with diffraction spikes
  for (int i = 0; i < 7; i++){
    float fi = float(i);
    vec2 c = (hash22(vec2(fi, 3.0)) - 0.5) * vec2(1.7, 0.95);
    vec2 d = uv - c;
    float b = 0.6 + hash11(fi * 3.3);
    float spikes = (exp(-abs(d.x) * 900.0) * exp(-abs(d.y) * 25.0) + exp(-abs(d.y) * 900.0) * exp(-abs(d.x) * 25.0));
    col += starColor(vec2(fi)) * (0.00002 / (dot(d, d) + 0.000004) * 0.05 + spikes * 0.6) * b;
  }
  col = aces(col * 1.1);
  o = vec4(col, 1.0);
}`;

const ringedPlanet = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y;
  vec3 col = vec3(0.0);
  vec2 sg = uv * 200.0; col += starLayer(sg, 0.35, 0.0) * starColor(floor(sg)) * 0.7;
  col += vec3(0.15, 0.08, 0.25) * pow(fbm(uv * 2.0 + 4.0), 3.0) * 0.6;
  // orthographic camera looking at the planet, scene tilted
  vec2 sp = rot(0.32) * (uv - vec2(0.12, -0.02)) / 0.3;
  float incl = 0.32;
  vec3 V = normalize(vec3(0.0, -sin(incl), cos(incl)));
  vec3 R = vec3(1.0, 0.0, 0.0), U = normalize(cross(V, R));
  vec3 ro = R * sp.x + U * sp.y - V * 10.0;
  vec3 L = normalize(vec3(-0.85, 0.25, -0.45));
  // sphere hit
  float b = dot(ro, V), c = dot(ro, ro) - 1.0, disc = b * b - c;
  float tS = disc > 0.0 ? -b - sqrt(disc) : 1e9;
  // ring plane (y = 0)
  float tR = -ro.y / V.y;
  vec3 rp = ro + V * tR;
  float rr = length(rp.xz);
  float ringDen = 0.0;
  if (rr > 1.35 && rr < 2.4){
    float bands = 0.55 + 0.45 * sin(rr * 60.0) * 0.3 + 0.35 * fbm(vec2(rr * 40.0, 0.0));
    ringDen = bands * S(1.35, 1.4, rr) * S(2.4, 2.3, rr) * (1.0 - 0.85 * S(1.88, 1.9, rr) * S(1.96, 1.94, rr));
    // planet shadow on the ring
    float b2 = dot(rp, L), c2 = dot(rp, rp) - 1.0;
    if (b2 * b2 - c2 > 0.0 && b2 < 0.0) ringDen *= 0.08;
  }
  vec3 ringC = mix(vec3(0.75, 0.65, 0.55), vec3(0.95, 0.88, 0.75), fbm(vec2(rr * 25.0, 1.0))) * 0.9;
  vec3 planet = vec3(0.0);
  if (tS < 1e8){
    vec3 n = normalize(ro + V * tS);
    float lat = n.y;
    float bandsN = fbm(vec2(lat * 9.0 + gnoise(vec2(n.x * 3.0, lat * 20.0)) * 0.35, 0.5));
    vec3 pc = mix(vec3(0.75, 0.55, 0.38), vec3(0.95, 0.85, 0.7), bandsN);
    pc = mix(pc, vec3(0.6, 0.35, 0.25), S(0.6, 0.8, fbm(vec2(lat * 30.0, n.x * 2.0))) * 0.5);
    float dif = max(dot(n, L), 0.0);
    // ring shadow on the planet
    float tr = -n.y / L.y;
    vec3 sh = n + L * tr;
    float srr = length(sh.xz);
    float rshadow = (tr > 0.0 && srr > 1.35 && srr < 2.4) ? 0.35 : 1.0;
    planet = pc * (dif * rshadow + 0.02) ;
    planet += vec3(0.3, 0.5, 0.9) * pow(1.0 - max(dot(n, -V), 0.0), 3.0) * 0.25 * S(-0.2, 0.4, dot(n, L));
  }
  float ringLit = 0.25 + 0.75 * max(L.y, 0.0) + 0.6;
  if (tS < 1e8){
    col = planet;
    if (ringDen > 0.0 && tR < tS) col = mix(col, ringC * ringLit * 0.7, sat(ringDen));
  } else if (ringDen > 0.0) {
    col = mix(col, ringC * ringLit * 0.7, sat(ringDen));
  }
  col = aces(col * 1.3);
  o = vec4(col, 1.0);
}`;

const planetRise = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y;
  vec3 col = vec3(0.0);
  vec2 sg = uv * 220.0; col += starLayer(sg, 0.3, 0.0) * starColor(floor(sg)) * 0.6;
  vec2 c = vec2(-0.15, -1.75);
  float R = 1.55;
  vec2 d = uv - c;
  float r = length(d);
  vec3 L = normalize(vec3(0.9, 0.35, -0.25));
  if (r < R){
    vec3 n = normalize(vec3(d / R, sqrt(max(1.0 - dot(d / R, d / R), 0.0))));
    vec3 sn = n * 3.0;
    float land = fbm3(sn * 1.3 + 2.0);
    float clouds = fbm3(sn * 2.5 + vec3(5.0, 1.0, 2.0));
    vec3 surf = land > 0.52 ? mix(vec3(0.15, 0.3, 0.12), vec3(0.45, 0.38, 0.25), S(0.55, 0.7, land)) : mix(vec3(0.01, 0.05, 0.18), vec3(0.02, 0.12, 0.3), land * 2.0);
    float dif = dot(n, L);
    vec3 day = mix(surf, vec3(1.0), S(0.5, 0.75, clouds) * 0.9) * max(dif, 0.0);
    float night = S(0.05, -0.15, dif);
    float cities = S(0.82, 0.95, fbm3(sn * 14.0)) * step(0.52, land) * (1.0 - S(0.5, 0.7, clouds));
    vec3 nightC = vec3(1.0, 0.65, 0.3) * cities * night * 1.5;
    col = day * 1.2 + nightC;
    col += vec3(0.3, 0.55, 1.0) * pow(1.0 - n.z, 4.0) * S(-0.3, 0.3, dif) * 0.8;
  }
  // atmosphere rim
  float atm = exp(-abs(r - R) * 70.0) * 0.8 + exp(-max(r - R, 0.0) * 18.0) * 0.25 * step(R, r);
  float sideLit = S(-0.4, 0.6, dot(normalize(d), L.xy));
  col += vec3(0.35, 0.6, 1.0) * atm * sideLit;
  // sun peeking over the limb
  vec2 sunP = c + normalize(vec2(0.62, 1.0)) * (R + 0.004);
  float sd = length(uv - sunP);
  col += vec3(1.0, 0.9, 0.75) * (0.0015 / (sd * sd + 0.0004) * 0.25 + exp(-sd * 9.0) * 0.4);
  col += vec3(1.0, 0.8, 0.6) * exp(-abs((uv - sunP).y) * 300.0) * exp(-abs((uv - sunP).x) * 3.0) * 0.6;
  col = aces(col * 1.2);
  o = vec4(col, 1.0);
}`;

const milkyWay = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y;
  vec2 q = p / iResolution.xy;
  vec3 col = mix(vec3(0.05, 0.08, 0.16), vec3(0.01, 0.015, 0.04), q.y);
  col += vec3(0.25, 0.15, 0.1) * exp(-q.y * 6.0) * 0.6;
  vec2 b = rot(-0.55) * (uv - vec2(0.1, 0.05));
  float band = exp(-b.y * b.y * 18.0);
  float core = exp(-dot(b - vec2(-0.25, 0.0), (b - vec2(-0.25, 0.0)) * vec2(2.0, 30.0)));
  float glow = fbm8(b * vec2(3.0, 8.0) + 3.0);
  float dust = S(0.45, 0.7, fbm8(b * vec2(4.0, 14.0) + 9.0)) * exp(-b.y * b.y * 40.0);
  vec3 mw = mix(vec3(0.5, 0.55, 0.8), vec3(1.0, 0.75, 0.55), core);
  col += mw * band * glow * 0.55 + vec3(1.0, 0.7, 0.5) * core * glow * 0.6;
  col *= 1.0 - dust * 0.7;
  col += vec3(1.0, 0.4, 0.5) * S(0.7, 0.9, fbm(b * 20.0)) * band * 0.25;
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    vec2 sg = uv * (180.0 + fi * 160.0) + fi * 7.0;
    float dens = 0.15 + 0.5 * band;
    col += starLayer(sg, dens, 0.0) * starColor(floor(sg)) * (0.9 - fi * 0.2);
  }
  // mountains + lone tree
  float m = -0.3 + 0.1 * ridged(vec2(uv.x * 1.3, 2.0)) + 0.04 * fbm(vec2(uv.x * 6.0, 1.0));
  float ground = step(uv.y, m);
  vec2 tp = uv - vec2(0.45, m);
  float trunk = step(abs(tp.x + tp.y * 0.05), 0.004) * step(0.0, tp.y) * step(tp.y, 0.11);
  float crown = S(0.07, 0.065, length((tp - vec2(0.0, 0.14)) * vec2(1.0, 1.2)) - fbm(tp * 40.0) * 0.03);
  col = mix(col, vec3(0.005, 0.008, 0.015), max(ground, max(trunk, crown)));
  col = aces(col * 1.25);
  o = vec4(col, 1.0);
}`;

const eclipse = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y;
  vec2 c = vec2(0.05, 0.03);
  vec2 d = uv - c;
  float r = length(d), a = atan(d.y, d.x);
  float R = 0.16;
  vec3 col = mix(vec3(0.02, 0.04, 0.1), vec3(0.0, 0.0, 0.02), S(0.0, 1.0, r));
  vec2 sg = uv * 200.0; col += starLayer(sg, 0.2, 0.0) * 0.6;
  // corona streamers
  float streak = fbm(vec2(a * 6.0, 0.0)) * 0.6 + fbm(vec2(a * 18.0, 3.0)) * 0.4;
  float corona = exp(-(r - R) * mix(7.0, 18.0, 1.0 - streak)) * step(R, r);
  col += vec3(0.85, 0.9, 1.0) * corona * 1.3;
  col += vec3(0.6, 0.75, 1.0) * exp(-(r - R) * 3.0) * 0.25 * step(R, r);
  // prominences
  float prom = S(0.75, 0.9, fbm(vec2(a * 14.0, 9.0))) * exp(-(r - R) * 140.0) * step(R, r);
  col += vec3(1.0, 0.2, 0.35) * prom * 2.0;
  // moon disc
  col = mix(col, vec3(0.005), S(R + 0.002, R - 0.001, r));
  // diamond ring
  vec2 dr = c + R * vec2(cos(2.3), sin(2.3));
  vec2 dd = uv - dr;
  col += vec3(1.0, 0.97, 0.9) * (0.0004 / (dot(dd, dd) + 0.00008) + exp(-abs(dd.y) * 400.0) * exp(-abs(dd.x) * 12.0) * 0.5 + exp(-abs(dd.x) * 400.0) * exp(-abs(dd.y) * 12.0) * 0.5);
  col = aces(col * 1.2);
  o = vec4(col, 1.0);
}`;

// ------------------------------------------------------------------ anime-style
const animeSky = /* glsl */ `
float cloudD(vec2 p){
  float base = 0.36;
  float n = fbm8(p * vec2(1.1, 1.5) + vec2(3.0, 0.0));
  float shape = n + 0.08 - S(base, base + 0.55, p.y) * 0.3 - S(base, base - 0.06, p.y) * 0.9;
  return shape;
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = p / iResolution.y; float ar = iResolution.x / iResolution.y;
  vec2 q = p / iResolution.xy;
  vec3 col = mix(vec3(0.55, 0.8, 1.0), vec3(0.08, 0.35, 0.85), S(0.15, 1.0, uv.y));
  vec2 sun = vec2(ar * 0.82, 0.88);
  col += vec3(1.0, 0.98, 0.9) * (0.5 * exp(-length(uv - sun) * 4.0) + 0.0015 / (dot(uv - sun, uv - sun) + 0.001));
  // big cumulus clouds
  vec2 cp = uv * vec2(1.0, 1.0) + vec2(0.0, 0.0);
  float dC = cloudD(cp);
  float m = S(0.48, 0.52, dC);
  float lightS = cloudD(cp + normalize(sun - uv) * 0.02);
  float lit = sat(0.5 + (dC - lightS) * 6.0);
  vec3 cc = mix(vec3(0.55, 0.65, 0.88), vec3(1.0, 1.0, 0.98), lit);
  cc = mix(cc, vec3(0.75, 0.8, 0.95), S(0.6, 0.48, dC) * 0.3);
  col = mix(col, cc, m);
  col += vec3(1.0) * S(0.505, 0.5, dC) * S(0.48, 0.5, dC) * lit * 0.4;
  // small distant clouds
  float sm = fbm(uv * vec2(4.0, 12.0) + 20.0);
  col = mix(col, vec3(0.95, 0.97, 1.0), S(0.62, 0.72, sm) * S(0.15, 0.3, uv.y) * S(0.45, 0.3, uv.y) * 0.8);
  // grass hill
  float hill = 0.16 + 0.04 * sin(uv.x * 2.0 + 1.0) + 0.006 * fbm(vec2(uv.x * 40.0, 1.0));
  float blades = 0.008 * abs(sin(uv.x * 900.0 + sin(uv.x * 70.0) * 3.0));
  if (uv.y < hill + blades){
    col = mix(vec3(0.1, 0.35, 0.12), vec3(0.4, 0.7, 0.2), S(hill - 0.12, hill, uv.y));
    col *= 0.85 + 0.15 * fbm(uv * vec2(80.0, 20.0));
  }
  // utility pole and power lines
  vec2 pole = vec2(ar * 0.16, 0.0);
  float poleM = step(abs(uv.x - pole.x - (uv.y) * 0.01), 0.006) * step(uv.y, 0.78);
  poleM = max(poleM, step(abs(uv.y - 0.74), 0.004) * step(abs(uv.x - pole.x), 0.07));
  float wires = 0.0;
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    float x0 = pole.x - 0.06 + fi * 0.06;
    float y0 = 0.745;
    float span = ar * 1.2;
    float tt = (uv.x - x0) / span;
    float y = y0 - 0.18 * (tt - tt * tt) * 4.0 * 0.5 + fi * 0.004 - tt * 0.1;
    wires = max(wires, S(0.0016, 0.0, abs(uv.y - y)) * step(x0, uv.x));
    float tl = (x0 - uv.x) / 0.6;
    float yl = y0 - 0.12 * (tl - tl * tl) * 2.0 - tl * 0.05;
    wires = max(wires, S(0.0016, 0.0, abs(uv.y - yl)) * step(uv.x, x0) * step(0.0, tl));
  }
  col = mix(col, vec3(0.06, 0.08, 0.15), max(poleM, wires));
  // lens flare
  vec2 fd = sun - vec2(ar * 0.5, 0.5);
  for (int i = 1; i < 5; i++){
    float fi = float(i);
    vec2 fp = sun - fd * (0.5 + fi * 0.35);
    float hexd = max(abs(uv.x - fp.x) * 0.866 + abs(uv.y - fp.y) * 0.5, abs(uv.y - fp.y));
    col += vec3(0.6, 0.8, 1.0) * S(0.03 + fi * 0.01, 0.02 + fi * 0.01, hexd) * 0.08;
  }
  o = vec4(col, 1.0);
}`;

const sakuraSunset = /* glsl */ `
float branches(vec2 p){
  float d = sdSegment(p, vec2(0.0, -0.6), vec2(0.03, -0.05)) - mix(0.035, 0.02, sat((p.y + 0.6) / 0.6));
  d = min(d, sdSegment(p, vec2(0.03, -0.05), vec2(-0.35, 0.25)) - 0.014);
  d = min(d, sdSegment(p, vec2(0.03, -0.05), vec2(0.38, 0.2)) - 0.013);
  d = min(d, sdSegment(p, vec2(0.0, 0.0), vec2(0.05, 0.38)) - 0.012);
  d = min(d, sdSegment(p, vec2(-0.2, 0.14), vec2(-0.55, 0.1)) - 0.008);
  d = min(d, sdSegment(p, vec2(0.25, 0.12), vec2(0.6, 0.28)) - 0.007);
  d = min(d, sdSegment(p, vec2(-0.35, 0.25), vec2(-0.48, 0.42)) - 0.006);
  d = min(d, sdSegment(p, vec2(0.38, 0.2), vec2(0.42, 0.45)) - 0.006);
  return d;
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = p / iResolution.y; float ar = iResolution.x / iResolution.y;
  vec3 col = mix(vec3(1.0, 0.62, 0.42), vec3(0.95, 0.45, 0.55), S(0.2, 0.55, uv.y));
  col = mix(col, vec3(0.38, 0.25, 0.55), S(0.5, 1.0, uv.y));
  vec2 sun = vec2(ar * 0.28, 0.33);
  col += vec3(1.0, 0.8, 0.5) * 0.45 * exp(-length(uv - sun) * 4.0);
  col = mix(col, vec3(1.0, 0.92, 0.75), S(0.065, 0.062, length(uv - sun)));
  float hills = 0.24 + 0.05 * fbm(vec2(uv.x * 2.5, 1.0));
  col = mix(col, vec3(0.55, 0.32, 0.45), step(uv.y, hills));
  float hills2 = 0.16 + 0.04 * fbm(vec2(uv.x * 3.5, 5.0));
  col = mix(col, vec3(0.32, 0.17, 0.3), step(uv.y, hills2));
  vec2 tp = (uv - vec2(ar * 0.66, 0.5)) * 1.05;
  float bd = branches(tp);
  // blossom canopy
  float canopy = 1e5;
  for (int i = 0; i < 14; i++){
    float fi = float(i);
    vec2 cc = vec2(-0.6 + 1.2 * hash11(fi * 3.1), 0.05 + 0.42 * hash11(fi * 7.3));
    float rr = 0.12 + 0.08 * hash11(fi * 1.7);
    canopy = smin(canopy, length(tp - cc) - rr, 0.08);
  }
  canopy += (fbm(tp * 18.0) - 0.5) * 0.08 + (fbm(tp * 60.0) - 0.5) * 0.03;
  float cm = S(0.004, -0.004, canopy);
  vec3 pink = mix(vec3(0.85, 0.42, 0.58), vec3(1.0, 0.8, 0.86), sat(-canopy * 6.0 + 0.3) * fbm(tp * 30.0) * 1.6);
  pink *= 0.75 + 0.35 * S(-0.1, 0.25, tp.y);
  col = mix(col, vec3(0.16, 0.06, 0.09), S(0.002, -0.002, bd));
  col = mix(col, pink, cm);
  // falling petals
  vec2 g = uv * 14.0;
  vec2 id = floor(g), f = fract(g) - 0.5;
  vec3 h = hash32(id);
  if (h.z < 0.35){
    vec2 pp = rot(h.x * 6.28) * (f - (h.xy - 0.5) * 0.6);
    float pm = S(0.06, 0.04, length(pp * vec2(1.0, 1.9)));
    col = mix(col, vec3(1.0, 0.78, 0.85), pm * 0.9);
  }
  // ground
  if (uv.y < 0.1){ col = mix(vec3(0.2, 0.08, 0.14), vec3(0.4, 0.18, 0.26), uv.y * 10.0); col += vec3(1.0, 0.7, 0.8) * S(0.7, 0.9, fbm(uv * vec2(60.0, 200.0))) * 0.35; }
  col *= 0.85 + 0.15 * vignette(p / iResolution.xy, 0.25);
  o = vec4(col, 1.0);
}`;

const animeCity = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = p / iResolution.y; float ar = iResolution.x / iResolution.y;
  vec3 col = mix(vec3(1.0, 0.55, 0.35), vec3(0.65, 0.3, 0.55), S(0.25, 0.5, uv.y));
  col = mix(col, vec3(0.12, 0.1, 0.32), S(0.45, 1.0, uv.y));
  // long cloud streaks lit from below
  for (int i = 0; i < 4; i++){
    float fi = float(i);
    float c = fbm(vec2(uv.x * (1.2 + fi * 0.4), uv.y * 10.0 + fi * 3.0));
    float m = S(0.55, 0.72, c) * S(0.35, 0.5, uv.y) * S(0.95, 0.6, uv.y);
    vec3 cc = mix(vec3(1.0, 0.6, 0.45), vec3(0.4, 0.25, 0.5), S(0.4, 0.8, uv.y));
    col = mix(col, cc * (0.85 + 0.3 * (c - 0.55)), m * 0.85);
  }
  vec2 sg = uv * 150.0; col += starLayer(sg, 0.25, 0.0) * S(0.65, 0.95, uv.y) * 0.9;
  // crescent moon
  vec2 mp = uv - vec2(ar * 0.78, 0.82);
  float moon = S(0.035, 0.033, length(mp)) * S(0.03, 0.032, length(mp - vec2(0.014, 0.01)));
  col += vec3(1.0, 0.95, 0.85) * moon;
  // skyline
  for (int k = 0; k < 3; k++){
    float fk = float(k);
    float sc = 18.0 + fk * 14.0;
    float x = uv.x * sc + fk * 11.0;
    float id = floor(x), fx = fract(x);
    float h = 0.12 + (0.08 + 0.12 * pow(hash11(id * 1.7 + fk), 2.0)) * (1.0 - fk * 0.28);
    float wb = mix(0.7, 0.95, hash11(id + fk * 3.0));
    float b = step(uv.y, h) * step(abs(fx - 0.5), wb * 0.5);
    float tower = step(0.93, hash11(id * 5.1 + fk)) * step(abs(fx - 0.5), 0.04) * step(uv.y, h + 0.06);
    b = max(b, tower);
    vec3 bc = mix(vec3(0.08, 0.06, 0.16), vec3(0.32, 0.22, 0.38), fk / 2.0 * 0.8);
    vec2 wg = vec2(fx * 6.0, uv.y * 140.0);
    float lit = step(0.7, hash12(floor(wg) + id * 13.0)) * step(0.3, fract(wg.x)) * step(0.35, fract(wg.y));
    vec3 c = bc + vec3(1.0, 0.8, 0.5) * lit * (0.8 - fk * 0.25);
    col = mix(col, c, b);
  }
  // foreground railing
  float rail = step(abs(uv.y - 0.085), 0.006) + step(uv.y, 0.085) * step(abs(fract(uv.x * 7.0) - 0.5), 0.012);
  col = mix(col, vec3(0.04, 0.03, 0.08), sat(rail) * step(uv.y, 0.091));
  col = mix(col, vec3(0.03, 0.02, 0.06), step(uv.y, 0.035));
  o = vec4(col, 1.0);
}`;

const cometHill = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = p / iResolution.y; float ar = iResolution.x / iResolution.y;
  vec3 col = mix(vec3(0.18, 0.45, 0.55), vec3(0.03, 0.06, 0.2), S(0.1, 0.7, uv.y));
  col = mix(col, vec3(0.01, 0.01, 0.06), S(0.6, 1.0, uv.y));
  for (int i = 0; i < 2; i++){ vec2 sg = uv * (130.0 + float(i) * 200.0); col += starLayer(sg, 0.35, 0.0) * starColor(floor(sg)) * (1.0 - float(i) * 0.4); }
  // comet with split tail
  vec2 head = vec2(ar * 0.38, 0.78);
  vec2 dir = normalize(vec2(-0.55, 0.45));
  for (int k = 0; k < 2; k++){
    float fk = float(k);
    vec2 dk = rot(fk * 0.08 - 0.02) * dir;
    vec2 rel = uv - head;
    float along = dot(rel, dk), across = dot(rel, vec2(-dk.y, dk.x));
    float wdt = 0.002 + along * 0.06;
    float tail = exp(-across * across / (wdt * wdt)) * S(0.0, 0.02, along) * exp(-along * 1.6);
    col += mix(vec3(0.5, 0.9, 1.0), vec3(0.9, 0.6, 1.0), fk) * tail * (0.9 - fk * 0.3);
  }
  vec2 hd = uv - head;
  col += vec3(0.85, 0.95, 1.0) * (0.00008 / (dot(hd, hd) + 0.00002));
  // meteors
  for (int i = 0; i < 4; i++){
    float fi = float(i);
    vec2 a = vec2(0.3 + hash11(fi * 3.1) * (ar - 0.6), 0.5 + 0.4 * hash11(fi * 5.7));
    vec2 b = a + vec2(-0.12, -0.08) * (0.6 + hash11(fi));
    float d = sdSegment(uv, a, b);
    float tt = sat(dot(uv - a, b - a) / dot(b - a, b - a));
    col += vec3(0.8, 0.9, 1.0) * S(0.0015, 0.0, d) * (1.0 - tt) * 0.8;
  }
  // hill and tree
  float hill = 0.2 + 0.1 * exp(-pow((uv.x - ar * 0.68) * 2.5, 2.0)) + 0.01 * fbm(vec2(uv.x * 20.0, 0.0));
  float grass = 0.004 * abs(sin(uv.x * 1200.0));
  vec2 tp = uv - vec2(ar * 0.68, hill - 0.01);
  float trunk = sdSegment(tp, vec2(0.0), vec2(0.01, 0.15)) - 0.006;
  float crown = length((tp - vec2(0.01, 0.2)) * vec2(0.9, 1.15)) - 0.085 - (fbm(tp * 45.0) - 0.5) * 0.05;
  float sil = max(step(uv.y, hill + grass), max(S(0.001, -0.001, trunk), S(0.002, -0.002, crown)));
  col = mix(col, vec3(0.01, 0.02, 0.04), sil);
  o = vec4(col, 1.0);
}`;

const toriiLake = /* glsl */ `
float torii(vec2 p){
  float d = sdBox(p - vec2(-0.12, 0.0), vec2(0.012, 0.2));
  d = min(d, sdBox(p - vec2(0.12, 0.0), vec2(0.012, 0.2)));
  d = min(d, sdBox(p - vec2(0.0, 0.14), vec2(0.17, 0.01)));
  float kasa = sdBox(p - vec2(0.0, 0.2 + 0.015 * pow(abs(p.x) / 0.22, 2.0)), vec2(0.22, 0.014));
  d = min(d, kasa);
  d = min(d, sdBox(p - vec2(0.0, 0.17), vec2(0.008, 0.03)));
  return d;
}
vec3 scene(vec2 uv, float ar){
  vec3 col = mix(vec3(1.0, 0.55, 0.3), vec3(0.85, 0.35, 0.4), S(0.32, 0.6, uv.y));
  col = mix(col, vec3(0.3, 0.2, 0.42), S(0.55, 1.0, uv.y));
  vec2 sun = vec2(ar * 0.5, 0.42);
  col += vec3(1.0, 0.75, 0.4) * 0.5 * exp(-length(uv - sun) * 5.0);
  col = mix(col, vec3(1.0, 0.9, 0.7), S(0.05, 0.047, length(uv - sun)));
  // conical mountain with snow cap
  float mx = uv.x - ar * 0.5;
  float mh = 0.35 + 0.32 - abs(mx) * 0.55 - 0.02 * fbm(vec2(uv.x * 8.0, 2.0));
  mh = min(mh, 0.35 + 0.28);
  if (uv.y < mh){
    vec3 mc = vec3(0.45, 0.25, 0.4);
    float snow = S(0.56, 0.58, uv.y + 0.015 * fbm(vec2(uv.x * 30.0, 0.0)));
    mc = mix(mc, vec3(0.95, 0.8, 0.82), snow);
    col = mix(mc, col, 0.25);
  }
  float far = 0.35 + 0.05 * fbm(vec2(uv.x * 3.0, 9.0));
  col = mix(col, vec3(0.3, 0.16, 0.28), step(uv.y, far));
  float g = torii((uv - vec2(ar * 0.5, 0.35 + 0.2)) * 1.0);
  col = mix(col, vec3(0.55, 0.06, 0.05), S(0.0015, -0.0015, g));
  return col;
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = p / iResolution.y; float ar = iResolution.x / iResolution.y;
  float hz = 0.35;
  vec3 col;
  if (uv.y >= hz) col = scene(uv, ar);
  else {
    float d = hz - uv.y;
    vec2 r = vec2(uv.x + gnoise(vec2(uv.x * 3.0, d * 150.0)) * 0.003, hz + d);
    col = scene(r, ar) * vec3(0.8, 0.75, 0.85);
    col = mix(col, vec3(0.2, 0.1, 0.2), S(0.0, 0.35, d) * 0.5);
    float lines = S(0.6, 1.0, gnoise(vec2(uv.x * 2.0, d * 400.0)));
    col += vec3(1.0, 0.7, 0.5) * lines * 0.08;
  }
  // fix: torii pillars stand in the water (no gap at the horizon)
  o = vec4(col, 1.0);
}`;

// ------------------------------------------------------------------ games
const pixelSunset = /* glsl */ `
vec3 sceneP(vec2 uv, float ar){
  vec3 col = mix(vec3(1.0, 0.75, 0.35), vec3(0.95, 0.35, 0.45), S(0.35, 0.6, uv.y));
  col = mix(col, vec3(0.3, 0.15, 0.45), S(0.55, 0.95, uv.y));
  vec2 sd = uv - vec2(ar * 0.5, 0.4);
  float sun = step(length(sd), 0.17) * step(0.0, sd.y + 0.02 + 0.0) ;
  float cuts = step(0.5, fract((sd.y) * 28.0)) * step(sd.y, 0.02);
  col = mix(col, vec3(1.0, 0.9, 0.45), sun * (1.0 - cuts * step(sd.y, 0.02)));
  float m1 = 0.33 + 0.12 * ridged(vec2(uv.x * 1.6, 2.0));
  col = mix(col, vec3(0.5, 0.25, 0.5), step(uv.y, m1));
  float m2 = 0.25 + 0.08 * fbm(vec2(uv.x * 3.0, 4.0));
  col = mix(col, vec3(0.28, 0.12, 0.35), step(uv.y, m2));
  // palm trees
  for (int i = 0; i < 2; i++){
    float fi = float(i);
    vec2 base = vec2(ar * (0.12 + fi * 0.72), 0.12);
    vec2 tp = uv - base;
    float trunk = step(abs(tp.x - 0.05 * tp.y * tp.y * 8.0 * (fi * 2.0 - 1.0)), 0.012) * step(0.0, tp.y) * step(tp.y, 0.36);
    vec2 top = vec2(0.05 * 0.36 * 0.36 * 8.0 * (fi * 2.0 - 1.0), 0.36);
    float leaves = 0.0;
    for (int k = 0; k < 6; k++){
      float a = float(k) / 6.0 * TAU + 0.3;
      vec2 dir = vec2(cos(a), sin(a) * 0.5 + 0.1);
      vec2 lp = tp - top;
      float along = dot(lp, normalize(dir));
      float droop = along * along * 2.5;
      float across = abs(dot(lp + vec2(0.0, droop), vec2(-normalize(dir).y, normalize(dir).x)));
      leaves = max(leaves, step(across, 0.018 * (1.0 - along / 0.2)) * step(0.0, along) * step(along, 0.2));
    }
    col = mix(col, vec3(0.12, 0.05, 0.18), max(trunk, leaves));
  }
  // sea
  if (uv.y < 0.2){
    col = mix(vec3(0.2, 0.15, 0.4), vec3(0.6, 0.3, 0.5), uv.y * 5.0);
    float refl = step(abs(uv.x - ar * 0.5), 0.15 - (0.2 - uv.y) * 0.4) * step(0.5, fract(uv.y * 60.0));
    col = mix(col, vec3(1.0, 0.8, 0.45), refl);
  }
  if (uv.y < 0.06) col = vec3(0.12, 0.05, 0.18);
  return col;
}
float bayer4(vec2 p){
  ivec2 i = ivec2(mod(p, 4.0));
  int idx = i.x + i.y * 4;
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[idx]) + 0.5) / 16.0;
}
void mainImage(out vec4 o, in vec2 p){
  float px = iResolution.y / 216.0;               // 384x216 virtual pixels
  vec2 cell = floor(p / px);
  vec2 cp = (cell + 0.5) * px;
  vec2 uv = cp / iResolution.y; float ar = iResolution.x / iResolution.y;
  vec3 col = sceneP(uv, ar);
  // quantise to a 6-level-per-channel palette with ordered dithering
  float th = bayer4(cell) - 0.5;
  col = floor(col * 5.0 + 0.5 + th * 0.9) / 5.0;
  o = vec4(col, 1.0);
}`;

const lowpolyPeaks = /* glsl */ `
float peaks(float x, float seed){ return 0.25 + 0.4 * ridged(vec2(x * 1.1 + seed, seed)); }
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = p / iResolution.y; float ar = iResolution.x / iResolution.y;
  // jittered triangle grid
  float k = 14.0;
  vec2 g = uv * k;
  vec2 id = floor(g), f = fract(g);
  bool upper = f.x + f.y > 1.0;
  vec2 tid = id * 2.0 + (upper ? 1.0 : 0.0);
  vec2 cen = (id + (upper ? vec2(0.667) : vec2(0.333))) / k;
  float facet = hash12(tid);
  vec3 col;
  float sy = cen.y;
  // sky
  col = mix(vec3(0.98, 0.7, 0.5), vec3(0.3, 0.35, 0.65), S(0.3, 1.0, sy));
  col *= 0.94 + 0.08 * facet;
  // sun
  col = mix(col, vec3(1.0, 0.92, 0.75), S(0.082, 0.078, length(uv - vec2(ar * 0.7, 0.72))));
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    float h = peaks(uv.x * (1.0 + fi * 0.6), fi * 9.0) - fi * 0.11;
    float hc = peaks(cen.x * (1.0 + fi * 0.6), fi * 9.0) - fi * 0.11;
    if (uv.y < h){
      float e = 0.01;
      float s = (peaks((cen.x + e) * (1.0 + fi * 0.6), fi * 9.0) - peaks((cen.x - e) * (1.0 + fi * 0.6), fi * 9.0)) / (2.0 * e);
      float lit = sat(0.5 - s * 0.6 + (facet - 0.5) * 0.35);
      vec3 base = mix(vec3(0.25, 0.2, 0.42), vec3(0.95, 0.6, 0.5), lit);
      base = mix(base, vec3(1.0, 0.95, 0.95) * mix(0.75, 1.0, lit), step(hc - 0.06 - 0.03 * facet, cen.y) * step(0.45, cen.y));
      vec3 fogc = mix(vec3(0.98, 0.7, 0.5), vec3(0.3, 0.35, 0.65), 0.3);
      col = mix(base, fogc, (2.0 - fi) / 2.0 * 0.45);
      col *= mix(1.0, 0.55, fi / 2.0);
    }
  }
  if (uv.y < 0.12) col = mix(vec3(0.08, 0.1, 0.2), vec3(0.2, 0.18, 0.35), facet * 0.6 + uv.y * 3.0);
  o = vec4(col, 1.0);
}`;

const retroArcade = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - vec2(0.5 * iResolution.x, 0.0)) / iResolution.y;
  float hz = 0.42;
  vec3 col;
  if (uv.y > hz){
    float y = uv.y - hz;
    col = mix(vec3(0.95, 0.25, 0.55), vec3(0.08, 0.02, 0.2), S(0.0, 0.5, y));
    vec2 sg = uv * 140.0; col += starLayer(sg, 0.3, 0.0) * S(0.2, 0.5, y);
    vec2 sd = uv - vec2(0.0, hz + 0.16);
    float r = length(sd);
    float cuts = step(fract(sd.y * 22.0), mix(0.0, 0.55, S(0.05, -0.15, sd.y)));
    vec3 sun = mix(vec3(1.0, 0.2, 0.55), vec3(1.0, 0.85, 0.3), S(-0.2, 0.2, sd.y));
    col = mix(col, sun, S(0.2, 0.198, r) * (1.0 - cuts));
    col += vec3(1.0, 0.3, 0.6) * 0.3 * exp(-max(r - 0.2, 0.0) * 8.0);
    // wireframe mountains
    float mh = hz + 0.12 * ridged(vec2(uv.x * 2.0, 3.0)) * S(0.1, 0.6, abs(uv.x));
    if (uv.y < mh){
      col = vec3(0.06, 0.0, 0.12);
      float lines = S(0.003, 0.0, abs(fract((uv.y - hz) * 40.0) - 0.5) - 0.48);
      col += vec3(0.0, 0.8, 1.0) * lines * 0.35;
      col += vec3(0.1, 0.9, 1.0) * S(0.004, 0.0, abs(uv.y - mh));
    }
  } else {
    float d = hz - uv.y;
    float z = 0.15 / d;
    vec2 gp = vec2(uv.x * z, z + 0.0);
    vec2 gl = abs(fract(gp * vec2(4.0, 1.5)) - 0.5);
    float w = fwidth(gp.x * 4.0) * 1.5;
    float line = S(w + 0.02, 0.02, 0.5 - max(gl.x, gl.y));
    col = vec3(0.05, 0.0, 0.1) + vec3(1.0, 0.1, 0.8) * line * S(0.0, 0.15, d) * 1.2;
    col += vec3(1.0, 0.2, 0.7) * 0.25 * exp(-d * 12.0);
  }
  // scanlines
  col *= 0.9 + 0.1 * sin(p.y * 1.6);
  col = aces(col * 1.2);
  o = vec4(col, 1.0);
}`;

const castleMoon = /* glsl */ `
float castle(vec2 p){
  float d = sdBox(p - vec2(0.0, 0.08), vec2(0.22, 0.08));
  d = min(d, sdBox(p - vec2(-0.2, 0.18), vec2(0.035, 0.18)));
  d = min(d, sdBox(p - vec2(0.2, 0.16), vec2(0.03, 0.16)));
  d = min(d, sdBox(p - vec2(0.05, 0.25), vec2(0.045, 0.25)));
  d = min(d, sdBox(p - vec2(-0.07, 0.2), vec2(0.03, 0.2)));
  d = min(d, sdTri(p, vec2(-0.24, 0.36), vec2(-0.16, 0.36), vec2(-0.2, 0.47)));
  d = min(d, sdTri(p, vec2(0.165, 0.32), vec2(0.235, 0.32), vec2(0.2, 0.42)));
  d = min(d, sdTri(p, vec2(0.0, 0.5), vec2(0.1, 0.5), vec2(0.05, 0.66)));
  d = min(d, sdTri(p, vec2(-0.1, 0.4), vec2(-0.04, 0.4), vec2(-0.07, 0.5)));
  float cren = step(0.5, fract(p.x * 60.0)) * step(abs(p.y - 0.165), 0.008) * step(abs(p.x), 0.22);
  d = min(d, mix(1.0, -1.0, cren));
  d = min(d, sdBox(p - vec2(0.05, 0.665), vec2(0.0015, 0.03)));
  return d;
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = p / iResolution.y; float ar = iResolution.x / iResolution.y;
  vec3 col = mix(vec3(0.16, 0.2, 0.38), vec3(0.02, 0.03, 0.1), S(0.2, 1.0, uv.y));
  vec2 mc = vec2(ar * 0.62, 0.66);
  float md = length(uv - mc);
  col += vec3(0.5, 0.6, 0.9) * 0.3 * exp(-md * 3.0);
  float craters = fbm((uv - mc) * 14.0);
  col = mix(col, vec3(0.95, 0.93, 0.85) * (0.8 + 0.25 * craters), S(0.205, 0.2, md));
  vec2 sg = uv * 170.0; col += starLayer(sg, 0.25, 0.0) * 0.8 * S(0.22, 0.4, md);
  // clouds over the moon
  float cl = fbm(vec2(uv.x * 2.0, uv.y * 8.0) + 3.0);
  col = mix(col, vec3(0.18, 0.2, 0.35) + vec3(0.35) * exp(-md * 4.0), S(0.58, 0.75, cl) * 0.8);
  // cliff
  float cliff = 0.32 + 0.18 * exp(-pow((uv.x - ar * 0.45) * 2.2, 2.0)) + 0.05 * fbm(vec2(uv.x * 6.0, 1.0)) - 0.05;
  vec2 cp = (uv - vec2(ar * 0.45, cliff - 0.01)) * 1.25;
  float cd = castle(cp);
  float sil = max(step(uv.y, cliff), S(0.001, -0.001, cd));
  vec3 silC = vec3(0.02, 0.025, 0.05);
  col = mix(col, silC, sil);
  // lit windows
  vec2 wg = cp * vec2(55.0, 40.0);
  float win = step(cd, -0.006) * step(0.75, hash12(floor(wg))) * step(0.35, fract(wg.x)) * step(0.3, fract(wg.y)) * step(0.05, cp.y);
  col += vec3(1.0, 0.7, 0.35) * win * 0.9;
  // mist
  float mist = fbm(vec2(uv.x * 2.5, uv.y * 10.0));
  col += vec3(0.25, 0.3, 0.5) * S(0.4, 0.8, mist) * exp(-abs(uv.y - 0.22) * 8.0) * 0.4;
  o = vec4(col, 1.0);
}`;

const hexMap = /* glsl */ `
vec4 hexCoords(vec2 p){
  vec2 r = vec2(1.0, 1.7320508);
  vec2 h = r * 0.5;
  vec2 a = mod(p, r) - h, b = mod(p - h, r) - h;
  vec2 gv = dot(a, a) < dot(b, b) ? a : b;
  vec2 id = p - gv;
  return vec4(gv, id);
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y;
  // tilt the board (perspective)
  float persp = 1.0 / (1.0 - uv.y * 0.55);
  vec2 bp = vec2(uv.x * persp, uv.y * persp * 1.4) * 9.0;
  vec4 hc = hexCoords(bp);
  vec2 id = hc.zw;
  float ed = 0.5 - max(abs(hc.x) * 0.866 + abs(hc.y) * 0.5, abs(hc.y)) ;
  float h = fbm(id * 0.09 + 2.0);
  vec3 terr;
  if (h < 0.42) terr = mix(vec3(0.02, 0.1, 0.25), vec3(0.05, 0.2, 0.4), h / 0.42);
  else if (h < 0.5) terr = vec3(0.6, 0.55, 0.35);
  else if (h < 0.62) terr = vec3(0.15, 0.45, 0.2);
  else if (h < 0.72) terr = vec3(0.07, 0.28, 0.12);
  else terr = mix(vec3(0.4, 0.38, 0.42), vec3(0.9), S(0.78, 0.85, h));
  terr *= 0.75 + 0.25 * hash12(id);
  vec3 col = terr * S(0.0, 0.08, ed) * 1.5;
  col += vec3(0.1, 0.9, 1.0) * S(0.04, 0.0, ed) * 0.35;
  // territory borders
  float own = step(0.55, fbm(id * 0.05 + 11.0));
  col += mix(vec3(1.0, 0.25, 0.3), vec3(0.2, 0.6, 1.0), own) * 0.15 * S(0.12, 0.0, ed);
  // unit markers
  float unit = step(0.965, hash12(id * 1.3)) * step(0.42, h);
  col += mix(vec3(1.0, 0.4, 0.2), vec3(0.3, 0.8, 1.0), own) * unit * S(0.22, 0.18, length(hc.xy)) * 1.4;
  col += mix(vec3(1.0, 0.4, 0.2), vec3(0.3, 0.8, 1.0), own) * unit * 0.25 * exp(-length(hc.xy) * 6.0);
  // fog of war & horizon glow
  float fog = S(0.15, 0.55, length(uv * vec2(0.6, 1.0)) + 0.2 * fbm(bp * 0.3));
  col = mix(col, vec3(0.02, 0.03, 0.06), fog * 0.6);
  col = mix(col, vec3(0.05, 0.2, 0.3), S(0.25, 0.55, uv.y) * 0.6);
  o = vec4(col, 1.0);
}`;

export const STATIC_SHADERS_A: Record<string, string> = {
  'st-alpine-lake': alpineLake,
  'st-aurora': aurora,
  'st-ocean-sunset': oceanSunset,
  'st-misty-pines': mistyPines,
  'st-desert-dunes': dunes,
  'st-nebula': nebula,
  'st-ringed-planet': ringedPlanet,
  'st-planet-rise': planetRise,
  'st-milkyway': milkyWay,
  'st-eclipse': eclipse,
  'st-anime-sky': animeSky,
  'st-sakura-sunset': sakuraSunset,
  'st-anime-city': animeCity,
  'st-comet-hill': cometHill,
  'st-torii-lake': toriiLake,
  'st-pixel-sunset': pixelSunset,
  'st-lowpoly-peaks': lowpolyPeaks,
  'st-retro-arcade': retroArcade,
  'st-castle-moon': castleMoon,
  'st-hex-map': hexMap,
};
