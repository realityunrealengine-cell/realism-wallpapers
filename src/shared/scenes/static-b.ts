// Static wallpapers, part B: cars, abstract, minimalism.

// ------------------------------------------------------------------ cars
const neonCar = /* glsl */ `
float carBack(vec2 p){
  // sports car seen from behind
  float body = sdBox(p - vec2(0.0, 0.06), vec2(0.2, 0.045)) - 0.02;
  float cabin = sdTri(p, vec2(-0.13, 0.12), vec2(0.13, 0.12), vec2(0.0, 0.2));
  cabin = max(sdBox(p - vec2(0.0, 0.15), vec2(0.12, 0.035)) - 0.015, p.y - 0.19);
  float d = smin(body, cabin, 0.03);
  float wheels = min(sdBox(p - vec2(-0.17, 0.0), vec2(0.035, 0.035)), sdBox(p - vec2(0.17, 0.0), vec2(0.035, 0.035))) - 0.008;
  return min(d, wheels);
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - vec2(0.5 * iResolution.x, 0.0)) / iResolution.y;
  float hz = 0.45;
  vec3 col;
  if (uv.y > hz){
    float y = uv.y - hz;
    col = mix(vec3(1.0, 0.35, 0.5), vec3(0.1, 0.02, 0.22), S(0.0, 0.45, y));
    vec2 sd = uv - vec2(0.0, hz + 0.1);
    float cut = step(fract(sd.y * 25.0), S(0.05, -0.1, sd.y) * 0.6);
    col = mix(col, mix(vec3(1.0, 0.3, 0.5), vec3(1.0, 0.85, 0.35), S(-0.1, 0.15, sd.y)), S(0.17, 0.168, length(sd)) * (1.0 - cut));
    col += vec3(1.0, 0.3, 0.6) * 0.25 * exp(-max(length(sd) - 0.17, 0.0) * 6.0);
    vec2 sg = uv * 150.0; col += starLayer(sg, 0.25, 0.0) * S(0.15, 0.4, y);
    // palm silhouettes
    for (int i = 0; i < 2; i++){
      float sgn = float(i) * 2.0 - 1.0;
      vec2 tp = uv - vec2(sgn * 0.62, hz);
      float trunk = step(abs(tp.x + sgn * tp.y * tp.y * 0.6), 0.007) * step(tp.y, 0.3);
      float leaves = 0.0;
      for (int k = 0; k < 7; k++){
        float a = float(k) / 7.0 * TAU;
        vec2 dir = normalize(vec2(cos(a), sin(a) * 0.45 + 0.15));
        vec2 lp = tp - vec2(-sgn * 0.054, 0.3);
        float al = dot(lp, dir);
        float ac = abs(dot(lp + vec2(0.0, al * al * 2.0), vec2(-dir.y, dir.x)));
        leaves = max(leaves, step(ac, 0.012 * (1.0 - al / 0.16)) * step(0.0, al) * step(al, 0.16));
      }
      col = mix(col, vec3(0.05, 0.0, 0.08), max(trunk, leaves));
    }
  } else {
    float d = hz - uv.y;
    float z = 0.2 / d;
    float lanes = abs(uv.x) * z;
    col = vec3(0.04, 0.0, 0.08);
    float edge = S(0.05, 0.0, abs(lanes - 1.2) - 0.02);
    float mid = S(0.04, 0.0, abs(lanes - 0.0) - 0.01) * step(0.5, fract(z * 0.8));
    float grid = S(0.03, 0.0, abs(fract(z * 0.5) - 0.5) - 0.47) * step(lanes, 3.0);
    col += vec3(1.0, 0.2, 0.8) * (edge * 1.2 + grid * 0.25) * S(0.0, 0.08, d);
    col += vec3(1.0, 0.9, 0.5) * mid * 0.6;
    col += vec3(1.0, 0.3, 0.55) * 0.3 * exp(-d * 10.0) * exp(-abs(uv.x) * 3.0);
  }
  // car
  vec2 cp = (uv - vec2(0.0, 0.12)) * 1.0;
  float cd = carBack(cp);
  if (cd < 0.0){
    col = mix(vec3(0.02, 0.01, 0.04), vec3(0.15, 0.05, 0.2), S(0.0, 0.2, cp.y));
    col += vec3(1.0, 0.4, 0.7) * S(0.004, 0.0, abs(cd + 0.003)) * step(0.1, cp.y) * 0.6;
    // rear window reflecting the sun
    float win = max(sdBox(cp - vec2(0.0, 0.15), vec2(0.1, 0.025)) - 0.01, cp.y - 0.18);
    col = mix(col, mix(vec3(0.4, 0.1, 0.4), vec3(1.0, 0.6, 0.4), S(0.13, 0.18, cp.y)), S(0.002, -0.002, win) * 0.8);
  }
  // tail light bar + glow
  vec2 tl = cp - vec2(0.0, 0.085);
  float bar = sdBox(tl, vec2(0.19, 0.006));
  col += vec3(1.0, 0.05, 0.1) * (S(0.003, 0.0, bar) * 2.0 + 0.0012 / (bar * bar + 0.0012) * 0.4 * step(0.0, bar));
  col += vec3(1.0, 0.1, 0.2) * 0.15 * exp(-abs(uv.x) * 3.0) * exp(-(0.12 - uv.y) * 8.0) * step(uv.y, 0.12);
  col = aces(col * 1.2);
  o = vec4(col, 1.0);
}`;

