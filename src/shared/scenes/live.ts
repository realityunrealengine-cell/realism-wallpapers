// The 10 built-in live wallpapers. Every scene is an original real-time fragment shader
// (no third-party footage), so they are resolution independent and ship inside the app.
// Uniforms: iResolution, iTime (seconds), iQuality (0.5..1, scales expensive loops).

const starfield = /* glsl */ `
vec3 nebula(vec2 uv, float t){
  vec2 q = uv * rot(t * 0.01);
  float n = fbm(q * 1.4 + vec2(t * 0.02, 0.0));
  float n2 = fbm(q * 2.6 - vec2(0.0, t * 0.015) + n * 1.5);
  vec3 c = vec3(0.10, 0.03, 0.22) * pow(n2, 2.6) * 1.6;
  c += vec3(0.02, 0.07, 0.16) * pow(n, 1.5) * 1.6;
  c += vec3(0.25, 0.05, 0.18) * pow(max(n2 - 0.45, 0.0), 2.0) * 3.0;
  return c;
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y;
  float t = iTime;
  vec3 col = nebula(uv, t);
  const float LAYERS = 7.0;
  for (float i = 0.0; i < LAYERS; i++){
    float z = fract(i / LAYERS + t * 0.035);
    float scale = mix(40.0, 1.5, z);
    float fade = S(0.0, 0.35, z) * S(1.0, 0.8, z);
    vec2 sp = uv * scale + i * 37.31;
    vec2 id = floor(sp), f = fract(sp) - 0.5;
    vec3 h = hash32(id + i * 11.0);
    if (h.z < 0.22){
      vec2 o2 = (h.xy - 0.5) * 0.8;
      float d = length(f - o2) / scale;               // distance in screen units
      float size = 0.0006 + 0.0022 * pow(hash12(id + 2.0), 4.0) * z;
      float core = S(size, 0.0, d);
      float glow = 0.000003 / (d * d + 0.000004) * z;
      // short streak pointing away from the centre (sense of speed)
      vec2 dir = normalize(uv + 1e-4);
      vec2 rel = (f - o2) / scale;
      float along = dot(rel, dir), across = abs(dot(rel, vec2(-dir.y, dir.x)));
      float streak = S(size * 1.2, 0.0, across) * S(0.012 * z * z, 0.0, abs(along + 0.004 * z * z)) * 0.5;
      col += (core + glow + streak) * fade * starColor(id) * 1.4;
    }
  }
  col += vec3(0.5, 0.3, 0.9) * 0.03 * S(0.9, 0.0, length(uv));
  col = aces(col * 1.3);
  o = vec4(col, 1.0);
}`;

const blackhole = /* glsl */ `
vec3 sky(vec3 d){
  vec2 sp = vec2(atan(d.z, d.x), asin(clamp(d.y, -1.0, 1.0)));
  vec3 c = vec3(0.0);
  vec2 g = sp * 70.0; c += starLayer(g, 0.25, iTime) * starColor(floor(g));
  g = sp * 150.0 + 7.0; c += starLayer(g, 0.3, iTime) * starColor(floor(g)) * 0.7;
  float n = fbm(sp * 2.5 + 3.0);
  c += vec3(0.08, 0.03, 0.14) * n * n * 1.5 + vec3(0.02, 0.04, 0.09) * pow(fbm(sp * 4.0), 2.0);
  return c;
}
float diskNoise(vec2 q, float r){
  return fbm(q * 1.3 + vec2(r * 1.7, 0.0)) * 0.6 + fbm(vec2(r * 9.0, 0.0) + q * 0.25) * 0.6;
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y;
  float t = iTime;
  vec3 ro = vec3(0.0, 1.35, -15.0);
  ro.xy = rot(0.02 * sin(t * 0.05)) * ro.xy;
  vec3 fw = normalize(-ro), rt = normalize(cross(vec3(0.05, 1.0, 0.0), fw)), up = cross(fw, rt);
  vec3 vel = normalize(fw * 1.55 + uv.x * rt + uv.y * up);
  vec3 pos = ro;
  vec3 hv = cross(pos, vel); float h2 = dot(hv, hv);
  vec3 col = vec3(0.0); float trans = 1.0; float minR = 100.0;
  int steps = int(mix(90.0, 160.0, iQuality));
  // differential rotation would wind the pattern up forever: cross-fade two time phases
  float P = 60.0;
  float t1 = mod(t, P), t2 = mod(t + 0.5 * P, P);
  float w1 = abs(1.0 - 2.0 * t1 / P); w1 = 1.0 - w1; // triangle 0..1..0
  for (int i = 0; i < 200; i++){
    if (i >= steps) break;
    float r2 = dot(pos, pos), r = sqrt(r2);
    minR = min(minR, r);
    float dt = clamp(0.07 * r, 0.03, 0.9);
    vec3 acc = -1.5 * h2 * pos / (r2 * r2 * r);
    vel += acc * dt;
    vec3 np = pos + vel * dt;
    if (pos.y * np.y < 0.0){
      vec3 hit = mix(pos, np, pos.y / (pos.y - np.y));
      float hr = length(hit.xz);
      if (hr > 2.4 && hr < 11.0){
        float w = 2.2 * pow(hr, -1.5);
        vec2 qa = rot(-t1 * w) * hit.xz, qb = rot(-t2 * w) * hit.xz;
        float n = mix(diskNoise(qb, hr), diskNoise(qa, hr), w1);
        float temp = pow(2.6 / hr, 1.1);
        vec3 dc = mix(vec3(1.0, 0.25, 0.05), vec3(1.0, 0.72, 0.42), sat(temp * 1.2));
        dc = mix(dc, vec3(0.95, 0.95, 1.0), sat(temp - 0.75) * 0.8);
        vec3 dv = normalize(vec3(-hit.z, 0.0, hit.x));
        float beam = pow(1.0 + 0.55 * dot(dv, -normalize(vel)), 3.0);
        float dens = S(2.4, 3.3, hr) * S(11.0, 6.0, hr) * (0.25 + 1.1 * n * n);
        col += trans * dc * dens * beam * (0.3 + 1.3 * temp);
        trans *= 1.0 - sat(dens * 0.9);
      }
    }
    pos = np;
    if (r < 1.0){ trans = 0.0; break; }
    if (r > 45.0) break;
  }
  col += trans * sky(normalize(vel));
  col += vec3(1.0, 0.55, 0.25) * 0.05 * exp(-(minR - 1.5) * 3.0) * trans;
  col = aces(col * 1.15);
  o = vec4(col, 1.0);
}`;

