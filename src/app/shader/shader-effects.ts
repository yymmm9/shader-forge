export type ShaderEffectPreset =
  | "flow"
  | "ripple"
  | "wave"
  | "swirl"
  | "kaleido"
  | "glitch"
  | "chromatic"
  | "pixelate"
  | "halftone"
  | "dither"
  | "posterize"
  | "edge"
  | "chrome"
  | "grain"
  | "liquid"
  | "aura"
  | "prism"
  | "cylinder"
  | "flag"
  | "coil"
  | "stripes"
  | "ascension"
  | "ink";

export const SHADER_EFFECT_PRESETS: readonly ShaderEffectPreset[] = [
  "flow",
  "ripple",
  "wave",
  "swirl",
  "kaleido",
  "glitch",
  "chromatic",
  "pixelate",
  "halftone",
  "dither",
  "posterize",
  "edge",
  "chrome",
  "grain",
  "liquid",
  "aura",
  "prism",
  "cylinder",
  "flag",
  "coil",
  "stripes",
  "ascension",
  "ink",
] as const;

export const SHADER_EFFECT_PRESET_INDEX: Readonly<
  Record<ShaderEffectPreset, number>
> = {
  flow: 0,
  ripple: 1,
  wave: 2,
  swirl: 3,
  kaleido: 4,
  glitch: 5,
  chromatic: 6,
  pixelate: 7,
  halftone: 8,
  dither: 9,
  posterize: 10,
  edge: 11,
  chrome: 12,
  grain: 13,
  liquid: 14,
  aura: 15,
  prism: 16,
  cylinder: 17,
  flag: 18,
  coil: 19,
  stripes: 20,
  ascension: 21,
  ink: 22,
};

export const SHADER_VERTEX_SOURCE = `#version 300 es
in vec2 a_position;
out vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

export const SHADER_FRAGMENT_SOURCE = `#version 300 es
precision highp float;

uniform sampler2D u_source;
uniform float u_hasSource;
uniform int u_effect;
uniform vec2 u_resolution;
uniform vec2 u_sourceSize;
uniform float u_amount;
uniform float u_scale;
uniform float u_phase;
uniform float u_time;
uniform vec3 u_sourceTransform;
uniform float u_band;

in vec2 v_uv;
out vec4 fragColor;

const float TAU = 6.283185307179586;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float total = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    total += amplitude * valueNoise(p);
    p = p * 2.03 + vec2(17.3, 9.1);
    amplitude *= 0.5;
  }
  return total;
}

float bayer2(vec2 a) {
  a = floor(a);
  return fract(a.x * 0.5 + a.y * a.y * 0.75);
}

float bayer4(vec2 a) {
  return bayer2(a * 0.5) * 0.25 + bayer2(a);
}

float bayer8(vec2 a) {
  return bayer4(a * 0.5) * 0.25 + bayer2(a);
}

vec2 coverUv(vec2 uv) {
  float outAspect = u_resolution.x / max(u_resolution.y, 1.0);
  float srcAspect = u_sourceSize.x / max(u_sourceSize.y, 1.0);
  vec2 fit = vec2(1.0);
  if (srcAspect > outAspect) {
    fit.x = outAspect / srcAspect;
  } else {
    fit.y = srcAspect / outAspect;
  }
  vec2 centered = (uv - 0.5) / fit + 0.5;
  float quarterTurns = u_sourceTransform.x;
  float angle = quarterTurns * TAU * 0.25;
  float c = cos(angle);
  float s = sin(angle);
  centered -= 0.5;
  centered = vec2(
    centered.x * c - centered.y * s,
    centered.x * s + centered.y * c
  );
  if (u_sourceTransform.y > 0.5) centered.x = -centered.x;
  if (u_sourceTransform.z > 0.5) centered.y = -centered.y;
  return centered + 0.5;
}

vec4 sampleSource(vec2 uv) {
  vec2 sourceUv = coverUv(uv);
  if (
    sourceUv.x < 0.0 || sourceUv.x > 1.0 ||
    sourceUv.y < 0.0 || sourceUv.y > 1.0
  ) {
    return vec4(0.0);
  }
  return texture(u_source, sourceUv);
}

float sourceLum(vec2 uv) {
  vec4 c = sampleSource(uv);
  return dot(c.rgb, vec3(0.299, 0.587, 0.114));
}

vec2 aspectUv(vec2 uv) {
  vec2 p = uv - 0.5;
  p.x *= u_resolution.x / max(u_resolution.y, 1.0);
  return p;
}

vec2 flowUv(vec2 uv) {
  vec2 p = uv * vec2(u_resolution.x / u_resolution.y, 1.0);
  float a = (u_phase + u_time) * TAU;
  vec2 orbit = vec2(cos(a), sin(a));
  vec2 warp = vec2(
    fbm(p * u_scale + orbit * 1.3),
    fbm(p * u_scale + vec2(cos(a + 2.4), sin(a + 2.4)) * 1.3 + 7.7)
  );
  return uv + (warp - 0.5 + orbit * 0.15) * u_amount * 0.35;
}

vec2 rippleUv(vec2 uv) {
  vec2 centered = aspectUv(uv);
  float dist = length(centered);
  float wave = sin(dist * u_scale * 24.0 - (u_phase + u_time) * TAU);
  vec2 dir = dist > 1e-4 ? normalize(centered) : vec2(0.0);
  vec2 offset = dir * wave * u_amount * 0.08;
  offset.x /= max(u_resolution.x / u_resolution.y, 1e-4);
  return uv + offset;
}

vec4 waveColor(vec2 uv) {
  float t = (u_phase + u_time) * TAU * 2.0;
  vec2 w = uv;
  w.x += sin(uv.y * u_scale * 8.0 + t) * u_amount * 0.06;
  w.y += cos(uv.x * u_scale * 6.0 - t * 0.8) * u_amount * 0.06;
  return sampleSource(w);
}

vec4 swirlColor(vec2 uv) {
  vec2 p = aspectUv(uv);
  float r = length(p);
  float ang = u_amount * 3.0 * smoothstep(0.6, 0.0, r)
    + (u_phase + u_time) * TAU;
  float c = cos(ang);
  float s = sin(ang);
  p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  p.x /= max(u_resolution.x / u_resolution.y, 1e-4);
  return sampleSource(p + 0.5);
}