const lightTrails = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - vec2(0.5 * iResolution.x, 0.0)) / iResolution.y;
  float hz = 0.55;
  vec3 col = mix(vec3(0.12, 0.08, 0.15), vec3(0.01, 0.015, 0.05), S(hz - 0.1, 1.0, uv.y));
  // city glow on the horizon
  col += vec3(1.0, 0.45, 0.2) * 0.35 * exp(-abs(uv.y - hz) * 9.0);
  float sky = S(0.45, 0.6, fbm(vec2(uv.x * 3.0, uv.y * 6.0))) * step(hz, uv.y);
  col += vec3(0.25, 0.15, 0.2) * sky * 0.3;
  // skyline silhouette
  float bx = uv.x * 30.0; float bid = floor(bx);
  float bh = hz + 0.02 + 0.07 * pow(hash11(bid), 3.0);
  float bm = step(uv.y, bh) * step(hz - 0.02, uv.y);
  col = mix(col, vec3(0.03, 0.025, 0.05) + vec3(1.0, 0.7, 0.4) * step(0.8, hash12(floor(uv * vec2(160.0, 300.0)))) * 0.5, bm);
  if (uv.y < hz){
    float d = hz - uv.y;
    float t = d / hz;                              // 0 horizon .. 1 bottom
    float cx = 0.35 * sin(t * 2.6 + 0.4) * t;      // road bends
    float w = 0.02 + t * 0.95;                     // road half-width
    float rx = (uv.x - cx) / w;
    col = mix(vec3(0.03, 0.03, 0.045), vec3(0.06, 0.05, 0.06), t);
    // light streaks per lane
    for (int i = 0; i < 6; i++){
      float fi = float(i);
      float lane = -0.82 + fi * 0.33;
      float dd = abs(rx - lane) * w;
      float thick = 0.0015 + t * 0.006;
      vec3 lc = fi < 3.0 ? mix(vec3(1.0, 0.95, 0.85), vec3(1.0, 0.8, 0.45), fi / 2.0) : mix(vec3(1.0, 0.1, 0.05), vec3(1.0, 0.3, 0.1), (fi - 3.0) / 2.0);
      float gap = 0.7 + 0.3 * step(0.15, fract(t * (3.0 + fi) + fi * 0.37));
      col += lc * (S(thick, 0.0, dd) * 1.6 + thick * 1.5 / (dd + thick * 2.0) * 0.18) * gap;
    }
    // road edges & street lights reflections
    col += vec3(1.0, 0.6, 0.25) * 0.08 * exp(-abs(abs(rx) - 1.05) * 20.0);
  }
  // street lamps along the road
  for (int i = 0; i < 12; i++){
    float fi = float(i);
    float t = pow((fi + 1.0) / 12.0, 1.6);
    float cx = 0.35 * sin(t * 2.6 + 0.4) * t;
    float w = 0.02 + t * 0.95;
    for (int s = 0; s < 2; s++){
      float sg = float(s) * 2.0 - 1.0;
      vec2 lp = vec2(cx + sg * w * 1.15, hz - t * hz + 0.06 + t * 0.35);
      vec2 dd = uv - lp;
      float r = 0.002 + t * 0.006;
      col += vec3(1.0, 0.65, 0.3) * (r * r * 2.0 / (dot(dd, dd) + r * r) * 0.5);
    }
  }
  col = aces(col * 1.1);
  o = vec4(col, 1.0);
}`;

const studioCar = /* glsl */ `
float topLine(float x){
  // side profile of a sleek coupe (front at +x)
  float hood = mix(0.17, 0.2, S(0.85, 0.35, x));
  float roof = 0.33 - 0.25 * pow(abs(x + 0.08) / 0.42, 2.2);
  float trunk = 0.21 + 0.02 * S(-0.7, -0.9, x);
  float y = max(hood, roof);
  y = max(y, trunk * step(x, -0.45));
  y = mix(y, 0.12, S(0.86, 0.97, x));
  y = mix(y, 0.14, S(-0.86, -0.97, x));
  return y;
}
float carSDF(vec2 p){
  float top = topLine(p.x);
  float bottom = 0.06 + 0.02 * S(0.7, 0.98, abs(p.x));
  float inside = max(p.y - top, bottom - p.y);
  inside = max(inside, abs(p.x) - 0.98);
  float arch1 = length(p - vec2(0.62, 0.07)) - 0.115;
  float arch2 = length(p - vec2(-0.6, 0.07)) - 0.115;
  inside = max(inside, -min(arch1, arch2));
  return inside;
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - vec2(0.5 * iResolution.x, 0.0)) / iResolution.y;
  float floorY = 0.28;
  vec3 col = mix(vec3(0.07, 0.07, 0.09), vec3(0.01), S(0.3, 1.0, uv.y));
  col += vec3(0.35, 0.3, 0.5) * 0.25 * exp(-length((uv - vec2(0.0, 0.45)) * vec2(0.6, 1.5)) * 2.5);
  vec2 cp = (uv - vec2(0.0, floorY)) / 0.78;
  vec2 rp = vec2(cp.x, -cp.y);                   // reflection
  float d = carSDF(cp);
  float dr = carSDF(rp);
  if (uv.y < floorY){
    col = vec3(0.025, 0.025, 0.03) + vec3(0.2, 0.2, 0.3) * 0.15 * exp(-abs(uv.x) * 1.5);
    if (dr < 0.0) col = mix(col, vec3(0.04, 0.035, 0.05), 0.8);
    float rimR = S(0.01, 0.0, abs(dr)) * S(0.15, 0.3, -rp.y);
    col += vec3(0.6, 0.65, 0.9) * rimR * 0.15 * exp(-(floorY - uv.y) * 10.0);
    col *= 1.0 - 0.6 * exp(-abs(uv.y - floorY) * 60.0) * step(abs(cp.x), 1.0);
  }
  if (d < 0.0){
    vec3 paint = vec3(0.09, 0.02, 0.15);
    float y = cp.y;
    paint += vec3(0.5, 0.3, 0.8) * 0.4 * S(0.1, 0.25, y) * (0.5 + 0.5 * sin(cp.x * 3.0 + 1.0));
    // windows
    float glass = step(0.215, y) * step(y, topLine(cp.x) - 0.015) * step(-0.48, cp.x) * step(cp.x, 0.33);
    paint = mix(paint, mix(vec3(0.02, 0.02, 0.04), vec3(0.3, 0.32, 0.45), S(0.22, 0.32, y) * (0.5 + 0.5 * cp.x)), glass);
    // reflection band of the softbox across the body
    paint += vec3(0.8, 0.85, 1.0) * S(0.012, 0.0, abs(y - topLine(cp.x) + 0.02)) * 0.7;
    paint += vec3(0.7, 0.6, 1.0) * S(0.02, 0.0, abs(y - 0.165)) * 0.25;
    // door line & side intake
    paint *= 1.0 - 0.6 * S(0.004, 0.0, abs(cp.x - 0.05)) * step(0.08, y) * step(y, 0.21);
    paint *= 1.0 - 0.5 * S(0.004, 0.0, sdBox(cp - vec2(-0.32, 0.12), vec2(0.08, 0.018)));
    col = paint;
  }
  // rim light along the silhouette
  col += vec3(0.75, 0.7, 1.0) * S(0.006, 0.0, abs(d)) * step(0.12, cp.y) * 0.9;
  // wheels
  for (int i = 0; i < 2; i++){
    vec2 wc = vec2(i == 0 ? 0.62 : -0.6, 0.07);
    vec2 wp = cp - wc;
    float r = length(wp);
    if (r < 0.1){
      float a = atan(wp.y, wp.x);
      vec3 tyre = vec3(0.02);
      float rim = step(r, 0.07);
      float spokes = S(0.25, 0.0, abs(sin(a * 5.0))) * step(0.02, r);
      vec3 rc = mix(vec3(0.08), vec3(0.55, 0.55, 0.6), spokes * 0.8 + S(0.07, 0.065, r) * S(0.06, 0.068, r));
      col = mix(tyre, rc, rim);
      col += vec3(0.6) * S(0.003, 0.0, abs(r - 0.069)) * step(0.0, wp.y) * 0.5;
    }
  }
  // headlight
  vec2 hl = cp - vec2(0.9, 0.165);
  col += vec3(0.8, 0.9, 1.0) * (S(0.02, 0.0, sdBox(hl, vec2(0.05, 0.006))) * 1.5 + 0.0004 / (dot(hl, hl) + 0.0004) * 0.15);
  col += vec3(1.0, 0.1, 0.15) * S(0.012, 0.0, sdBox(cp - vec2(-0.95, 0.175), vec2(0.025, 0.005))) * 1.5;
  col = aces(col * 1.3);
  o = vec4(col, 1.0);
}`;

const raceSunset = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - vec2(0.5 * iResolution.x, 0.0)) / iResolution.y;
  float hz = 0.5;
  vec3 col;
  if (uv.y > hz){
    float y = uv.y - hz;
    col = mix(vec3(1.0, 0.55, 0.2), vec3(0.4, 0.25, 0.45), S(0.0, 0.3, y));
    col = mix(col, vec3(0.1, 0.12, 0.3), S(0.25, 0.5, y));
    vec2 sd = uv - vec2(-0.25, hz + 0.05);
    col += vec3(1.0, 0.7, 0.3) * (0.5 * exp(-length(sd) * 6.0));
    col = mix(col, vec3(1.0, 0.92, 0.7), S(0.05, 0.048, length(sd)));
    float cl = fbm(vec2(uv.x * 2.0, y * 10.0));
    col = mix(col, vec3(0.9, 0.45, 0.35), S(0.55, 0.75, cl) * S(0.05, 0.15, y) * 0.7);
    // grandstands
    float gs = step(abs(uv.x - 0.55), 0.35) * step(uv.y, hz + 0.05 - abs(uv.x - 0.55) * 0.05);
    col = mix(col, vec3(0.12, 0.08, 0.12) + vec3(1.0, 0.8, 0.5) * step(0.85, hash12(floor(uv * vec2(400.0, 180.0)))) * 0.35, gs);
    float tower = step(abs(uv.x + 0.75), 0.012) * step(uv.y, hz + 0.18);
    col = mix(col, vec3(0.08, 0.06, 0.1), tower);
  } else {
    float d = hz - uv.y;
    float z = 0.25 / d;
    float rx = uv.x * z;
    col = mix(vec3(0.18, 0.15, 0.17), vec3(0.08, 0.075, 0.09), S(0.0, 0.4, d));
    // motion-blurred asphalt
    col *= 0.85 + 0.25 * fbm(vec2(rx * 6.0, z * 0.2));
    col += vec3(1.0, 0.6, 0.3) * 0.18 * exp(-abs(uv.x + 0.25) * 4.0) * exp(-d * 4.0);
    // kerbs
    float kerb = S(0.02, 0.0, abs(abs(rx) - 1.3) - 0.12);
    vec3 kc = mix(vec3(0.85, 0.1, 0.1), vec3(0.95), step(0.5, fract(z * 0.6)));
    col = mix(col, kc * 0.85, kerb);
    col = mix(col, vec3(0.15, 0.3, 0.12) * 0.6, step(1.42, abs(rx)));
    float line = S(0.03, 0.0, abs(rx) - 0.015) * step(0.5, fract(z * 0.3));
    col += vec3(0.9) * line * 0.5 * S(0.0, 0.05, d);
    // heat haze shimmer near the horizon
    col += vec3(1.0, 0.7, 0.4) * 0.15 * exp(-d * 30.0);
  }
  col = aces(col * 1.1);
  o = vec4(col, 1.0);
}`;