const cyberpunk = /* glsl */ `
// one row of buildings; returns rgb + mask
vec4 buildings(vec2 uv, float depth, float seed, float t){
  float scale = mix(1.4, 6.0, depth);
  float x = uv.x * scale + t * 0.03 / (0.35 + depth) * scale * 0.2 + seed * 13.0;
  float id = floor(x), fx = fract(x);
  float h1 = hash11(id * 1.37 + seed), h2 = hash11(id * 7.11 + seed * 3.1), h3 = hash11(id * 3.3 + seed * 5.7);
  float width = mix(0.55, 0.95, h2);
  float height = (mix(0.08, 0.5, h1 * h1) + 0.08 * h3) * mix(1.0, 0.55, depth) + 0.03;
  float lx = (fx - 0.5) / width;
  float tierCut = step(0.6, h3) * step(height * 0.75, uv.y) * step(0.32, abs(lx));
  float inside = step(abs(lx), 0.5) * step(uv.y, height) * (1.0 - tierCut);
  if (inside < 0.5) return vec4(0.0);
  float wsz = 0.012 * mix(1.6, 0.8, depth) * scale;
  vec2 wp = vec2((lx + 0.5) * width / scale, uv.y);
  vec2 wid = floor(wp / vec2(0.014, 0.018) * vec2(1.0, 1.0) * mix(1.0, 1.6, depth));
  vec2 wf = fract(wp / vec2(0.014, 0.018) * mix(1.0, 1.6, depth));
  float lit = step(0.78, hash12(wid + id * 17.0 + seed)) * step(0.15, wf.x) * step(wf.x, 0.75) * step(0.2, wf.y) * step(wf.y, 0.7);
  float flick = step(0.04, hash12(wid + floor(t * 0.5 + hash12(wid) * 10.0)));
  vec3 wc = mix(vec3(1.0, 0.75, 0.45), vec3(0.45, 0.85, 1.0), step(0.6, hash12(wid * 1.3 + id)));
  wc = mix(wc, vec3(1.0, 0.35, 0.85), step(0.85, hash12(wid * 2.1 + id)));
  vec3 col = vec3(0.025, 0.02, 0.045) + wc * lit * flick * mix(1.2, 0.5, depth);
  // neon sign strip on some buildings
  float sign = step(0.55, h2) * step(abs(lx - 0.3), 0.06) * step(height * 0.35, uv.y) * step(uv.y, height * 0.8);
  vec3 nc = mix(vec3(1.0, 0.1, 0.6), vec3(0.1, 0.9, 1.0), step(0.5, h1));
  col += nc * sign * (0.8 + 0.2 * sin(t * 6.0 + id)) * 1.6;
  // rooftop beacon
  float bcn = S(0.006, 0.0, length(vec2(lx * width / scale, uv.y - height - 0.004))) * step(0.5, h3);
  col += vec3(1.0, 0.1, 0.1) * bcn * (0.5 + 0.5 * step(0.0, sin(t * 3.0 + id))) * 3.0;
  return vec4(col, 1.0);
}
vec3 skyCol(vec2 uv, float t){
  vec3 c = mix(vec3(0.25, 0.04, 0.22), vec3(0.02, 0.01, 0.06), S(-0.05, 0.6, uv.y));
  c += vec3(0.6, 0.1, 0.5) * 0.25 * exp(-max(uv.y, 0.0) * 6.0);
  float cl = fbm(vec2(uv.x * 1.5 + t * 0.01, uv.y * 4.0));
  c += vec3(0.3, 0.08, 0.3) * cl * cl * S(0.0, 0.5, uv.y) * 0.6;
  return c;
}
vec3 city(vec2 uv, float t){
  vec3 col = skyCol(uv, t);
  // distant glow strip
  for (int k = 0; k < 4; k++){
    float depth = 1.0 - float(k) / 3.0; // far -> near
    vec4 b = buildings(uv - vec2(0.0, -0.02 + 0.0 * depth), depth, float(k) * 1.7, t);
    vec3 fogc = mix(vec3(0.35, 0.08, 0.35), vec3(0.08, 0.05, 0.16), 1.0 - depth);
    vec3 bc = mix(b.rgb, fogc, depth * 0.72);
    col = mix(col, bc, b.a);
    col += fogc * 0.06 * (1.0 - depth) * exp(-max(uv.y, 0.0) * 4.0);
  }
  // flying traffic
  for (int i = 0; i < 6; i++){
    float fi = float(i);
    float y = 0.35 + 0.25 * hash11(fi * 3.1);
    float sp = (0.05 + 0.08 * hash11(fi * 7.7)) * (step(0.5, hash11(fi)) * 2.0 - 1.0);
    float x = mod(t * sp + hash11(fi * 1.9) * 4.0, 4.0) - 2.0;
    vec2 d = uv - vec2(x, y);
    float g = 0.00002 / (dot(d, d) + 0.00001);
    float trail = S(0.002, 0.0, abs(d.y)) * S(0.0, -0.12 * sign(sp), d.x * sign(sp) * -1.0) * step(0.0, -d.x * sign(sp));
    col += mix(vec3(1.0, 0.3, 0.2), vec3(0.6, 0.9, 1.0), step(0.0, sp)) * (g + trail * 0.25 * exp(d.x * sign(sp) * 18.0));
  }
  return col;
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - vec2(0.5 * iResolution.x, 0.0)) / iResolution.y;
  uv.y -= 0.28; // horizon line
  float t = iTime;
  vec3 col;
  if (uv.y > 0.0){
    col = city(uv, t);
  } else {
    // wet street: blurred, rippled reflection of the city
    float d = -uv.y;
    vec2 ruv = vec2(uv.x + 0.004 * sin(d * 120.0 + t * 4.0) * S(0.0, 0.2, d), d * 1.4);
    ruv.x += (vnoise(vec2(uv.x * 40.0, d * 200.0 - t * 3.0)) - 0.5) * 0.01;
    col = city(ruv, t) * 0.38 * exp(-d * 1.5);
    col += vec3(0.012, 0.01, 0.02);
    // lane markings
    float persp = 0.02 / (d + 0.02);
    float lane = S(0.004, 0.0, abs(uv.x / (d + 0.02) * 0.02)) * step(0.5, fract(persp * 6.0 + t * 0.6));
    col += vec3(0.35, 0.3, 0.25) * lane * S(0.0, 0.05, d) * 0.4;
  }
  // rain streaks (3 depth layers)
  vec2 ruv = (p / iResolution.y);
  for (int l = 0; l < 3; l++){
    float fl = float(l);
    float sc = 140.0 + fl * 90.0;
    vec2 rp = ruv * vec2(sc, sc * 0.22);
    rp.x += rp.y * 0.15;
    rp.y += t * (2.2 + fl * 0.7);
    vec2 id = floor(rp), f = fract(rp);
    float h = hash12(id + fl * 31.0);
    float drop = step(0.9, h) * S(0.08, 0.0, abs(f.x - 0.5)) * S(0.0, 0.3, f.y) * S(1.0, 0.6, f.y);
    col += vec3(0.55, 0.6, 0.8) * drop * (0.22 - fl * 0.06);
  }
  // haze / glow
  col += vec3(0.55, 0.12, 0.45) * 0.05 * exp(-abs(uv.y) * 8.0);
  vec2 q = p / iResolution.xy;
  col *= 0.65 + 0.35 * vignette(q, 0.25);
  col = aces(col * 1.35);
  o = vec4(col, 1.0);
}`;