vec4 kaleidoColor(vec2 uv) {
  vec2 p = aspectUv(uv);
  float rad = length(p);
  float seg = TAU / max(3.0, floor(3.0 + u_scale * 2.0));
  float ang = atan(p.y, p.x) + (u_phase + u_time) * TAU;
  ang = mod(ang, seg);
  ang = min(ang, seg - ang);
  vec2 kuv = vec2(cos(ang), sin(ang)) * rad;
  kuv.x /= max(u_resolution.x / u_resolution.y, 1e-4);
  return sampleSource(kuv * (0.7 + u_amount * 0.8) + 0.5);
}

vec4 glitchColor(vec2 uv, out float rgbShift) {
  float row = floor(uv.y * u_scale * 60.0);
  float seed = hash21(vec2(row, floor(u_time * 8.0 + u_phase * 8.0)));

  float rowOn = step(1.0 - u_amount * 0.6, seed);
  float offset = (seed - 0.5) * u_amount * 0.2 * rowOn;
  rgbShift = u_amount * 0.02 * rowOn;
  vec4 color = sampleSource(uv + vec2(offset, 0.0));
  if (rgbShift > 0.0) {
    color = vec4(
      sampleSource(uv + vec2(offset + rgbShift, 0.0)).r,
      color.g,
      sampleSource(uv + vec2(offset - rgbShift, 0.0)).b,
      color.a
    );
  }
  return color;
}

vec4 chromaticColor(vec2 uv) {
  vec2 dir = uv - 0.5;
  float dist = length(dir);
  float pulse = 0.6 + 0.4 * cos((u_phase + u_time) * TAU);
  vec2 off = dist > 1e-4
    ? normalize(dir) * u_amount * 0.08 * dist * (1.0 + u_scale * 0.3) * pulse
    : vec2(0.0);
  vec4 color = sampleSource(uv);
  color.r = sampleSource(uv + off).r;
  color.b = sampleSource(uv - off).b;
  return color;
}

vec4 pixelateColor(vec2 uv) {
  float breathe = 0.85 + 0.3 * sin((u_phase + u_time) * TAU);
  float cell = max(1.0, u_scale * (1.0 + u_amount * 24.0) * breathe);
  vec2 grid = u_resolution / cell;
  vec2 cellUv = (floor(uv * grid) + 0.5) / grid;
  return sampleSource(cellUv);
}

vec4 halftoneColor(vec2 uv) {
  vec2 cellUv = uv * u_resolution;
  float pulse = 0.9 + 0.15 * sin((u_phase + u_time) * TAU);
  float cell = max((24.0 - u_scale * 2.5) * pulse, 6.0);
  vec2 grid = cellUv / cell;
  vec2 cellId = floor(grid);
  vec2 cellCenter = (cellId + 0.5) * cell / u_resolution;
  vec4 color = sampleSource(cellCenter);
  float lum = dot(color.rgb, vec3(0.299, 0.587, 0.114));
  float radius = mix(0.08, 0.62, lum * u_amount + (1.0 - u_amount) * lum);
  vec2 local = fract(grid) - 0.5;
  float d = length(local);
  float alpha = smoothstep(radius, radius - 0.08, d);
  return vec4(color.rgb, color.a * alpha);
}

vec4 ditherColor(vec2 uv) {
  vec4 color = sampleSource(uv);
  float block = max(1.0, u_scale * 2.0);
  float a = (u_phase + u_time) * TAU;
  float d = bayer8(
    uv * u_resolution / block + vec2(cos(a), sin(a)) * 2.0
  );
  float lum = dot(color.rgb, vec3(0.299, 0.587, 0.114));
  float on = step(d * (1.05 - u_amount * 0.4), lum);
  return vec4(color.rgb * on, color.a * on);
}

vec4 posterizeColor(vec2 uv) {
  vec4 color = sampleSource(uv);
  float levels = max(2.0, floor(2.0 + u_scale * 2.0 - u_amount * 6.0));
  color.rgb = floor(color.rgb * levels + 0.5) / levels;
  return color;
}

vec4 edgeColor(vec2 uv) {
  vec2 texel = (1.0 + u_scale * 0.5) / u_sourceSize;
  float tl = sourceLum(uv + vec2(-texel.x, texel.y));
  float tc = sourceLum(uv + vec2(0.0, texel.y));
  float tr = sourceLum(uv + vec2(texel.x, texel.y));
  float ml = sourceLum(uv + vec2(-texel.x, 0.0));
  float mr = sourceLum(uv + vec2(texel.x, 0.0));
  float bl = sourceLum(uv + vec2(-texel.x, -texel.y));
  float bc = sourceLum(uv + vec2(0.0, -texel.y));
  float br = sourceLum(uv + vec2(texel.x, -texel.y));
  float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
  float gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
  float g = length(vec2(gx, gy));
  float e = smoothstep(0.04, 0.5, g * (0.5 + u_amount * 4.0));
  vec3 src = sampleSource(uv).rgb;
  vec3 tint = 0.5 + 0.5 * cos(
    (u_phase + u_time) * TAU + uv.x * 3.0 + uv.y * 2.0 + vec3(0.0, 2.1, 4.2)
  );
  vec3 col = e * (src * 0.6 + tint * 0.7);
  return vec4(col, e);
}

vec4 chromeColor(vec2 uv) {
  vec2 texel = 1.0 / u_sourceSize;
  float gx = sourceLum(uv + vec2(texel.x, 0.0))
    - sourceLum(uv - vec2(texel.x, 0.0));
  float gy = sourceLum(uv + vec2(0.0, texel.y))
    - sourceLum(uv - vec2(0.0, texel.y));
  vec4 src = sampleSource(uv);
  float n = length(vec2(gx, gy)) * (2.0 + u_amount * 6.0);
  vec3 band = 0.5 + 0.5 * cos(
    n * u_scale * 6.0 - (u_phase + u_time) * TAU
      + vec3(0.0, 1.0, 2.0)
  );
  vec3 col = mix(src.rgb * 0.12, band, smoothstep(0.02, 0.5, n));
  return vec4(col, src.a);
}

vec4 grainColor(vec2 uv) {
  vec4 color = sampleSource(uv);
  float a = (u_phase + u_time) * TAU * 3.0;
  vec2 seedUv = uv * u_resolution + vec2(cos(a), sin(a)) * 73.0;
  float n = hash21(seedUv) - 0.5;
  return vec4(color.rgb + n * u_amount * color.a, color.a);
}