const speedTunnel = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y;
  uv.y *= 1.15;
  float r = length(uv), a = atan(uv.y, uv.x);
  float z = 0.35 / max(r, 0.001);
  vec3 col = vec3(0.0);
  // tunnel segments
  float seg = a / TAU * 16.0;
  float sid = floor(seg);
  float panel = S(0.0, 0.06, fract(seg)) * S(1.0, 0.94, fract(seg));
  col += vec3(0.05, 0.04, 0.1) * panel * S(0.05, 0.6, r);
  // light strips stretched by speed
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    float s2 = a / TAU * (24.0 + fi * 12.0) + fi * 0.3;
    float strip = S(0.12, 0.0, abs(fract(s2) - 0.5) - 0.38);
    float onoff = step(0.45, hash11(floor(s2) + fi * 7.0));
    float streak = fbm(vec2(z * 0.6 + hash11(floor(s2)) * 10.0, floor(s2)));
    vec3 lc = mix(vec3(0.6, 0.2, 1.0), vec3(0.1, 0.85, 1.0), hash11(floor(s2) * 3.3));
    col += lc * strip * onoff * S(0.35, 0.8, streak) * S(0.03, 0.5, r) * 1.4;
  }
  // bright exit at the centre
  col += vec3(0.85, 0.75, 1.0) * (0.004 / (r * r + 0.004)) * 0.6;
  col += vec3(0.5, 0.3, 1.0) * exp(-r * 4.0) * 0.4;
  col *= S(0.0, 0.05, r) * 0.5 + 0.5;
  col = aces(col * 1.2);
  o = vec4(col, 1.0);
}`;

// ------------------------------------------------------------------ abstract
const liquidMarble = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y * 1.4;
  vec2 q = vec2(fbm(uv + vec2(0.0, 0.0)), fbm(uv + vec2(5.2, 1.3)));
  vec2 r = vec2(fbm(uv + 4.0 * q + vec2(1.7, 9.2)), fbm(uv + 4.0 * q + vec2(8.3, 2.8)));
  float f = fbm(uv + 4.0 * r);
  vec3 col = mix(vec3(0.05, 0.02, 0.1), vec3(0.4, 0.1, 0.6), sat(f * f * 2.5));
  col = mix(col, vec3(0.9, 0.55, 1.0), sat(length(q) * 0.6 - 0.2));
  col = mix(col, vec3(0.02, 0.0, 0.05), sat(r.x * r.x * 0.8));
  // golden veins
  float vein = S(0.015, 0.0, abs(f - 0.55)) + S(0.01, 0.0, abs(r.y - 0.6)) * 0.6;
  col += vec3(1.0, 0.75, 0.35) * vein * 0.9;
  col *= 0.75 + 0.35 * f;
  o = vec4(col, 1.0);
}`;