const forest = /* glsl */ `
float pineRow(vec2 uv, float density, float hmin, float hmax, float seed){
  float x = uv.x * density;
  float id0 = floor(x);
  float m = 0.0;
  for (int k = -1; k <= 1; k++){
    float id = id0 + float(k);
    float h = hash11(id * 1.31 + seed);
    float cx = (id + 0.5 + (hash11(id * 4.7 + seed) - 0.5) * 0.6) / density;
    float H = mix(hmin, hmax, h);
    float base = 0.0;
    float y = uv.y - base;
    if (y < 0.0 || y > H) { if (y < 0.0) m = 1.0; continue; }
    float rel = y / H;
    float w = (1.0 - rel) * H * 0.22 * (0.75 + 0.25 * abs(fract(rel * mix(7.0, 11.0, h)) * 2.0 - 1.0));
    w = max(w, H * 0.012);
    m = max(m, step(abs(uv.x - cx), w));
  }
  return m;
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - vec2(0.5 * iResolution.x, 0.0)) / iResolution.y;
  float t = iTime;
  vec2 q = p / iResolution.xy;
  // sky
  vec3 col = mix(vec3(0.07, 0.11, 0.2), vec3(0.01, 0.015, 0.04), S(0.2, 1.0, q.y));
  vec2 mp = uv - vec2(0.42, 0.72);
  float md = length(mp);
  col += vec3(0.7, 0.8, 1.0) * S(0.062, 0.058, md) * (0.85 + 0.15 * fbm(mp * 30.0));
  col += vec3(0.35, 0.45, 0.7) * 0.012 / (md * md + 0.01) * 0.25;
  vec2 sg = uv * 120.0; col += starLayer(sg, 0.2, t) * 0.7 * S(0.3, 0.8, q.y);
  // layered forest with drifting fog between layers
  const int L = 5;
  for (int i = 0; i < L; i++){
    float fi = float(i);
    float depth = 1.0 - fi / float(L - 1);     // 1 = far
    float par = mix(0.004, 0.03, 1.0 - depth);
    vec2 lp = uv + vec2(t * par * 0.15, 0.0);
    float ground = mix(0.42, 0.06, 1.0 - depth) + 0.04 * fbm4(vec2(lp.x * 2.0 + fi * 3.0, fi));
    float m = pineRow(vec2(lp.x + fi * 1.73, uv.y - ground), mix(9.0, 3.0, 1.0 - depth), mix(0.08, 0.25, 1.0 - depth), mix(0.18, 0.62, 1.0 - depth), fi * 7.0);
    vec3 layerC = mix(vec3(0.005, 0.012, 0.02), vec3(0.12, 0.17, 0.27), depth * 0.85);
    col = mix(col, layerC, m);
    // fog bank in front of this layer
    float fy = uv.y - ground + 0.02;
    float fn = fbm(vec2(lp.x * 1.6 - t * (0.025 + 0.01 * fi), fy * 3.0 + fi * 2.0 + t * 0.01));
    float fog = S(0.35, 0.85, fn) * exp(-max(fy, 0.0) * mix(6.0, 3.0, depth)) * S(-0.2, 0.05, fy);
    col = mix(col, vec3(0.32, 0.4, 0.55) * mix(0.55, 1.0, depth), fog * mix(0.55, 0.3, depth));
  }
  // low ground mist
  float gm = fbm(vec2(uv.x * 2.0 - t * 0.04, uv.y * 6.0 + t * 0.02));
  col += vec3(0.2, 0.26, 0.38) * gm * S(0.35, 0.0, uv.y) * 0.35;
  // fireflies
  for (int i = 0; i < 18; i++){
    float fi = float(i);
    vec2 c = vec2((hash11(fi * 3.7) - 0.5) * 1.9, 0.04 + 0.28 * hash11(fi * 9.1));
    c += 0.04 * vec2(sin(t * 0.3 + fi * 2.0), cos(t * 0.23 + fi * 3.3));
    float blink = pow(0.5 + 0.5 * sin(t * (0.6 + hash11(fi) * 0.8) + fi * 7.0), 3.0);
    vec2 d = uv - c;
    col += vec3(0.85, 1.0, 0.45) * blink * 0.000045 / (dot(d, d) + 0.00002);
  }
  col *= 0.75 + 0.25 * vignette(q, 0.3);
  col = aces(col * 1.5);
  o = vec4(col, 1.0);
}`;