vec4 liquidColor(vec2 uv) {
  vec4 src = sampleSource(uv);
  float a = (u_phase + u_time) * TAU;
  vec2 p = aspectUv(uv) * (1.0 + u_scale * 0.8);
  vec2 q = vec2(
    fbm(p + vec2(cos(a), sin(a)) * 0.7),
    fbm(p + vec2(sin(a + 1.7), cos(a + 1.7)) * 0.7 + 5.2)
  );
  vec2 r = vec2(
    fbm(p + 3.0 * q + vec2(1.7, 9.2) + a * 0.2),
    fbm(p + 3.0 * q + vec2(8.3, 2.8) - a * 0.15)
  );
  float f = fbm(p + 3.0 * r);
  vec3 grad = 0.5 + 0.5 * cos(
    f * 4.0 + a + vec3(0.0, 0.33, 0.67) * TAU
  );
  vec3 col = mix(src.rgb, grad, u_amount);
  return vec4(col, src.a);
}

vec4 auraColor(vec2 uv) {
  vec4 src = sampleSource(uv);
  vec2 texel = (1.0 + u_scale) / u_sourceSize;
  float gx = sourceLum(uv + vec2(texel.x, 0.0))
    - sourceLum(uv - vec2(texel.x, 0.0));
  float gy = sourceLum(uv + vec2(0.0, texel.y))
    - sourceLum(uv - vec2(0.0, texel.y));
  float g = length(vec2(gx, gy));
  float a = (u_phase + u_time) * TAU;
  vec3 tint = 0.5 + 0.5 * cos(
    a + uv.x * 4.0 + uv.y * 3.0 + vec3(0.0, 2.0, 4.0)
  );
  float halo = smoothstep(0.02, 0.6, g) * u_amount;
  return vec4(src.rgb + tint * halo * 0.9, src.a);
}

vec4 prismColor(vec2 uv) {
  vec4 src = sampleSource(uv);
  vec2 texel = (1.0 + u_scale * 0.5) / u_sourceSize;
  float gx = sourceLum(uv + vec2(texel.x, 0.0))
    - sourceLum(uv - vec2(texel.x, 0.0));
  float gy = sourceLum(uv + vec2(0.0, texel.y))
    - sourceLum(uv - vec2(0.0, texel.y));
  float g = length(vec2(gx, gy));
  float a = (u_phase + u_time) * TAU;
  vec3 tint = 0.5 + 0.5 * cos(
    a + atan(gy, gx) * 2.0 + vec3(0.0, 2.1, 4.2)
  );
  float edge = smoothstep(0.05, 0.8, g) * u_amount;
  vec3 col = mix(src.rgb, src.rgb * 0.5 + tint, edge * 0.85);
  return vec4(col, src.a);
}

vec4 sampleStrip(vec2 suv) {
  vec2 t = vec2(suv.x, (suv.y - 0.5) * u_band + 0.5);
  float angle = u_sourceTransform.x * TAU * 0.25;
  float c = cos(angle);
  float s = sin(angle);
  vec2 r = t - 0.5;
  r = vec2(r.x * c - r.y * s, r.x * s + r.y * c);
  if (u_sourceTransform.y > 0.5) r.x = -r.x;
  if (u_sourceTransform.z > 0.5) r.y = -r.y;
  r += 0.5;
  if (r.x < 0.0 || r.x > 1.0 || r.y < 0.0 || r.y > 1.0) {
    return vec4(0.0);
  }
  return texture(u_source, r);
}

vec4 cylinderColor(vec2 uv) {
  vec2 p = aspectUv(uv);
  float rot = (u_phase + u_time) * TAU;
  float stacks = 1.0 + floor(u_scale * 0.75);
  float stackBand = min(0.92, 0.3 * stacks);
  float ringH = stackBand / stacks;
  float ly = (uv.y - (0.5 - stackBand * 0.5)) / ringH;
  if (ly < 0.0 || ly >= stacks) return vec4(0.0);
  float ring = floor(ly);
  float ringV = fract(ly);
  float x = clamp(p.x / 0.34, -1.0, 1.0);
  float thetaF = asin(x);
  float thetaB = 3.14159265 - thetaF;
  float ringOff = ring * 0.37;
  float bob = sin(thetaF * 3.0 + ringOff * TAU) * u_amount * 0.22;
  vec4 front = sampleStrip(
    vec2(fract((thetaF - rot) / TAU + ringOff), ringV + bob)
  );
  vec4 back = sampleStrip(
    vec2(fract((thetaB - rot) / TAU - ringOff), ringV - bob)
  );
  front.rgb *= 0.45 + 0.55 * cos(thetaF);
  back.rgb *= 0.14 + 0.18 * cos(thetaF);
  back.a *= 0.5;
  vec3 rgb = mix(back.rgb, front.rgb, front.a);
  return vec4(rgb, max(front.a, back.a));
}

vec4 flagColor(vec2 uv) {
  float a = (u_phase + u_time) * TAU;
  float bandH = 0.62;
  vec2 su = vec2(uv.x, (uv.y - 0.5) / bandH + 0.5);
  float freq = 0.8 + u_scale * 0.45;
  float amp = u_amount * (0.04 + 0.3 * su.x);
  float ph = su.x * freq * TAU - a;
  su.y += sin(ph) * amp;
  su.x += cos(ph) * amp * 0.35;
  vec4 c = sampleStrip(su);
  float shade = 0.7 + 0.3 * cos(ph + 1.4);
  return vec4(c.rgb * shade, c.a);
}

vec4 coilColor(vec2 uv) {
  float a = (u_phase + u_time) * TAU;
  float freq = 1.0 + u_scale * 0.6;
  float amp = 0.08 + u_amount * 0.28;
  float thick = 0.2;
  float ph = uv.x * freq * TAU - a;
  float dy = uv.y - 0.5 - amp * sin(ph);
  float suY = dy / thick + 0.5;
  vec4 c = sampleStrip(vec2(fract(ph / TAU), suY));
  float rim = cos(clamp(suY, 0.0, 1.0) * 3.14159265);
  float shade = 0.55 + 0.45 * rim;
  return vec4(c.rgb * shade, c.a);
}

vec4 stripesColor(vec2 uv) {
  float a = (u_phase + u_time) * TAU;
  float bands = 2.0 + floor(u_scale * 1.5);
  float bandH = 0.6;
  vec2 su = vec2(uv.x, (uv.y - 0.5) / bandH + 0.5);
  float band = floor(su.x * bands);
  float bob = sin(a + band * 1.15) * u_amount * 0.45;
  float shear = cos(a * 0.8 + band * 1.7) * u_amount * 0.2;
  su.y += bob;
  su.x += shear * (su.y - 0.5);
  vec4 c = sampleStrip(su);
  float shade = 0.78 + 0.22 * cos(a + band * 1.15);
  return vec4(c.rgb * shade, c.a);
}