const glassRibbons = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y;
  vec3 col = mix(vec3(0.02, 0.01, 0.05), vec3(0.06, 0.02, 0.12), uv.y + 0.5);
  for (int i = 0; i < 5; i++){
    float fi = float(i);
    float x = uv.x * (1.3 + fi * 0.15) + fi * 1.3;
    float y0 = -0.35 + fi * 0.17;
    float c = y0 + 0.18 * sin(x * 1.6 + fi) + 0.06 * sin(x * 3.7 - fi * 2.0);
    float tw = sin(x * 2.2 + fi * 1.7);           // ribbon twist
    float width = 0.05 + 0.04 * abs(tw);
    float d = (uv.y - c) / width;
    if (abs(d) < 1.0){
      float nrm = d * sign(tw);
      float light = pow(1.0 - abs(nrm), 0.6);
      float spec = pow(S(0.3, 1.0, 1.0 - abs(nrm - 0.4)), 8.0);
      vec3 film = pal(nrm * 0.35 + x * 0.12 + fi * 0.1, vec3(0.55), vec3(0.45), vec3(1.0, 1.0, 1.0), vec3(0.0, 0.33, 0.67));
      vec3 rc = mix(vec3(0.4, 0.15, 0.8), film, 0.55) * light;
      rc += vec3(1.0) * spec * 0.8;
      float a = S(1.0, 0.85, abs(d)) * 0.85;
      col = mix(col, rc, a);
    }
    col += vec3(0.5, 0.2, 1.0) * 0.02 / (abs(uv.y - c) + 0.02) * 0.08;
  }
  col = aces(col * 1.2);
  o = vec4(col, 1.0);
}`;

const holoGradient = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = p / iResolution.y; float ar = iResolution.x / iResolution.y;
  vec2 w = uv + 0.08 * vec2(gfbm(uv * 1.5), gfbm(uv * 1.5 + 7.0));
  vec3 col = vec3(0.85, 0.8, 0.95);
  vec3 cs[5]; cs[0] = vec3(0.65, 0.45, 1.0); cs[1] = vec3(1.0, 0.55, 0.75); cs[2] = vec3(0.45, 0.85, 1.0); cs[3] = vec3(1.0, 0.85, 0.6); cs[4] = vec3(0.55, 1.0, 0.85);
  vec2 ps[5]; ps[0] = vec2(0.2, 0.8); ps[1] = vec2(0.85, 0.25); ps[2] = vec2(1.3, 0.75); ps[3] = vec2(0.5, 0.15); ps[4] = vec2(1.6, 0.2);
  float tw = 0.0; vec3 acc = vec3(0.0);
  for (int i = 0; i < 5; i++){
    vec2 c = ps[i] * vec2(ar / 1.78, 1.0);
    float wgt = exp(-dot(w - c, w - c) * 3.5);
    acc += cs[i] * wgt; tw += wgt;
  }
  col = mix(col, acc / max(tw, 1e-4), sat(tw * 1.5));
  // holographic sheen bands
  float band = sin((w.x + w.y * 0.6) * 9.0 + gfbm(w * 2.0) * 3.0);
  col += pal(band * 0.15 + w.x * 0.1, vec3(0.5), vec3(0.5), vec3(1.0), vec3(0.0, 0.1, 0.2)) * 0.12;
  // film grain
  col += (hash12(p * 0.73) - 0.5) * 0.05;
  o = vec4(col, 1.0);
}`;