const purpleWaves = /* glsl */ `
float waveY(float x, float i, float t){
  return 0.5 + 0.08 * sin(x * (1.1 + i * 0.13) + t * (0.25 + i * 0.03) + i * 1.7)
             + 0.05 * sin(x * (2.3 - i * 0.11) - t * (0.18 + i * 0.02) + i * 0.9)
             + 0.025 * sin(x * 4.1 + t * 0.4 + i * 2.3)
             - i * 0.075;
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = p / iResolution.y;
  float ar = iResolution.x / iResolution.y;
  float t = iTime;
  vec3 col = mix(vec3(0.03, 0.01, 0.08), vec3(0.12, 0.03, 0.22), uv.y);
  col += vec3(0.4, 0.1, 0.6) * 0.15 * exp(-length(uv - vec2(ar * 0.7, 0.85)) * 2.0);
  const float N = 9.0;
  for (float i = 0.0; i < N; i++){
    float x = uv.x * 2.2;
    float y = waveY(x, i, t) + 0.1;
    float d = uv.y - y;
    float k = i / (N - 1.0);
    vec3 c1 = mix(vec3(0.55, 0.2, 1.0), vec3(1.0, 0.3, 0.7), k);
    vec3 c2 = mix(vec3(0.12, 0.03, 0.35), vec3(0.3, 0.02, 0.25), k);
    float fill = S(0.002, -0.002, d);
    vec3 band = mix(c1 * 0.85, c2, sat(-d * 3.5));
    band *= 0.55 + 0.45 * S(-0.25, 0.0, d);
    col = mix(col, band, fill * 0.82);
    float edge = exp(-abs(d) * 220.0) * 0.9 + exp(-abs(d) * 28.0) * 0.18;
    col += c1 * edge * (0.6 + 0.4 * sin(x * 3.0 + t * 0.8 + i));
  }
  // drifting sparkles
  vec2 sp = uv * 60.0 + vec2(t * 0.6, -t * 0.2);
  col += starLayer(sp, 0.12, t * 2.0) * vec3(0.9, 0.7, 1.0) * 0.6 * S(0.2, 0.9, uv.y);
  col *= 0.8 + 0.2 * vignette(p / iResolution.xy, 0.2);
  col = aces(col * 1.2);
  o = vec4(col, 1.0);
}`;