vec4 ascensionColor(vec2 uv) {
  float a = (u_phase + u_time) * TAU;
  float bandH = 0.55;
  vec2 su = vec2(uv.x, (uv.y - 0.5) / bandH + 0.5);

  float cx = (su.x - 0.5) * 2.0;
  float arch = 0.10 + u_amount * 0.18;
  su.y -= arch * (1.0 - cx * cx);

  float wob = 0.3 + u_amount;
  su.y += (sin(su.x * 14.0 + a) + 0.6 * sin(su.x * 23.0 - a * 1.3))
    * 0.012 * wob;
  su.x += sin(su.y * 16.0 + a * 0.8) * 0.006 * wob;

  vec4 src = sampleStrip(su);
  float m = src.a;
  float lum = dot(src.rgb, vec3(0.299, 0.587, 0.114));

  float mx = sampleStrip(su + vec2(0.012, 0.0)).a
    - sampleStrip(su - vec2(0.012, 0.0)).a;
  float my = sampleStrip(su + vec2(0.0, 0.012)).a
    - sampleStrip(su - vec2(0.0, 0.012)).a;

  float freq = 5.0 + u_scale * 9.0;
  float sweep = su.y * freq - a * 0.35 + mx * 2.0;
  float s1 = 0.5 + 0.5 * cos(sweep * TAU);
  float chrome = pow(s1, 3.5);
  float s2 = 0.5 + 0.5 * cos(sweep * TAU * 0.37 + 1.9);
  float metal = clamp(chrome * 1.6 + s2 * 0.55, 0.0, 1.0);
  metal *= mix(1.15, 0.75, su.y);
  vec3 fill = vec3(0.32 + metal * 0.8)
    * mix(vec3(1.0), src.rgb * 1.6, 0.3);
  fill *= 0.4 + 0.6 * lum;

  float eg = length(vec2(mx, my));
  vec3 hue = 0.5 + 0.5 * cos(
    atan(my, mx) + a * 0.3 + vec3(0.0, 2.09, 4.19)
  );
  vec3 col = fill + hue * eg * (1.5 + u_amount * 2.0);

  float halo = max(
    max(
      sampleStrip(su + vec2(0.0, 0.016)).a,
      sampleStrip(su - vec2(0.0, 0.016)).a
    ),
    max(
      sampleStrip(su + vec2(0.016, 0.0)).a,
      sampleStrip(su - vec2(0.016, 0.0)).a
    )
  );
  halo = max(halo - m, 0.0);
  float haloA = halo * (0.3 + 0.35 * u_amount);
  vec3 glowCol = vec3(0.85, 0.9, 1.0) * haloA;
  col = col * m + glowCol;
  return vec4(col, max(m, haloA * 0.7));
}

// --- ink: procedural ink-in-water reconstruction (video2glsl) -------------
// Self-contained scene: no source texture required. All motion terms are
// periodic in a = (u_phase + u_time) * TAU so the loop is seamless. The
// structure mirrors public/shaders/ink-in-water.frag: a rough permanent left
// trail, a fresh feeder column, a sinking mushroom plume, sepia branches,
// local residue webs, sparse threads, translucent washes and bottom sediment.

const vec3 INK_BLACK = vec3(0.026, 0.024, 0.026);
const vec3 INK_GRAY = vec3(0.190, 0.200, 0.235);
const vec3 INK_SEPIA = vec3(0.240, 0.165, 0.105);
const vec3 WATER_TOP = vec3(0.735, 0.765, 0.825);
const vec3 WATER_LOW = vec3(0.555, 0.600, 0.685);

float inkSat(float x) { return clamp(x, 0.0, 1.0); }
vec3 inkSat(vec3 x) { return clamp(x, 0.0, 1.0); }

float inkHash(float p) {
  return hash21(vec2(p, p + 19.19));
}

vec2 inkOrbit(float a, float r, float ph) {
  return r * vec2(cos(a + ph), sin(a + ph));
}

float inkFbmS(vec2 p, int octaves) {
  float sum = 0.0;
  float amp = 0.5;
  float norm = 0.0;
  for (int i = 0; i < 5; i++) {
    if (i >= octaves) break;
    sum += amp * valueNoise(p);
    norm += amp;
    amp *= 0.5;
    p = p * 2.03 + vec2(17.3, 9.1);
  }
  return (sum / max(norm, 0.0001)) * 2.0 - 1.0;
}

float inkFbmS(vec2 p) {
  return inkFbmS(p, 4);
}

float inkRidged(vec2 p, int octaves) {
  float sum = 0.0;
  float amp = 0.5;
  float w = 1.0;
  float norm = 0.0;
  for (int i = 0; i < 5; i++) {
    if (i >= octaves) break;
    float n = 1.0 - abs(valueNoise(p) * 2.0 - 1.0);
    n *= n;
    sum += amp * n * w;
    norm += amp;
    w = clamp(n * 2.0, 0.0, 1.0);
    amp *= 0.5;
    p = p * 2.03 + vec2(17.3, 9.1);
  }
  return sum / max(norm, 0.0001);
}

float inkRidged(vec2 p) {
  return inkRidged(p, 5);
}

float inkBillow(vec2 p, int octaves) {
  float sum = 0.0;
  float amp = 0.5;
  float w = 1.0;
  float norm = 0.0;
  for (int i = 0; i < 4; i++) {
    if (i >= octaves) break;
    float n = abs(valueNoise(p) * 2.0 - 1.0);
    n = n * (2.0 - n);
    sum += amp * n * w;
    norm += amp;
    w = clamp(n * 1.5, 0.0, 1.0);
    amp *= 0.5;
    p = p * 2.03 + vec2(17.3, 9.1);
  }
  return sum / max(norm, 0.0001);
}

float inkBillow(vec2 p) {
  return inkBillow(p, 4);
}

float inkSoftBand(float x, float width, float feather) {
    return 1.0 - smoothstep(width, width + feather, abs(x));
}

float inkSmin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

float inkCycleU(float a) { return fract(a / TAU); }