const voronoiCrystal = /* glsl */ `
vec3 voro(vec2 x){
  vec2 n = floor(x), f = fract(x);
  vec2 mg, mr; float md = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
    vec2 g = vec2(float(i), float(j));
    vec2 o2 = hash22(n + g);
    vec2 r = g + o2 - f;
    float d = dot(r, r);
    if (d < md){ md = d; mr = r; mg = g; }
  }
  md = 8.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++){
    vec2 g = mg + vec2(float(i), float(j));
    vec2 o2 = hash22(n + g);
    vec2 r = g + o2 - f;
    if (dot(mr - r, mr - r) > 0.00001) md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
  }
  return vec3(md, n + mg);
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y;
  vec3 v = voro(uv * 6.0 + 0.3 * vec2(gfbm(uv * 2.0), gfbm(uv * 2.0 + 3.0)));
  float edge = v.x;
  float h = hash12(v.yz);
  vec3 base = pal(h * 0.35 + 0.55, vec3(0.45, 0.3, 0.6), vec3(0.35, 0.3, 0.4), vec3(1.0), vec3(0.0, 0.15, 0.3));
  // bevel: brighter towards the facet edge on the lit side
  vec2 cellC = (v.yz + 0.5) / 6.0;
  float bevel = S(0.0, 0.12, edge);
  vec3 col = base * (0.35 + 0.65 * bevel) * (0.6 + 0.6 * h);
  col += vec3(0.9, 0.7, 1.0) * S(0.03, 0.0, edge) * 0.9;
  col += vec3(0.6, 0.3, 1.0) * exp(-edge * 25.0) * 0.4;
  col *= 0.75 + 0.35 * vignette(p / iResolution.xy, 0.3);
  col = aces(col * 1.3);
  o = vec4(col, 1.0);
}`;