const rainGlass = /* glsl */ `
// out-of-focus city at night behind a wet window
vec3 bokeh(vec2 uv, float blur, float t){
  vec3 col = mix(vec3(0.02, 0.025, 0.05), vec3(0.06, 0.04, 0.09), uv.y + 0.5);
  col += vec3(0.25, 0.12, 0.05) * 0.4 * exp(-abs(uv.y + 0.15) * 4.0);
  for (int l = 0; l < 3; l++){
    float fl = float(l);
    float sc = 4.0 + fl * 3.0;
    vec2 g = uv * sc + vec2(fl * 7.3 + t * 0.01 * (fl + 1.0), fl * 3.1);
    vec2 id = floor(g), f = fract(g) - 0.5;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
      vec2 nid = id + vec2(i, j);
      vec3 h = hash32(nid + fl * 19.0);
      if (h.z > 0.55) continue;
      vec2 c = vec2(i, j) + (h.xy - 0.5) * 0.9;
      float r = mix(0.12, 0.38, hash12(nid * 1.7)) * mix(0.35, 1.0, blur);
      float d = length(f - c);
      float disk = S(r, r - mix(0.02, 0.08, blur) - 0.01, d) * (0.6 + 0.4 * S(r * 0.5, r, d));
      vec3 lc = mix(vec3(1.0, 0.62, 0.28), vec3(0.9, 0.3, 0.6), step(0.55, h.x));
      lc = mix(lc, vec3(0.35, 0.65, 1.0), step(0.8, h.y));
      float hband = exp(-abs(uv.y + 0.1 - (h.y - 0.5) * 0.5) * 2.5);
      col += lc * disk * 0.32 * hband * (0.7 + 0.3 * sin(t * 0.5 + h.x * 30.0)) / (1.0 + fl * 0.6);
    }
  }
  return col;
}
// returns xy = normal offset, z = drop mask
vec3 staticDrops(vec2 uv, float t){
  vec2 g = uv * 16.0;
  vec2 id = floor(g), f = fract(g) - 0.5;
  vec3 h = hash32(id);
  vec2 c = (h.xy - 0.5) * 0.5;
  float r = mix(0.1, 0.3, h.z * h.z);
  float life = fract(t * 0.05 + h.x * 7.0);
  r *= S(0.0, 0.05, life) * S(1.0, 0.8, life);
  vec2 d = f - c;
  float m = S(r, r * 0.8, length(d)) * step(0.3, h.y);
  return vec3(d / max(r, 1e-3) * m, m);
}
vec3 slidingDrops(vec2 uv, float t, float scale){
  vec2 g = vec2(uv.x * scale, uv.y * scale * 0.25);
  float colId = floor(g.x);
  float h = hash11(colId * 3.17 + scale);
  float speed = mix(0.15, 0.45, h);
  float y = fract(g.y + t * speed + h * 10.0);
  float x = fract(g.x) - 0.5 + 0.12 * sin(g.y * 9.0 + h * 20.0) * 0.6;
  float isOn = step(0.35, hash11(colId * 1.3 + floor(g.y + t * speed + h * 10.0)));
  // main drop head
  vec2 d = vec2(x, (y - 0.5) * 4.0 * 0.25 * 4.0);
  d.y = (y - 0.82) * 4.0;
  float r = 0.2;
  float head = S(r, r * 0.55, length(d * vec2(1.0, 0.85)));
  // trail of tiny droplets above the head
  float tr = S(0.06, 0.0, abs(x)) * S(0.82, 0.3, y) * step(0.0, 0.82 - y);
  vec2 tg = vec2(x * 10.0, y * 24.0);
  vec2 tf = fract(tg) - 0.5;
  float trailDrops = S(0.22, 0.1, length(tf)) * step(0.4, hash12(floor(tg) + colId)) * S(0.12, 0.0, abs(x)) * step(y, 0.8) * S(0.0, 0.5, y);
  float m = (head + trailDrops * 0.8) * isOn;
  vec2 n = d / r * head + tf * trailDrops * 0.6;
  return vec3(n * isOn, m);
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y;
  float t = iTime;
  vec3 s = staticDrops(uv, t);
  vec3 s2 = staticDrops(uv * 1.7 + 3.3, t * 1.3);
  vec3 a = slidingDrops(uv, t, 5.0);
  vec3 b = slidingDrops(uv + 0.37, t, 8.0);
  float mask = sat(s.z + s2.z * 0.8 + a.z + b.z);
  vec2 n = s.xy + s2.xy * 0.8 + a.xy + b.xy;
  vec2 off = n * 0.06;
  vec3 back = bokeh(uv, 1.0, t);
  vec3 seen = bokeh(uv - off * 2.5 + vec2(0.0, 0.02), 0.35, t);
  // fogged glass: slightly brighter & desaturated where there is no water
  vec3 fogged = mix(back, vec3(luma(back)) * vec3(0.9, 0.95, 1.05) + 0.015, 0.25);
  vec3 col = mix(fogged, seen * 1.15, mask);
  // rim highlight on drops
  float ln = length(n);
  col *= 1.0 - 0.55 * mask * S(0.55, 1.0, ln);
  col += vec3(0.85, 0.9, 1.0) * 0.35 * mask * S(0.35, 0.0, length(n - vec2(-0.35, 0.4)));
  col = aces(col * 1.6);
  o = vec4(col, 1.0);
}`;