float inkPlumeGrow(float u) { return smoothstep(0.04, 0.30, u); }
float inkPlumeDescend(float u) {
    return 0.75 * smoothstep(0.10, 0.40, u)
         + 0.25 * smoothstep(0.40, 0.85, u);
}
float inkPlumeVisibility(float u) {
    return smoothstep(0.015, 0.10, u) * (1.0 - smoothstep(0.78, 0.975, u));
}

vec2 inkPlumeCenter(float a) {
    float u = inkCycleU(a);
    float down = pow(inkPlumeDescend(u), 0.82);
    return vec2(0.015 + 0.045 * sin(a + 0.5) + 0.025 * sin(2.0 * a + 1.8),
                mix(0.78, -0.58, down));
}

vec2 inkPlumeRadii(float u) {
    float grow = inkPlumeGrow(u);
    float down = inkPlumeDescend(u);
    return vec2(mix(0.055, 0.39, grow) * (1.0 + 0.04 * down),
                mix(0.032, 0.14, grow) + 0.15 * down);
}

// Cool blue-grey tank water: vertical glass edges, long reflection streaks
// and a broad warm highlight at the upper-right rather than paper-white bokeh.
vec3 inkBackground(vec2 p, vec2 uv01) {
    vec3 col = mix(WATER_LOW, WATER_TOP, pow(uv01.y, 0.72));

    float vertical = inkFbmS(vec2(uv01.x * 22.0, uv01.y * 0.75), 3);
    col += vec3(0.020, 0.026, 0.036) * vertical;

    float leftEdge = 1.0 - smoothstep(0.0, 0.13, uv01.x);
    float rightEdge = smoothstep(0.87, 1.0, uv01.x);
    col -= vec3(0.105, 0.100, 0.085) * leftEdge;
    col -= vec3(0.070, 0.068, 0.058) * rightEdge;

    float stripeBreak = 0.55 + 0.45 * inkFbmS(vec2(uv01.x * 4.0, uv01.y * 5.0), 3);
    float lineL = exp(-pow((uv01.x - 0.095) / 0.020, 2.0));
    float lineR = exp(-pow((uv01.x - 0.865) / 0.026, 2.0));
    float broadR = exp(-pow((uv01.x - 0.760) / 0.070, 2.0));
    col += vec3(0.105, 0.115, 0.125) * lineL * stripeBreak;
    col += vec3(0.090, 0.095, 0.100) * lineR * stripeBreak;
    col += vec3(0.055, 0.050, 0.035) * broadR;

    vec2 warmD = uv01 - vec2(0.82, 0.94);
    float warm = exp(-9.0 * dot(warmD, warmD));
    col += vec3(0.095, 0.060, 0.018) * warm;

    float lowerBlueShadow = (1.0 - smoothstep(0.0, 0.34, uv01.y))
                          * (1.0 - smoothstep(0.0, 0.58, uv01.x));
    col += vec3(-0.035, -0.010, 0.035) * lowerBlueShadow;

    float vignette = 1.0 - smoothstep(0.55, 1.45, length(p * vec2(0.86, 0.72)));
    return inkSat(col * (0.91 + 0.09 * vignette));
}

// -------------------------------------------------------------------------

// Ragged ink at the top edge where old trails and each fresh injection enter.
// It stays a torn strip, not a black ceiling.
float inkTopRag(vec2 p, float a) {
    float edge = 0.90 + 0.035 * inkFbmS(vec2(p.x * 3.2, 1.7) + inkOrbit(a, 0.18, 1.2), 3);
    float m = smoothstep(edge, edge + 0.075, p.y);
    float lace = inkRidged(vec2(p.x * 10.0, p.y * 13.0) + inkOrbit(a, 0.24, 3.0), 4);
    float lanes = 1.00 * inkSoftBand(p.x + 0.41, 0.16, 0.24)
                + 0.72 * inkSoftBand(p.x - 0.02, 0.11, 0.18)
                + 0.34 * inkSoftBand(p.x - 0.43, 0.10, 0.18);
    return m * (0.06 + 0.94 * clamp(lanes, 0.0, 1.0))
         * (0.50 + 0.50 * smoothstep(0.15, 0.78, lace));
}

// Tangled filament web confined to a soft region mask. The contour lines are
// clumped and vertically dragged so residue reads as ink being pulled down,
// not as an all-over cellular mesh.
float inkCloudWeb(vec2 p, float a, vec2 center, vec2 radii, float phase) {
    float freq = max(0.4, u_scale * 0.6);
    vec2 q = (p - center) / radii;
    vec2 maskWarp = vec2(
        inkFbmS(q * 2.1 + inkOrbit(a, 0.12, phase + 0.7), 2),
        inkFbmS(q * 2.1 + inkOrbit(a, 0.12, phase + 2.1) + vec2(4.8, 1.7), 2));
    float mask = 1.0 - smoothstep(0.50, 1.05, length(q + 0.34 * maskWarp));
    if (mask <= 0.0) return 0.0;
    vec2 flow = vec2(
        inkFbmS(p * 1.7 + inkOrbit(a, 0.24, phase)),
        inkFbmS(p * 1.7 + inkOrbit(a, 0.24, phase + 2.4) + vec2(5.2, 1.3)));
    vec2 w = p * vec2(3.8, 2.15) * freq + vec2(0.72, 1.10) * flow;
    float billow = inkBillow(w + inkOrbit(a, 0.36, phase + 1.9), 4);
    float ridge = inkRidged(w * vec2(1.25, 0.72) + inkOrbit(a, 0.22, phase + 2.7), 4);
    float cloud = smoothstep(0.18, 0.62, billow);
    float fiber = smoothstep(0.42, 0.86, ridge);
    float web = cloud * (0.76 + 0.24 * fiber);
    float clump = smoothstep(-0.10, 0.34,
        inkFbmS(p * vec2(1.7, 2.6) + inkOrbit(a, 0.28, phase + 4.0), 3));
    float broken = 0.42 + 0.58 * smoothstep(0.16, 0.72,
        inkRidged(p * vec2(6.5, 4.2) + inkOrbit(a, 0.22, phase + 2.7), 3));
    return web * clump * broken * mask;
}