const silk = /* glsl */ `
float silkH(vec2 p){
  p += 0.25 * vec2(gfbm(p * 0.7), gfbm(p * 0.7 + 5.0));
  return sin(p.x * 2.2 + sin(p.y * 1.3) * 1.5) * 0.5 + sin(p.x * 0.9 - p.y * 1.7) * 0.35 + gfbm(p * 0.8) * 0.3;
}
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y * 3.0;
  float e = 0.002;
  float h = silkH(uv);
  vec3 n = normalize(vec3(silkH(uv - vec2(e, 0.0)) - silkH(uv + vec2(e, 0.0)), silkH(uv - vec2(0.0, e)) - silkH(uv + vec2(0.0, e)), 2.0 * e * 6.0));
  vec3 L = normalize(vec3(-0.5, 0.6, 0.6));
  float dif = max(dot(n, L), 0.0);
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(n, H), 0.0), 40.0);
  float sheen = pow(1.0 - n.z, 2.0);
  vec3 col = vec3(0.1, 0.02, 0.18) * (0.3 + dif) + vec3(0.65, 0.35, 1.0) * dif * dif * 0.6;
  col += vec3(1.0, 0.85, 1.0) * spec * 0.6 + vec3(0.6, 0.2, 0.9) * sheen * 0.4;
  col *= 0.6 + 0.4 * vignette(p / iResolution.xy, 0.4);
  col = aces(col * 1.2);
  o = vec4(col, 1.0);
}`;