const ocean = /* glsl */ `
float waveH(vec2 p, float t, int oct){
  float h = 0.0, a = 0.55, f = 0.16;
  vec2 dir = vec2(1.0, 0.25);
  mat2 m = mat2(0.82, 0.57, -0.57, 0.82);
  for (int i = 0; i < 9; i++){
    if (i >= oct) break;
    float ph = dot(normalize(dir), p) * f + t * sqrt(f) * 1.6;
    float w = sin(ph + vnoise(p * f * 0.5) * 2.0);
    w = 1.0 - abs(w);            // sharp crests
    h += a * (w * w - 0.5);
    dir = m * dir; f *= 1.9; a *= 0.48;
  }
  return h;
}
vec3 skyC(vec3 rd, vec3 sun){
  float y = max(rd.y, 0.0);
  vec3 c = mix(vec3(0.98, 0.55, 0.3), vec3(0.18, 0.3, 0.55), pow(y, 0.45));
  c = mix(c, vec3(0.05, 0.1, 0.25), S(0.3, 1.0, y));
  float sd = max(dot(rd, sun), 0.0);
  c += vec3(1.0, 0.6, 0.3) * pow(sd, 8.0) * 0.6 + vec3(1.0, 0.9, 0.7) * pow(sd, 600.0) * 6.0;
  vec2 cp = rd.xz / max(rd.y, 0.04) * 0.6;
  float cl = fbm(cp + vec2(iTime * 0.01, 0.0));
  float cm = S(0.5, 0.85, cl) * S(0.0, 0.15, rd.y);
  c = mix(c, mix(vec3(0.95, 0.55, 0.45), vec3(0.4, 0.3, 0.45), pow(y, 0.3)) * (0.7 + 0.5 * pow(sd, 4.0)), cm * 0.75);
  return c;
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y;
  float t = iTime * 0.9;
  vec3 ro = vec3(0.0, 3.2, t * 1.5);
  vec3 rd = normalize(vec3(uv.x, uv.y - 0.12, 1.4));
  vec3 sun = normalize(vec3(0.2, 0.08, 1.0));
  vec3 col;
  if (rd.y > 0.0) {
    col = skyC(rd, sun);
  } else {
    // ray / heightfield intersection
    float tn = 0.0, tf = (ro.y + 1.0) / -rd.y;
    float tm = tn;
    float hx = ro.y - waveH(ro.xz, t, 4);
    int steps = int(mix(24.0, 48.0, iQuality));
    float d = 0.0;
    for (int i = 0; i < 64; i++){
      if (i >= steps) break;
      vec3 pp = ro + rd * tm;
      float hh = pp.y - waveH(pp.xz, t, 4);
      if (hh < 0.0) { tf = tm; break; }
      tn = tm;
      tm += max(hh * 0.8, 0.02 + tm * 0.01);
      if (tm > 300.0) break;
    }
    for (int i = 0; i < 6; i++){ float mid = 0.5 * (tn + tf); vec3 pp = ro + rd * mid; if (pp.y - waveH(pp.xz, t, 4) < 0.0) tf = mid; else tn = mid; }
    float dist = 0.5 * (tn + tf);
    vec3 pos = ro + rd * dist;
    float e = 0.01 + dist * 0.0015;
    int oct = dist < 40.0 ? 8 : 5;
    float h0 = waveH(pos.xz, t, oct);
    vec3 nor = normalize(vec3(h0 - waveH(pos.xz + vec2(e, 0.0), t, oct), e, h0 - waveH(pos.xz + vec2(0.0, e), t, oct)));
    nor = normalize(mix(nor, vec3(0.0, 1.0, 0.0), S(30.0, 200.0, dist)));
    float fres = pow(1.0 - max(dot(nor, -rd), 0.0), 4.0) * 0.85 + 0.04;
    vec3 refl = skyC(reflect(rd, nor), sun);
    vec3 water = vec3(0.02, 0.08, 0.12) + vec3(0.05, 0.22, 0.25) * sat(h0 + 0.4) * 0.6;
    water += vec3(0.6, 0.35, 0.2) * 0.12 * max(dot(nor, sun), 0.0);
    col = mix(water, refl, fres);
    col += vec3(1.0, 0.85, 0.6) * pow(max(dot(reflect(rd, nor), sun), 0.0), 220.0) * 4.0;
    // foam on crests
    col += vec3(0.8, 0.8, 0.85) * S(0.25, 0.42, h0) * 0.25 * S(60.0, 5.0, dist);
    col = mix(col, skyC(vec3(rd.x, 0.001, rd.z), sun), S(20.0, 260.0, dist));
  }
  col = aces(col * 1.1);
  o = vec4(col, 1.0);
}`;