// Sparse short hanging filaments. They occupy separate bands and do not form
// a row of full-height parallel stripes.
float inkThreads(vec2 p, float a) {
    float acc = 0.0;
    float freq = max(0.4, u_scale * 0.6);
    for (int i = 0; i < 6; i++) {
        float fi = float(i);
        float baseX = -0.68 + fi * 0.24 + 0.16 * (inkHash(fi * 3.1 + 0.7) - 0.5);
        float wander = inkFbmS(vec2(p.y * 1.2 + fi * 3.3, fi * 5.1), 3);
        float lane = baseX + 0.105 * wander
                   + 0.018 * sin(a + p.y * 1.1 + fi * 2.2);
        float x = p.x - lane;
        float w = (0.0032 + 0.0027 * inkHash(fi * 4.3 + 1.1)) / freq;
        float top = 0.58 - 0.72 * inkHash(fi * 6.7 + 0.3);
        float bot = top - 0.42 - 0.55 * inkHash(fi * 8.9 + 1.7);
        float span = smoothstep(bot, bot + 0.12, p.y)
                   * (1.0 - smoothstep(top - 0.10, top, p.y));
        float tube = 1.0 - smoothstep(w, w * 2.3, abs(x));
        float margin = (1.0 - smoothstep(w * 2.0, w * 6.0, abs(x))) * 0.30
            * smoothstep(0.45, 0.85, inkRidged(
                vec2(x * 42.0, p.y * 3.6) + inkOrbit(a, 0.24, fi), 3));
        acc += (tube * 0.85 + margin) * span;
    }
    return acc;
}

// One rough falling trail. Lane position and width both change with depth;
// the tiny residual sway is periodic, but the dominant shape is irregular
// gravity-fed ink rather than a sine-wave ribbon.
float inkTrailLane(vec2 p, float a, float fi, float baseX, float wBase,
                float swayPh) {
    float broadWander = inkFbmS(vec2(p.y * 0.95 + fi * 5.0, fi * 2.3), 3);
    float fineWander = inkFbmS(vec2(p.y * 3.8 + fi * 7.0, fi * 4.6), 2);
    float lane = baseX + 0.14 * broadWander + 0.032 * fineWander
               + 0.012 * sin(a + p.y * 1.0 + swayPh);
    float x = p.x - lane;
    float depth = (1.0 - p.y) * 0.5;
    float widthNoise = 0.72 + 0.48 * (0.5 + 0.5 * inkFbmS(
        vec2(p.y * 2.1 + fi * 2.0, fi * 8.4), 3));
    float w = wBase * (0.72 + 0.88 * depth) * widthNoise;
    float tex = inkRidged(vec2(x * 28.0, p.y * 2.8) + inkOrbit(a, 0.24, fi * 1.7), 4);
    float core = 1.0 - smoothstep(w * 0.38, w * 0.86, abs(x));
    float margin = (1.0 - smoothstep(w * 0.70, w * 4.20, abs(x)))
                 * smoothstep(0.20, 0.70, tex);
    float strand = 0.34 + 0.66 * inkRidged(
        vec2(x * 58.0, p.y * 2.35) + inkOrbit(a, 0.22, fi * 2.9), 3);
    float continuity = 0.68 + 0.32 * smoothstep(-0.28, 0.30,
        inkFbmS(vec2(p.y * 1.5 + fi * 1.9, fi * 3.8), 2));
    return (core * (0.58 + 0.62 * tex) * strand * 1.30 + margin * 0.58)
         * continuity;
}

// The fresh central feed is separate from the permanent left trail: it is a
// gravity-fed column that thickens downward and terminates inside the plume.
float inkFeederColumn(vec2 p, float a) {
    float u = inkCycleU(a);
    float vis = inkPlumeVisibility(u);
    if (vis <= 0.0) return 0.0;
    vec2 c = inkPlumeCenter(a);
    vec2 r = inkPlumeRadii(u);
    float bottom = c.y + r.y * 0.18;
    float down = clamp((1.0 - p.y) / max(1.0 - bottom, 0.001), 0.0, 1.0);
    float vertical = smoothstep(bottom - 0.05, bottom + 0.05, p.y);
    float lane = c.x
               + (0.055 + 0.095 * down) * inkFbmS(vec2(p.y * 1.25, 3.1) + inkOrbit(a, 0.16, 2.0), 3)
               + 0.018 * inkFbmS(vec2(p.y * 4.6, 8.4) + inkOrbit(a, 0.10, 4.2), 2)
               + 0.012 * sin(a + p.y * 1.6);
    float x = p.x - lane;
    float widthNoise = 0.58 + 0.72 * (0.5 + 0.5 * inkFbmS(vec2(p.y * 2.5, 7.2), 3));
    float w = mix(0.0065, 0.0210, down) * widthNoise * (0.72 + 0.28 * vis);
    float tex = inkRidged(vec2(x * 44.0, p.y * 2.7) + inkOrbit(a, 0.20, 5.5), 4);
    float strand = 0.38 + 0.62 * inkRidged(vec2(x * 68.0, p.y * 2.4) + inkOrbit(a, 0.16, 6.8), 3);
    float core = 1.0 - smoothstep(w * 0.42, w * 0.90, abs(x));
    float feather = 1.0 - smoothstep(w * 0.8, w * 3.6, abs(x));
    return vertical * vis * (core * (0.62 + 0.58 * tex) * strand * 1.12 + feather * 0.30);
}

float inkBlackTrails(vec2 p, float a) {
    // Permanent left column: continuous, rough, branched and top-to-bottom.
    float main = inkTrailLane(p, a, 0.0, -0.40, 0.018, 1.9) * 1.12;
    float branch = inkTrailLane(p, a, 2.0, -0.31, 0.007, 2.7) * 0.54
                 * (1.0 - smoothstep(0.12, 0.62, p.y))
                 * (1.0 - smoothstep(-0.72, -0.28, p.y));
    return main + branch + inkFeederColumn(p, a) * 1.18;
}

// A branch in the right-hand sepia tree. slope spreads the branch sideways as
// it descends from its attachment height.
float inkSepiaBranch(vec2 p, float a, float seed, float rootX, float slope,
                  float width, float topY, float bottomY) {
    float yy = max(topY - p.y, 0.0);
    float lane = rootX + slope * yy
               + 0.040 * inkFbmS(vec2(p.y * 1.6 + seed, seed * 2.7), 3)
               + 0.010 * sin(a + p.y * 1.4 + seed);
    float x = p.x - lane;
    float tex = inkRidged(vec2(x * 48.0, p.y * 4.0) + inkOrbit(a, 0.20, seed), 3);
    float core = 1.0 - smoothstep(width, width * 2.0, abs(x));
    float feather = 1.0 - smoothstep(width * 1.5, width * 5.0, abs(x));
    float span = smoothstep(bottomY, bottomY + 0.10, p.y)
               * (1.0 - smoothstep(topY - 0.04, topY + 0.04, p.y));
    return (core * (0.55 + 0.58 * tex) + feather * 0.20) * span;
}