// ------------------------------------------------------------------ minimalism
const pastelMountains = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = p / iResolution.y; float ar = iResolution.x / iResolution.y;
  vec3 col = mix(vec3(1.0, 0.86, 0.78), vec3(0.85, 0.82, 0.95), uv.y);
  vec2 sun = vec2(ar * 0.66, 0.62);
  col = mix(col, vec3(1.0, 0.7, 0.6), S(0.105, 0.1, length(uv - sun)));
  vec3 cs[4]; cs[0] = vec3(0.9, 0.72, 0.78); cs[1] = vec3(0.76, 0.6, 0.78); cs[2] = vec3(0.55, 0.45, 0.7); cs[3] = vec3(0.33, 0.27, 0.5);
  for (int i = 0; i < 4; i++){
    float fi = float(i);
    float h = 0.58 - fi * 0.11 + 0.1 * sin(uv.x * (1.3 + fi * 0.4) + fi * 2.0) + 0.05 * sin(uv.x * (3.1 + fi) + fi);
    col = mix(col, cs[i], S(0.0015, -0.0015, uv.y - h));
  }
  // birds
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    vec2 b = uv - vec2(ar * (0.3 + fi * 0.05), 0.75 + fi * 0.02);
    b.x = abs(b.x);
    float d = abs(b.y - b.x * 0.5 + b.x * b.x * 8.0) ;
    col = mix(col, vec3(0.3, 0.25, 0.4), S(0.0025, 0.0, d) * step(b.x, 0.02));
  }
  col += (hash12(p) - 0.5) * 0.025;
  o = vec4(col, 1.0);
}`;

const loneMoon = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = p / iResolution.y; float ar = iResolution.x / iResolution.y;
  float hz = 0.3;
  vec3 col = mix(vec3(0.1, 0.1, 0.18), vec3(0.02, 0.02, 0.05), S(hz, 1.0, uv.y));
  vec2 mc = vec2(ar * 0.5, 0.6);
  float md = length(uv - mc);
  col += vec3(0.6, 0.6, 0.8) * 0.15 * exp(-md * 4.0);
  vec3 moon = vec3(0.92, 0.9, 0.86) * (0.85 + 0.15 * fbm((uv - mc) * 10.0) - 0.08 * S(0.5, 0.7, fbm((uv - mc) * 5.0 + 3.0)));
  col = mix(col, moon, S(0.162, 0.158, md));
  if (uv.y < hz){
    float d = hz - uv.y;
    col = mix(vec3(0.05, 0.05, 0.1), vec3(0.01, 0.01, 0.03), S(0.0, hz, d));
    float path = exp(-abs(uv.x - mc.x) / (0.03 + d * 0.3) * 1.5);
    float rip = S(0.3, 0.8, gnoise(vec2(uv.x * 6.0 / (d + 0.05), d * 350.0)));
    col += vec3(0.9, 0.88, 0.8) * path * rip * 0.6;
  }
  col += vec3(0.8, 0.8, 0.9) * S(0.002, 0.0, abs(uv.y - hz)) * 0.15;
  o = vec4(col, 1.0);
}`;