const sakuraStreet = /* glsl */ `
vec3 skyTw(vec2 uv){
  vec3 c = mix(vec3(1.0, 0.62, 0.45), vec3(0.45, 0.28, 0.55), S(0.0, 0.35, uv.y));
  c = mix(c, vec3(0.1, 0.1, 0.25), S(0.3, 0.75, uv.y));
  return c;
}
float petal(vec2 p, float a){
  p = rot(a) * p;
  p.x *= 1.0 + 0.6 * abs(sin(a * 1.7));
  float d = length(p * vec2(1.0, 1.7)) - 1.0;
  return S(0.15, -0.1, d);
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y;
  float t = iTime;
  vec2 vp = vec2(0.0, -0.02);
  float camH = 1.6, W = 3.2, walk = t * 0.6;
  vec3 col = skyTw(uv - vp);
  // pagoda / mountain silhouette at the end of the street
  float mtn = vp.y + 0.04 + 0.05 * fbm4(vec2(uv.x * 3.0, 1.0));
  col = mix(col, vec3(0.32, 0.2, 0.38), step(uv.y, mtn) * 0.7);
  float pg = 0.0;
  for (int i = 0; i < 4; i++){
    float fi = float(i);
    float yb = vp.y + 0.03 + fi * 0.035;
    pg = max(pg, step(abs(uv.x - 0.0), 0.07 - fi * 0.012 + (uv.y - yb) * 0.6) * step(yb, uv.y) * step(uv.y, yb + 0.02));
  }
  pg = max(pg, step(abs(uv.x), 0.004) * step(uv.y, vp.y + 0.2) * step(vp.y, uv.y));
  col = mix(col, vec3(0.18, 0.1, 0.22), pg);
  vec2 d = uv - vp;
  float side = sign(d.x);
  // walls of houses (planes x = +-W)
  float zw = W / max(abs(d.x), 1e-4);
  float yw = d.y * zw + camH;
  float zf = camH / max(-d.y, 1e-4);           // floor depth
  if (d.y < 0.0 && zf < zw) {
    // street floor (wet stone)
    vec2 fp = vec2(d.x * zf, zf + walk);
    float tiles = S(0.03, 0.0, abs(fract(fp.y * 0.8) - 0.5) - 0.47) + S(0.03, 0.0, abs(fract(fp.x * 0.8) - 0.5) - 0.47);
    col = mix(vec3(0.09, 0.07, 0.1), vec3(0.15, 0.11, 0.14), vnoise(fp * 3.0));
    col *= 1.0 - 0.3 * tiles;
    col = mix(col, skyTw(vec2(uv.x, -d.y) * 0.5) * 0.5, 0.35);
    col = mix(col, vec3(0.55, 0.38, 0.5), S(8.0, 40.0, zf));
  } else if (zw < 60.0 && yw < 3.8 + 1.2 * hash11(floor((zw + walk) / 4.0) + side * 9.0)) {
    // house facades with paper windows
    float zz = zw + walk;
    float seg = floor(zz / 4.0);
    float fz = fract(zz / 4.0);
    float roofH = 3.8 + 1.2 * hash11(seg + side * 9.0);
    vec3 wood = mix(vec3(0.12, 0.06, 0.06), vec3(0.2, 0.1, 0.08), hash11(seg * 3.0 + side));
    col = wood * (0.7 + 0.3 * vnoise(vec2(zz * 4.0, yw * 2.0)));
    float win = step(0.15, fz) * step(fz, 0.85) * step(0.9, yw) * step(yw, 2.2);
    float lat = step(0.92, fract(zz * 2.0)) + step(0.9, fract(yw * 3.0));
    float on = step(0.3, hash11(seg * 5.1 + side * 2.0));
    vec3 paper = vec3(1.0, 0.72, 0.4) * (0.9 + 0.1 * sin(t * 2.0 + seg));
    col = mix(col, paper * on * (1.0 - 0.6 * sat(lat)) + col * (1.0 - on), win);
    // roof overhang band
    col *= 1.0 - 0.5 * S(roofH - 0.4, roofH - 0.3, yw);
    col *= 1.0 - 0.25 * step(fz, 0.04);
    col = mix(col, vec3(0.5, 0.33, 0.45), S(10.0, 55.0, zw));
  }
  // lanterns hanging along both sides
  for (int i = 0; i < 14; i++){
    float fi = float(i);
    for (int s2 = 0; s2 < 2; s2++){
      float sd = float(s2) * 2.0 - 1.0;
      float lz = fi * 4.0 + 2.0 - mod(walk, 4.0);
      if (lz < 0.6) lz += 56.0;
      vec2 sp = vp + vec2(sd * (W - 0.4), 3.0 - camH) / lz;
      float r = 0.22 / lz;
      vec2 q = uv - sp;
      float body = S(r, r * 0.85, length(q * vec2(1.0, 0.8)));
      float sw = 0.6 + 0.4 * sin(t * 3.0 + fi * 1.3 + sd);
      vec3 lc = vec3(1.0, 0.25, 0.12);
      col = mix(col, lc * (1.2 + 0.4 * sw), body * S(60.0, 30.0, lz));
      col += vec3(1.0, 0.45, 0.2) * 0.012 * r / (dot(q, q) + r * r * 0.5) * S(60.0, 20.0, lz) * 0.12 * sw;
      // string
      col = mix(col, vec3(0.05), S(0.0015, 0.0, abs(q.x)) * step(0.0, q.y) * step(q.y, 0.5 / lz) * S(60.0, 30.0, lz));
    }
  }
  // sakura canopies framing the top corners
  for (int s3 = 0; s3 < 2; s3++){
    float sd = float(s3) * 2.0 - 1.0;
    vec2 cp = (uv - vec2(sd * 0.95, 0.5)) * vec2(1.0, 1.4);
    float n = fbm(uv * 6.0 + sd * 3.0 + vec2(0.0, t * 0.02));
    float canopy = S(0.62, 0.55, length(cp) - n * 0.35);
    vec3 pink = mix(vec3(0.98, 0.55, 0.7), vec3(1.0, 0.82, 0.88), fbm(uv * 25.0 + sd));
    pink *= 0.65 + 0.45 * n;
    col = mix(col, pink, canopy);
    float trunk = S(0.012, 0.0, abs(uv.x - sd * (0.8 + 0.06 * sin(uv.y * 5.0)) ) - 0.012) * step(uv.y, 0.3);
    col = mix(col, vec3(0.08, 0.04, 0.05), trunk * (1.0 - canopy));
  }
  // falling petals (3 parallax layers)
  for (int l = 0; l < 3; l++){
    float fl = float(l);
    float sc = 6.0 + fl * 5.0;
    vec2 pp = uv * sc;
    pp += vec2(t * (0.35 + fl * 0.1), t * (0.55 + fl * 0.15));
    vec2 id = floor(pp), f = fract(pp) - 0.5;
    vec3 h = hash32(id + fl * 13.0);
    if (h.z < 0.55){
      vec2 c = (h.xy - 0.5) * 0.6 + 0.12 * vec2(sin(t * (1.0 + h.x) + h.y * 9.0), cos(t * 0.8 + h.x * 7.0));
      float a = t * (1.0 + h.y * 2.0) + h.x * 6.28;
      float pm = petal((f - c) * (14.0 - fl * 3.0), a);
      vec3 pc = mix(vec3(1.0, 0.7, 0.8), vec3(1.0, 0.88, 0.92), h.y);
      col = mix(col, pc, pm * (0.65 + fl * 0.15));
    }
  }
  col *= 0.75 + 0.25 * vignette(p / iResolution.xy, 0.25);
  col = aces(col * 1.1);
  o = vec4(col, 1.0);
}`;