// Right-hand sepia column: a visible branching tree plus a broad translucent
// brown halo, rather than a single line pasted to the frame edge.
float inkSepiaTrail(vec2 p, float a) {
    float main = inkSepiaBranch(p, a, 4.0, 0.41, 0.055, 0.0075, 0.96, -0.86) * 1.25;
    float leftBranch = inkSepiaBranch(p, a, 5.0, 0.41, -0.135, 0.0058, 0.40, -0.35);
    float rightBranch = inkSepiaBranch(p, a, 6.0, 0.43, 0.150, 0.0048, 0.12, -0.58);
    float upperFork = inkSepiaBranch(p, a, 7.0, 0.40, -0.090, 0.0045, 0.70, 0.05) * 0.72;

    vec2 q = p - vec2(0.42, 0.05);
    float haz = inkFbmS(q * vec2(4.2, 2.2) + inkOrbit(a, 0.26, 2.2), 4);
    float halo = (1.0 - smoothstep(0.10, 0.43, abs(q.x)))
               * smoothstep(0.02, 0.50, haz)
               * smoothstep(-0.86, -0.20, p.y)
               * (1.0 - smoothstep(0.54, 0.92, p.y)) * 0.34;
    return (main + 0.92 * leftBranch + 0.82 * rightBranch + upperFork) * 1.02 + halo;
}

// The central injection event: a small entering drop grows into a broad
// mushroom cap, its underside becomes cauliflower-ragged, then the whole mass
// sinks, elongates and dissolves into the bottom sediment. Density is gated
// to zero at both loop ends so the monotonic life cycle remains seamless.
float inkPlume(vec2 p, float a) {
    float u = inkCycleU(a);
    float vis = inkPlumeVisibility(u);
    if (vis <= 0.0) return 0.0;

    vec2 c = inkPlumeCenter(a);
    vec2 radii = inkPlumeRadii(u);
    vec2 q = p - c;

    vec2 warp = vec2(
        inkFbmS(vec2(q.y * 4.2, q.x * 1.4) + inkOrbit(a, 0.28, 0.8), 3),
        inkFbmS(vec2(q.x * 3.8, q.y * 1.6) + inkOrbit(a, 0.28, 2.1) + vec2(4.7, 1.9), 3));
    vec2 wq = q + vec2(0.12 * radii.x * warp.x, 0.10 * radii.y * warp.y);

    float lower = 1.0 - smoothstep(-0.55, 0.10, wq.y / max(radii.y, 0.001));
    vec2 capQ = wq / radii;
    float cap = length(capQ) - 1.0;
    float boundary = inkFbmS(wq * vec2(3.0, 3.7) + inkOrbit(a, 0.34, 1.3), 4);
    float rag = inkRidged(wq * vec2(8.0, 10.5) + inkOrbit(a, 0.25, 2.6), 4);
    cap += (0.13 + 0.38 * lower) * boundary + 0.20 * lower * (rag - 0.5);

    // Two shallow lower lobes make the underside read as clustered cauliflower
    // rather than one circular noise blob.
    vec2 lobeScale = vec2(radii.x * 0.48, radii.y * 0.56);
    float lobeL = length((wq - vec2(-0.39 * radii.x, -0.34 * radii.y)) / lobeScale) - 1.0;
    float lobeR = length((wq - vec2( 0.39 * radii.x, -0.37 * radii.y)) / lobeScale) - 1.0;
    float sdf = inkSmin(cap, inkSmin(lobeL, lobeR, 0.20), 0.15);

    float shape = 1.0 - smoothstep(-0.05, 0.20, sdf);
    float edgeBand = smoothstep(-0.24, -0.02, sdf) * (1.0 - smoothstep(0.02, 0.38, sdf));

    float fibers = inkRidged(wq * vec2(13.0, 5.4) + inkOrbit(a, 0.29, 1.7), 4);
    float holes = smoothstep(0.10, 0.58,
        inkFbmS(wq * vec2(4.5, 6.0) + inkOrbit(a, 0.31, 3.4), 3));
    float interior = shape * (0.16 + 0.86 * pow(fibers, 1.35)) * (1.0 - 0.82 * holes);

    // Dense feeding core enters from the upper-center of the cap.
    float feedCore = shape
                   * (1.0 - smoothstep(radii.x * 0.10, radii.x * 0.34, abs(wq.x)))
                   * smoothstep(-0.45 * radii.y, 0.35 * radii.y, wq.y);

    float fringeNoise = pow(inkRidged(wq * vec2(10.5, 6.8) + inkOrbit(a, 0.24, 4.4), 3), 1.75);
    float fringe = edgeBand * fringeNoise * (0.30 + 0.70 * lower);

    // Sparse dragged skirt below the cap; it is intentionally translucent so
    // it reads as trailing ink instead of a second solid mass.
    float skirtMask = (1.0 - smoothstep(-0.45, 0.05, wq.y / max(radii.y, 0.001)))
                    * (1.0 - smoothstep(0.65, 1.20, abs(wq.x) / max(radii.x, 0.001)));
    float tailFade = exp(-max(-wq.y - radii.y * 0.25, 0.0) / max(radii.y * 1.35, 0.001));
    float skirt = skirtMask * fibers * 0.30 * (0.35 + 0.65 * shape) * tailFade;

    float mergeBoost = smoothstep(0.58, 0.82, u) * (1.0 - smoothstep(0.84, 0.98, u));
    float m = interior * (0.68 + 1.35 * feedCore)
            + 0.55 * fringe
            + skirt
            + shape * mergeBoost * 0.14;
    return inkSat(m * vis);
}

// Broad translucent washes — deliberately weak, only enough to tint water
// around existing ink structures.
float inkVeils(vec2 p, float a) {
    vec2 q = vec2(p.x * 0.50, p.y * 0.28);
    vec2 w = vec2(inkFbmS(q * 1.4 + inkOrbit(a, 0.28, 0.2), 3),
                  inkFbmS(q * 1.4 + inkOrbit(a, 0.28, 2.9) + vec2(5.2, 1.3), 3));
    float v = 0.5 + 0.5 * inkFbmS(q * 1.6 + 1.6 * w + inkOrbit(a, 0.32, 4.4), 4);
    float streak = 0.72 + 0.28 * inkFbmS(vec2(p.x * 8.0, p.y * 0.45)
                   + inkOrbit(a, 0.28, 3.7), 3);
    float leftBias = 0.62 + 0.38 * (1.0 - smoothstep(-0.55, 0.85, p.x));
    return v * v * streak * leftBias;
}