const bauhaus = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = p / iResolution.y; float ar = iResolution.x / iResolution.y;
  vec2 c = vec2(ar * 0.5, 0.5);
  vec2 q = uv - c;
  vec3 paper = vec3(0.93, 0.89, 0.81) * (0.97 + 0.03 * fbm(uv * 200.0));
  vec3 col = paper;
  vec3 navy = vec3(0.12, 0.16, 0.3), orange = vec3(0.92, 0.42, 0.2), mustard = vec3(0.9, 0.7, 0.25), rose = vec3(0.85, 0.55, 0.5);
  float aa = 0.0015;
  col = mix(col, navy, S(aa, -aa, sdBox(q - vec2(-0.45, -0.05), vec2(0.18, 0.32))));
  col = mix(col, orange, S(aa, -aa, sdCircle(q - vec2(0.05, 0.08), 0.26)));
  float half1 = max(sdCircle(q - vec2(0.42, -0.2), 0.2), -(q.y + 0.2));
  col = mix(col, mustard, S(aa, -aa, half1));
  col = mix(col, rose, S(aa, -aa, sdCircle(q - vec2(-0.45, 0.27), 0.09)));
  col = mix(col, navy, S(aa, -aa, abs(sdCircle(q - vec2(0.48, 0.22), 0.11)) - 0.012));
  col = mix(col, navy, S(aa, -aa, sdBox(q - vec2(0.1, -0.33), vec2(0.42, 0.006))));
  float stripes = step(0.5, fract((q.x + q.y) * 40.0)) * step(sdBox(q - vec2(0.05, 0.08), vec2(0.13)), 0.0) * step(sdCircle(q - vec2(0.05, 0.08), 0.26), 0.0);
  col = mix(col, mix(orange, vec3(0.75, 0.3, 0.15), 1.0), stripes * 0.5);
  col *= 0.96 + 0.04 * hash12(p * 0.5);
  o = vec4(col, 1.0);
}`;

const topoLines = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y;
  float h = fbm(uv * 1.8 + 3.0) + 0.3 * fbm(uv * 4.0 - 2.0);
  float lv = h * 28.0;
  float w = fwidth(lv);
  float line = S(w * 1.2, 0.0, abs(fract(lv) - 0.5) - 0.5 + w);
  line = 1.0 - S(0.0, w * 1.5, abs(fract(lv + 0.5) - 0.5));
  float major = 1.0 - S(0.0, w * 2.0, abs(fract(lv / 5.0 + 0.1) - 0.5) * 5.0);
  vec3 col = mix(vec3(0.03, 0.03, 0.06), vec3(0.06, 0.04, 0.1), h);
  col += vec3(0.45, 0.45, 0.6) * line * 0.35;
  col += vec3(0.7, 0.4, 1.0) * major * 0.8;
  col += vec3(0.5, 0.25, 0.9) * exp(-abs(fract(lv / 5.0 + 0.1) - 0.5) * 40.0) * 0.08;
  col *= 0.8 + 0.2 * vignette(p / iResolution.xy, 0.3);
  o = vec4(col, 1.0);
}`;

const softSphere = /* glsl */ `
void mainImage(out vec4 o, in vec2 p){
  vec2 uv = (p - 0.5 * iResolution.xy) / iResolution.y;
  vec3 col = mix(vec3(0.98, 0.84, 0.86), vec3(0.78, 0.76, 0.98), sat(uv.x * 0.6 + uv.y + 0.5));
  vec2 c = vec2(0.08, 0.04);
  float R = 0.27;
  // soft contact shadow
  vec2 sp = (uv - c - vec2(0.06, -0.3)) * vec2(0.6, 2.6);
  col *= 1.0 - 0.25 * exp(-dot(sp, sp) * 30.0);
  vec2 d = (uv - c) / R;
  float r2 = dot(d, d);
  if (r2 < 1.0){
    vec3 n = vec3(d, sqrt(1.0 - r2));
    vec3 L = normalize(vec3(-0.5, 0.6, 0.65));
    float dif = max(dot(n, L), 0.0);
    vec3 base = mix(vec3(0.62, 0.45, 0.95), vec3(1.0, 0.6, 0.72), sat(0.5 - d.y * 0.5 + d.x * 0.3));
    vec3 sc = base * (0.45 + 0.6 * dif);
    sc += vec3(1.0) * pow(max(dot(reflect(-L, n), vec3(0, 0, 1)), 0.0), 30.0) * 0.35;
    sc += vec3(1.0, 0.85, 0.9) * pow(1.0 - n.z, 3.0) * 0.25;
    col = mix(col, sc, S(1.0, 0.985, r2));
  }
  col += (hash12(p * 1.3) - 0.5) * 0.03;
  o = vec4(col, 1.0);
}`;

export const STATIC_SHADERS_B: Record<string, string> = {
  'st-neon-car': neonCar,
  'st-light-trails': lightTrails,
  'st-studio-car': studioCar,
  'st-race-sunset': raceSunset,
  'st-speed-tunnel': speedTunnel,
  'st-liquid-marble': liquidMarble,
  'st-glass-ribbons': glassRibbons,
  'st-holo-gradient': holoGradient,
  'st-voronoi-crystal': voronoiCrystal,
  'st-silk': silk,
  'st-pastel-mountains': pastelMountains,
  'st-lone-moon': loneMoon,
  'st-bauhaus': bauhaus,
  'st-topo-lines': topoLines,
  'st-soft-sphere': softSphere,
};