const embers = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - vec2(0.5 * iResolution.x, 0.0)) / iResolution.y;
  float t = iTime;
  vec3 col = vec3(0.0);
  // heat glow at the bottom
  float fl = fbm(vec2(uv.x * 3.0, uv.y * 2.0 - t * 0.6));
  col += vec3(1.0, 0.25, 0.03) * 0.5 * exp(-uv.y * 4.0) * (0.4 + 0.8 * fl);
  col += vec3(1.0, 0.5, 0.1) * 0.25 * exp(-uv.y * 12.0) * fl;
  for (int l = 0; l < 5; l++){
    float fl2 = float(l);
    float sc = mix(7.0, 22.0, fl2 / 4.0);
    float sp = mix(0.32, 0.12, fl2 / 4.0);
    vec2 g = uv * sc;
    // turbulent drift
    g.x += 0.6 * gnoise(vec2(uv.x * 2.0 + fl2, uv.y * 1.5 - t * 0.2)) * (1.0 + fl2 * 0.2);
    g.y -= t * sp * sc;
    vec2 id = floor(g), f = fract(g) - 0.5;
    vec3 h = hash32(id + fl2 * 27.0);
    if (h.z < 0.45){
      vec2 c = (h.xy - 0.5) * 0.7;
      vec2 d = f - c;
      float life = fract(h.x * 5.0 + t * 0.1);
      float flick = 0.6 + 0.4 * sin(t * (5.0 + h.y * 10.0) + h.x * 50.0);
      float size = mix(0.035, 0.085, h.y) * mix(1.25, 0.6, fl2 / 4.0);
      float core = S(size, 0.0, length(d * vec2(1.0, 0.6)));
      float glow = 0.004 / (dot(d, d) + 0.004) * 0.18;
      float heightFade = exp(-uv.y * (1.1 + fl2 * 0.25));
      vec3 ec = mix(vec3(1.0, 0.25, 0.02), vec3(1.0, 0.75, 0.3), h.y);
      col += ec * (core * 1.8 + glow) * flick * heightFade * mix(1.0, 0.35, fl2 / 4.0);
    }
  }
  // soft bokeh embers in the foreground
  for (int i = 0; i < 10; i++){
    float fi = float(i);
    float x = (hash11(fi * 3.3) - 0.5) * 1.8 + 0.1 * sin(t * 0.3 + fi);
    float y = fract(hash11(fi * 7.1) - t * (0.03 + 0.02 * hash11(fi))) * 1.3 - 0.1;
    vec2 d = uv - vec2(x, y);
    float r = 0.03 + 0.03 * hash11(fi * 1.1);
    col += vec3(1.0, 0.4, 0.1) * S(r, r * 0.6, length(d)) * 0.12 * exp(-y * 1.5);
  }
  col = aces(col * 1.4);
  o = vec4(col, 1.0);
}`;

const galaxy = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y;
  float t = iTime;
  vec3 col = vec3(0.0);
  // background stars
  vec2 bg = uv * 90.0; col += starLayer(bg, 0.25, t) * starColor(floor(bg)) * 0.7;
  bg = uv * 210.0 + 5.0; col += starLayer(bg, 0.3, t) * 0.4;
  // galaxy plane (inclined disc)
  vec2 q = rot(-0.45) * uv;
  q.y /= 0.52;
  q *= 1.15;
  float r = length(q);
  float a = atan(q.y, q.x);
  float pat = t * 0.025;                 // rigid pattern speed of the arms
  float arm = a - pat - log(r + 0.02) * 2.6;
  float arms = pow(0.5 + 0.5 * cos(2.0 * arm), 3.0);
  float n = fbm(q * 6.0 + vec2(cos(arm), sin(arm)) * 0.3);
  float disc = exp(-r * 3.2);
  float dens = disc * (0.25 + 1.4 * arms * (0.6 + 0.6 * n));
  vec3 armC = mix(vec3(0.45, 0.6, 1.0), vec3(0.9, 0.85, 1.0), n);
  col += armC * dens * 1.2;
  // dust lanes on the inner edge of the arms
  float lane = pow(0.5 + 0.5 * cos(2.0 * (arm + 0.35)), 8.0) * S(0.05, 0.25, r) * exp(-r * 2.0);
  col *= 1.0 - 0.75 * lane * (0.5 + 0.5 * fbm(q * 14.0));
  // HII regions (pink knots) along the arms
  float knots = S(0.72, 0.95, fbm(q * 18.0 + 4.0)) * arms * disc;
  col += vec3(1.0, 0.35, 0.6) * knots * 2.5;
  // bulge
  col += vec3(1.0, 0.85, 0.6) * (exp(-r * 18.0) * 2.2 + exp(-r * 6.0) * 0.45);
  // individual stars orbiting with differential rotation (rings of cells)
  float rings = 60.0;
  float ri = floor(r * rings);
  float rr = (ri + 0.5) / rings;
  float omega = 0.35 / (0.15 + rr);       // faster near the centre
  float cells = max(6.0, floor(rr * 140.0));
  float aa = (a + t * omega * 0.12) / TAU * cells;
  vec2 cid = vec2(ri, floor(aa));
  vec2 cf = vec2(fract(r * rings), fract(aa)) - 0.5;
  vec3 h = hash32(cid);
  float sd = length((cf - (h.xy - 0.5) * 0.6) * vec2(1.0, rr * TAU * rings / cells));
  float star = S(0.18, 0.0, sd) * step(h.z, 0.55) * exp(-r * 2.2) * (0.6 + 0.4 * arms);
  col += mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.9, 0.75), h.x) * star * 1.6;
  col = aces(col * 1.1);
  o = vec4(col, 1.0);
}`;

export const LIVE_SHADERS: Record<string, string> = {
  'lv-starfield': starfield,
  'lv-blackhole': blackhole,
  'lv-cyberpunk': cyberpunk,
  'lv-forest': forest,
  'lv-waves': purpleWaves,
  'lv-rainglass': rainGlass,
  'lv-ocean': ocean,
  'lv-sakura': sakuraStreet,
  'lv-embers': embers,
  'lv-galaxy': galaxy,
};