// Bottom accumulation — a permanent smoky sediment mass with bright holes,
// blue-grey shadowing and a living upper edge. Late in the cycle the sinking
// plume adds a temporary central bulge, then disappears into this residue.
float inkMurk(vec2 p, float a) {
    float u = inkCycleU(a);
    float edgeNoise = inkFbmS(vec2(p.x * 2.8, 4.0) + inkOrbit(a, 0.24, 2.2), 3);
    float slowSurge = 0.5 + 0.5 * sin(a - 0.4);
    float merge = smoothstep(0.56, 0.82, u) * (1.0 - smoothstep(0.84, 0.99, u));
    float centerBulge = merge * exp(-pow((p.x - inkPlumeCenter(a).x) / 0.34, 2.0));
    float edge = -0.60 - 0.09 * slowSurge + 0.12 * edgeNoise - 0.12 * centerBulge;
    float g = 1.0 - smoothstep(edge - 0.20, edge + 0.20, p.y);

    float n = inkBillow(p * vec2(3.0, 4.2) + inkOrbit(a, 0.26, 4.1));
    float holes = smoothstep(0.16, 0.64,
        inkFbmS(p * vec2(2.7, 3.8) + inkOrbit(a, 0.22, 5.3), 3));
    float wisps = inkRidged(p * vec2(5.5, 7.0) + inkOrbit(a, 0.20, 1.1), 3);
    float leftBias = 0.66 + 0.34 * (1.0 - smoothstep(-0.50, 0.70, p.x));
    float clumps = smoothstep(0.22, 0.76,
        inkBillow(p * vec2(2.1, 3.3) + inkOrbit(a, 0.18, 6.2), 3));
    float density = (0.25 + 0.62 * n + 0.20 * wisps)
                  * (0.52 + 0.48 * clumps)
                  * (1.0 - 0.62 * holes);
    return g * density * leftBias + centerBulge * 0.24 * g;
}

vec4 inkColor(vec2 uv) {
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = (uv - 0.5) * 2.0;
  p.x *= aspect;
  float a = (u_phase + u_time) * TAU;
  float u = inkCycleU(a);

  vec3 col = inkBackground(p, uv);
  vec2 pc = inkPlumeCenter(a);
  float wakeVis = inkPlumeVisibility(u);
  float webs = 0.62 * inkCloudWeb(p, a, vec2(-0.34, -0.18), vec2(0.38, 0.90), 2.1)
    + 0.34 * inkCloudWeb(p, a, vec2(0.10, -0.05), vec2(0.50, 0.72), 3.1)
    + 0.48 * inkCloudWeb(p, a, vec2(-0.08, 0.48), vec2(0.50, 0.30), 4.2)
    + wakeVis * 0.90 * inkCloudWeb(p, a, pc + vec2(0.0, -0.08), vec2(0.55, 0.48), 0.0);
  float dB = 0.15 * inkVeils(p, a)
    + 0.24 * inkThreads(p, a)
    + 0.46 * webs
    + 0.52 * inkTopRag(p, a)
    + inkBlackTrails(p, a)
    + 1.48 * inkPlume(p, a)
    + 0.82 * inkMurk(p, a)
    + 0.012 * (0.5 + 0.5 * inkFbmS(p * 1.1 + inkOrbit(a, 0.5, 5.0)));
  float dS = inkSepiaTrail(p, a);
  dB *= 0.4 + u_amount * 1.6;
  dS *= 0.4 + u_amount * 1.6;

  float sepA = 1.0 - exp(-2.55 * dS);
  vec3 sepCol = mix(
    vec3(0.50, 0.40, 0.32),
    INK_SEPIA,
    smoothstep(0.05, 0.55, dS));
  col = mix(col, sepCol, clamp(sepA, 0.0, 1.0));

  float inkA = 1.0 - exp(-3.65 * dB);
  vec3 ink = mix(INK_GRAY, INK_BLACK, smoothstep(0.06, 0.58, dB));
  float blueDepth = 1.0 - smoothstep(-0.85, -0.20, p.y);
  ink = mix(ink, vec3(0.025, 0.034, 0.060), blueDepth * 0.42 * inkA);
  col = mix(col, ink, clamp(inkA, 0.0, 1.0));
  col += (hash21(uv * u_resolution) - 0.5) * 0.009;
  return vec4(col, 1.0);
}

void main() {
  vec2 uv = v_uv;
  if (u_effect == 22) {
    fragColor = inkColor(uv);
    return;
  }
  if (u_hasSource < 0.5) {
    fragColor = vec4(0.0);
    return;
  }

  vec4 color;
  if (u_effect == 0) {
    color = sampleSource(flowUv(uv));
  } else if (u_effect == 1) {
    color = sampleSource(rippleUv(uv));
  } else if (u_effect == 2) {
    color = waveColor(uv);
  } else if (u_effect == 3) {
    color = swirlColor(uv);
  } else if (u_effect == 4) {
    color = kaleidoColor(uv);
  } else if (u_effect == 5) {
    float rgbShift = 0.0;
    color = glitchColor(uv, rgbShift);
  } else if (u_effect == 6) {
    color = chromaticColor(uv);
  } else if (u_effect == 7) {
    color = pixelateColor(uv);
  } else if (u_effect == 8) {
    color = halftoneColor(uv);
  } else if (u_effect == 9) {
    color = ditherColor(uv);
  } else if (u_effect == 10) {
    color = posterizeColor(uv);
  } else if (u_effect == 11) {
    color = edgeColor(uv);
  } else if (u_effect == 12) {
    color = chromeColor(uv);
  } else if (u_effect == 13) {
    color = grainColor(uv);
  } else if (u_effect == 14) {
    color = liquidColor(uv);
  } else if (u_effect == 15) {
    color = auraColor(uv);
  } else if (u_effect == 16) {
    color = prismColor(uv);
  } else if (u_effect == 17) {
    color = cylinderColor(uv);
  } else if (u_effect == 18) {
    color = flagColor(uv);
  } else if (u_effect == 19) {
    color = coilColor(uv);
  } else if (u_effect == 20) {
    color = stripesColor(uv);
  } else {
    color = ascensionColor(uv);
  }
  fragColor = color;
}
`;
