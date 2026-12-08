// Ink in water — procedural reconstruction of a real footage segment.
// Reference: "Ink drops in water.ogv" (Wikimedia Commons), 58–74 s window.
// Structure: bold falling trails (black + one sepia), a grow-gated billowing
// plume, tangled residue webs, sparse hanging threads, translucent veils
// and bottom murk. Seamless loop: every animated term is periodic in
// `a = TAU * fract(iTime / LOOP)`.

#define DEBUG_MODE 0

// Library code below is bundled from shader-skills (MIT): https://github.com/gokayfem/shader-skills
// ---- shader-skills library: common ----
const float TAU = 6.28318530717959;
// Clamp to [0,1].
float saturate(float x) { return clamp(x, 0.0, 1.0); }
vec3 saturate(vec3 x) { return clamp(x, 0.0, 1.0); }

// ---- shader-skills library: hash ----
// PCG-style 1D integer hash.
uint pcgHash(uint v) {
    uint state = v * 747796405u + 2891336453u;
    uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
    return (word >> 22u) ^ word;
}
// 3D integer hash, three decorrelated outputs.
uvec3 pcg3d(uvec3 v) {
    v = v * 1664525u + 1013904223u;
    v.x += v.y * v.z;
    v.y += v.z * v.x;
    v.z += v.x * v.y;
    v ^= v >> 16u;
    v.x += v.y * v.z;
    v.y += v.z * v.x;
    v.z += v.x * v.y;
    return v;
}
// Map a uint to [0,1) using the top 24 bits, so the result can never round up to 1.0.
float uintToUnit(uint h) { return float(h >> 8u) * (1.0 / 16777216.0); }
vec2 uintToUnit(uvec2 h) { return vec2(h >> 8u) * (1.0 / 16777216.0); }
vec3 uintToUnit(uvec3 h) { return vec3(h >> 8u) * (1.0 / 16777216.0); }
vec4 uintToUnit(uvec4 h) { return vec4(h >> 8u) * (1.0 / 16777216.0); }
// Random float in [0,1) for an integer-valued input.
float hash11(float p) { return uintToUnit(pcgHash(uint(int(floor(p))))); }
// Random float in [0,1) for an integer-valued 2D input.
float hash12(vec2 p) {
    uvec2 q = uvec2(ivec2(floor(p)));
    return uintToUnit(pcgHash(q.x + pcgHash(q.y)));
}
// Random vec3 in [0,1)^3 for an integer-valued 3D input.
vec3 hash33(vec3 p) { return uintToUnit(pcg3d(uvec3(ivec3(floor(p))))); }

// ---- shader-skills library: noise ----
// Quintic fade 6t^5 - 15t^4 + 10t^3: C2-continuous interpolation weights for lattice noise.
vec2 quinticFade(vec2 f) { return f * f * f * (f * (f * 6.0 - 15.0) + 10.0); }
vec3 quinticFade(vec3 f) { return f * f * f * (f * (f * 6.0 - 15.0) + 10.0); }
// Derivative of quinticFade: 30 t^2 (t - 1)^2.
vec2 quinticFadeDeriv(vec2 f) { return 30.0 * f * f * (f * (f - 2.0) + 1.0); }
vec3 quinticFadeDeriv(vec3 f) { return 30.0 * f * f * (f * (f - 2.0) + 1.0); }
// Unit gradient for a 2D lattice point.
vec2 latticeGradient(vec2 cell) {
    float a = TAU * hash12(cell);
    return vec2(cos(a), sin(a));
}
// 2D gradient (Perlin-style) noise with analytic derivatives. Returns vec3(value, d/dx, d/dy). Gradient noise has less grid-aligned blockiness than value noise. Prefer it for fBm.
vec3 gradientNoiseD(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = quinticFade(f), du = quinticFadeDeriv(f);
    vec2 ga = latticeGradient(i);
    vec2 gb = latticeGradient(i + vec2(1.0, 0.0));
    vec2 gc = latticeGradient(i + vec2(0.0, 1.0));
    vec2 gd = latticeGradient(i + vec2(1.0, 1.0));
    float va = dot(ga, f);
    float vb = dot(gb, f - vec2(1.0, 0.0));
    float vc = dot(gc, f - vec2(0.0, 1.0));
    float vd = dot(gd, f - vec2(1.0, 1.0));
    float k = va - vb - vc + vd;
    float value = va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * k;
    vec2 deriv = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd)
               + du * (vec2(vb - va, vc - va) + u.yx * k);
    return vec3(value, deriv);
}
// 2D gradient noise.
float gradientNoise(vec2 p) { return gradientNoiseD(p).x; }
// Dot product of a hashed 3D gradient with the offset to its lattice corner.
float latticeGradDot(vec3 cell, vec3 corner, vec3 f) {
    vec3 g = hash33(cell + corner) * 2.0 - 1.0;
    return dot(g, f - corner);
}
// 3D gradient noise.
float gradientNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    vec3 u = quinticFade(f);
    return mix(mix(mix(latticeGradDot(i, vec3(0, 0, 0), f), latticeGradDot(i, vec3(1, 0, 0), f), u.x),
                   mix(latticeGradDot(i, vec3(0, 1, 0), f), latticeGradDot(i, vec3(1, 1, 0), f), u.x), u.y),
               mix(mix(latticeGradDot(i, vec3(0, 0, 1), f), latticeGradDot(i, vec3(1, 0, 1), f), u.x),
                   mix(latticeGradDot(i, vec3(0, 1, 1), f), latticeGradDot(i, vec3(1, 1, 1), f), u.x), u.y), u.z);
}
// 3D gradient noise with analytic derivatives. Returns vec4(value, d/dx, d/dy, d/dz); value equals gradientNoise(p). The trilinear blend is expanded as a polynomial in the fade weights, so the gradient is the same blend of the corner gradients plus the chain-rule term of the fade.
vec4 gradientNoiseD(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    vec3 u = quinticFade(f), du = quinticFadeDeriv(f);
    vec3 g000 = hash33(i) * 2.0 - 1.0;
    vec3 g100 = hash33(i + vec3(1, 0, 0)) * 2.0 - 1.0;
    vec3 g010 = hash33(i + vec3(0, 1, 0)) * 2.0 - 1.0;
    vec3 g110 = hash33(i + vec3(1, 1, 0)) * 2.0 - 1.0;
    vec3 g001 = hash33(i + vec3(0, 0, 1)) * 2.0 - 1.0;
    vec3 g101 = hash33(i + vec3(1, 0, 1)) * 2.0 - 1.0;
    vec3 g011 = hash33(i + vec3(0, 1, 1)) * 2.0 - 1.0;
    vec3 g111 = hash33(i + vec3(1, 1, 1)) * 2.0 - 1.0;
    float v000 = dot(g000, f);
    float v100 = dot(g100, f - vec3(1, 0, 0));
    float v010 = dot(g010, f - vec3(0, 1, 0));
    float v110 = dot(g110, f - vec3(1, 1, 0));
    float v001 = dot(g001, f - vec3(0, 0, 1));
    float v101 = dot(g101, f - vec3(1, 0, 1));
    float v011 = dot(g011, f - vec3(0, 1, 1));
    float v111 = dot(g111, f - vec3(1, 1, 1));
    // value = v000 + kx u.x + ky u.y + kz u.z + kxy u.x u.y + kyz u.y u.z + kzx u.z u.x + kxyz u.x u.y u.z
    float kx = v100 - v000, ky = v010 - v000, kz = v001 - v000;
    float kxy = v000 - v100 - v010 + v110;
    float kyz = v000 - v010 - v001 + v011;
    float kzx = v000 - v100 - v001 + v101;
    float kxyz = -v000 + v100 + v010 - v110 + v001 - v101 - v011 + v111;
    float value = v000 + kx * u.x + ky * u.y + kz * u.z
                + kxy * u.x * u.y + kyz * u.y * u.z + kzx * u.z * u.x + kxyz * u.x * u.y * u.z;
    vec3 grad = g000 + (g100 - g000) * u.x + (g010 - g000) * u.y + (g001 - g000) * u.z
              + (g000 - g100 - g010 + g110) * u.x * u.y
              + (g000 - g010 - g001 + g011) * u.y * u.z
              + (g000 - g100 - g001 + g101) * u.z * u.x
              + (-g000 + g100 + g010 - g110 + g001 - g101 - g011 + g111) * u.x * u.y * u.z
              + du * vec3(kx + kxy * u.y + kzx * u.z + kxyz * u.y * u.z,
                          ky + kxy * u.x + kyz * u.z + kxyz * u.x * u.z,
                          kz + kyz * u.y + kzx * u.x + kxyz * u.x * u.y);
    return vec4(value, grad);
}
const int FBM_MAX_OCTAVES = 12;
// Fractional Brownian motion over 2D gradient noise. Each octave is rotated to hide lattice alignment. persistence 0.5 is the classic look (H = 1). Lower is smoother, higher is rougher.
float fbm(vec2 p, int octaves, float lacunarity, float persistence) {
    const mat2 octaveRotation = mat2(0.8, 0.6, -0.6, 0.8);
    float sum = 0.0, amp = 1.0, norm = 0.0;
    for (int i = 0; i < FBM_MAX_OCTAVES; i++) {
        if (i >= octaves) break;
        sum += amp * gradientNoise(p);
        norm += amp;
        amp *= persistence;
        p = lacunarity * (octaveRotation * p) + vec2(17.13, -3.71);
    }
    return 1.4 * sum / norm;
}
// 2D fBm with the usual defaults (lacunarity 2.01 so octave peaks never re-align, persistence 0.5).
float fbm(vec2 p, int octaves) { return fbm(p, octaves, 2.01, 0.5); }
// fBm over 3D gradient noise.
float fbm(vec3 p, int octaves, float lacunarity, float persistence) {
    const mat3 octaveRotation = mat3(0.00, 0.80, 0.60,
                                     -0.80, 0.36, -0.48,
                                     -0.60, -0.48, 0.64);
    float sum = 0.0, amp = 1.0, norm = 0.0;
    for (int i = 0; i < FBM_MAX_OCTAVES; i++) {
        if (i >= octaves) break;
        sum += amp * gradientNoise(p);
        norm += amp;
        amp *= persistence;
        p = lacunarity * (octaveRotation * p) + vec3(17.13, -3.71, 5.29);
    }
    return sum / norm;
}
// Ridged multifractal: inverted |noise| creates sharp crests; each octave is weighted by the previous one, so detail gathers along ridges.
float ridgedFbm(vec2 p, int octaves) {
    const mat2 octaveRotation = mat2(0.8, 0.6, -0.6, 0.8);
    float sum = 0.0, amp = 0.5, weight = 1.0, norm = 0.0;
    for (int i = 0; i < FBM_MAX_OCTAVES; i++) {
        if (i >= octaves) break;
        float n = 1.0 - abs(gradientNoise(p) * 1.4);
        n *= n;
        sum += amp * n * weight;
        norm += amp;
        weight = clamp(n * 2.0, 0.0, 1.0);
        amp *= 0.5;
        p = 2.01 * (octaveRotation * p) + vec2(17.13, -3.71);
    }
    return sum / norm;
}
// Billowy multifractal: |noise| per octave makes puffy rounded lobes split by sharp creases (the inverse of ridgedFbm). Each octave is weighted by the previous one, so detail gathers on the lobes while the creases stay clean.
float billowFbm(vec2 p, int octaves) {
    const mat2 octaveRotation = mat2(0.8, 0.6, -0.6, 0.8);
    float sum = 0.0, amp = 0.5, weight = 1.0, norm = 0.0;
    for (int i = 0; i < FBM_MAX_OCTAVES; i++) {
        if (i >= octaves) break;
        float n = abs(gradientNoise(p) * 1.4);
        n = n * (2.0 - n);   // round the lobe tops, keep the creases sharp
        sum += amp * n * weight;
        norm += amp;
        weight = clamp(n * 1.5, 0.0, 1.0);
        amp *= 0.5;
        p = 2.01 * (octaveRotation * p) + vec2(17.13, -3.71);
    }
    return sum / norm;
}
float billowFbm(vec3 p, int octaves) {
    const mat3 octaveRotation = mat3(0.00, 0.80, 0.60,
                                     -0.80, 0.36, -0.48,
                                     -0.60, -0.48, 0.64);
    float sum = 0.0, amp = 0.5, weight = 1.0, norm = 0.0;
    for (int i = 0; i < FBM_MAX_OCTAVES; i++) {
        if (i >= octaves) break;
        float n = min(abs(gradientNoise(p)) * 1.4, 1.0);
        n = n * (2.0 - n);
        sum += amp * n * weight;
        norm += amp;
        weight = clamp(n * 1.5, 0.0, 1.0);
        amp *= 0.5;
        p = 2.01 * (octaveRotation * p) + vec3(17.13, -3.71, 5.29);
    }
    return sum / norm;
}

// Divergence-free 2D flow field: the curl of scalar gradient noise.
// Particles advected by it swirl without bunching up.
vec2 curlNoise(vec2 p) {
    vec3 n = gradientNoiseD(p);
    return vec2(n.z, -n.y);
}

// ---- shader ----
const float LOOP = 16.0;          // seconds per loop

// ---- art controls -------------------------------------------------------
const vec3  INK_BLACK = vec3(0.026, 0.024, 0.026);
const vec3  INK_GRAY  = vec3(0.190, 0.200, 0.235);
const vec3  INK_SEPIA = vec3(0.240, 0.165, 0.105);
const vec3  WATER_TOP = vec3(0.735, 0.765, 0.825);
const vec3  WATER_LOW = vec3(0.555, 0.600, 0.685);
// -------------------------------------------------------------------------

vec2 orbit(float a, float r, float phase) {
    return r * vec2(cos(a + phase), sin(a + phase));
}

float fbm3(vec3 p, int octaves) { return fbm(p, octaves, 2.01, 0.5); }

float softBand(float x, float width, float feather) {
    return 1.0 - smoothstep(width, width + feather, abs(x));
}

float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

float cycleU(float a) { return fract(a / TAU); }

float plumeGrow(float u) { return smoothstep(0.04, 0.30, u); }
float plumeDescend(float u) {
    return 0.75 * smoothstep(0.10, 0.40, u)
         + 0.25 * smoothstep(0.40, 0.85, u);
}
float plumeVisibility(float u) {
    return smoothstep(0.015, 0.10, u) * (1.0 - smoothstep(0.78, 0.975, u));
}

vec2 plumeCenter(float a) {
    float u = cycleU(a);
    float down = pow(plumeDescend(u), 0.82);
    return vec2(0.015 + 0.045 * sin(a + 0.5) + 0.025 * sin(2.0 * a + 1.8),
                mix(0.78, -0.58, down));
}

vec2 plumeRadii(float u) {
    float grow = plumeGrow(u);
    float down = plumeDescend(u);
    return vec2(mix(0.055, 0.39, grow) * (1.0 + 0.04 * down),
                mix(0.032, 0.14, grow) + 0.15 * down);
}

// Cool blue-grey tank water: vertical glass edges, long reflection streaks
// and a broad warm highlight at the upper-right rather than paper-white bokeh.
vec3 waterBackground(vec2 p, vec2 uv01) {
    vec3 col = mix(WATER_LOW, WATER_TOP, pow(uv01.y, 0.72));

    float vertical = fbm(vec2(uv01.x * 22.0, uv01.y * 0.75), 3);
    col += vec3(0.020, 0.026, 0.036) * vertical;

    float leftEdge = 1.0 - smoothstep(0.0, 0.13, uv01.x);
    float rightEdge = smoothstep(0.87, 1.0, uv01.x);
    col -= vec3(0.105, 0.100, 0.085) * leftEdge;
    col -= vec3(0.070, 0.068, 0.058) * rightEdge;

    float stripeBreak = 0.55 + 0.45 * fbm(vec2(uv01.x * 4.0, uv01.y * 5.0), 3);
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
    return saturate(col * (0.91 + 0.09 * vignette));
}

// -------------------------------------------------------------------------

// Ragged ink at the top edge where old trails and each fresh injection enter.
// It stays a torn strip, not a black ceiling.
float topRag(vec2 p, float a) {
    float edge = 0.90 + 0.035 * fbm(vec2(p.x * 3.2, 1.7) + orbit(a, 0.18, 1.2), 3);
    float m = smoothstep(edge, edge + 0.075, p.y);
    float lace = ridgedFbm(vec2(p.x * 10.0, p.y * 13.0) + orbit(a, 0.24, 3.0), 4);
    float lanes = 1.00 * softBand(p.x + 0.41, 0.16, 0.24)
                + 0.72 * softBand(p.x - 0.02, 0.11, 0.18)
                + 0.34 * softBand(p.x - 0.43, 0.10, 0.18);
    return m * (0.06 + 0.94 * clamp(lanes, 0.0, 1.0))
         * (0.50 + 0.50 * smoothstep(0.15, 0.78, lace));
}

// Tangled filament web confined to a soft region mask. The contour lines are
// clumped and vertically dragged so residue reads as ink being pulled down,
// not as an all-over cellular mesh.
float cloudWeb(vec2 p, float a, vec2 center, vec2 radii, float phase) {
    vec2 q = (p - center) / radii;
    vec2 maskWarp = vec2(
        fbm(q * 2.1 + orbit(a, 0.12, phase + 0.7), 2),
        fbm(q * 2.1 + orbit(a, 0.12, phase + 2.1) + vec2(4.8, 1.7), 2));
    float mask = 1.0 - smoothstep(0.50, 1.05, length(q + 0.34 * maskWarp));
    if (mask <= 0.0) return 0.0;
    vec2 flow = curlNoise(p * 1.7 + orbit(a, 0.24, phase));
    vec2 w = p * vec2(3.8, 2.15) + vec2(0.72, 1.10) * flow;
    float billow = billowFbm(w + orbit(a, 0.36, phase + 1.9), 4);
    float ridge = ridgedFbm(w * vec2(1.25, 0.72) + orbit(a, 0.22, phase + 2.7), 4);
    float cloud = smoothstep(0.18, 0.62, billow);
    float fiber = smoothstep(0.42, 0.86, ridge);
    float web = cloud * (0.76 + 0.24 * fiber);
    float clump = smoothstep(-0.10, 0.34,
        fbm(p * vec2(1.7, 2.6) + orbit(a, 0.28, phase + 4.0), 3));
    float broken = 0.42 + 0.58 * smoothstep(0.16, 0.72,
        ridgedFbm(p * vec2(6.5, 4.2) + orbit(a, 0.22, phase + 2.7), 3));
    return web * clump * broken * mask;
}

// Sparse short hanging filaments. They occupy separate bands and do not form
// a row of full-height parallel stripes.
float threads(vec2 p, float a) {
    float acc = 0.0;
    for (int i = 0; i < 6; i++) {
        float fi = float(i);
        float baseX = -0.68 + fi * 0.24 + 0.16 * (hash11(fi * 3.1 + 0.7) - 0.5);
        float wander = fbm(vec2(p.y * 1.2 + fi * 3.3, fi * 5.1), 3);
        float lane = baseX + 0.105 * wander
                   + 0.018 * sin(a + p.y * 1.1 + fi * 2.2);
        float x = p.x - lane;
        float w = 0.0032 + 0.0027 * hash11(fi * 4.3 + 1.1);
        float top = 0.58 - 0.72 * hash11(fi * 6.7 + 0.3);
        float bot = top - 0.42 - 0.55 * hash11(fi * 8.9 + 1.7);
        float span = smoothstep(bot, bot + 0.12, p.y)
                   * (1.0 - smoothstep(top - 0.10, top, p.y));
        float tube = 1.0 - smoothstep(w, w * 2.3, abs(x));
        float margin = (1.0 - smoothstep(w * 2.0, w * 6.0, abs(x))) * 0.30
            * smoothstep(0.45, 0.85, ridgedFbm(
                vec2(x * 42.0, p.y * 3.6) + orbit(a, 0.24, fi), 3));
        acc += (tube * 0.85 + margin) * span;
    }
    return acc;
}

// One rough falling trail. Lane position and width both change with depth;
// the tiny residual sway is periodic, but the dominant shape is irregular
// gravity-fed ink rather than a sine-wave ribbon.
float trailLane(vec2 p, float a, float fi, float baseX, float wBase,
                float swayPh) {
    float broadWander = fbm(vec2(p.y * 0.95 + fi * 5.0, fi * 2.3), 3);
    float fineWander = fbm(vec2(p.y * 3.8 + fi * 7.0, fi * 4.6), 2);
    float lane = baseX + 0.14 * broadWander + 0.032 * fineWander
               + 0.012 * sin(a + p.y * 1.0 + swayPh);
    float x = p.x - lane;
    float depth = (1.0 - p.y) * 0.5;
    float widthNoise = 0.72 + 0.48 * (0.5 + 0.5 * fbm(
        vec2(p.y * 2.1 + fi * 2.0, fi * 8.4), 3));
    float w = wBase * (0.72 + 0.88 * depth) * widthNoise;
    float tex = ridgedFbm(vec2(x * 28.0, p.y * 2.8) + orbit(a, 0.24, fi * 1.7), 4);
    float core = 1.0 - smoothstep(w * 0.38, w * 0.86, abs(x));
    float margin = (1.0 - smoothstep(w * 0.70, w * 4.20, abs(x)))
                 * smoothstep(0.20, 0.70, tex);
    float strand = 0.34 + 0.66 * ridgedFbm(
        vec2(x * 58.0, p.y * 2.35) + orbit(a, 0.22, fi * 2.9), 3);
    float continuity = 0.68 + 0.32 * smoothstep(-0.28, 0.30,
        fbm(vec2(p.y * 1.5 + fi * 1.9, fi * 3.8), 2));
    return (core * (0.58 + 0.62 * tex) * strand * 1.30 + margin * 0.58)
         * continuity;
}

// The fresh central feed is separate from the permanent left trail: it is a
// gravity-fed column that thickens downward and terminates inside the plume.
float feederColumn(vec2 p, float a) {
    float u = cycleU(a);
    float vis = plumeVisibility(u);
    if (vis <= 0.0) return 0.0;
    vec2 c = plumeCenter(a);
    vec2 r = plumeRadii(u);
    float bottom = c.y + r.y * 0.18;
    float down = clamp((1.0 - p.y) / max(1.0 - bottom, 0.001), 0.0, 1.0);
    float vertical = smoothstep(bottom - 0.05, bottom + 0.05, p.y);
    float lane = c.x
               + (0.055 + 0.095 * down) * fbm(vec2(p.y * 1.25, 3.1) + orbit(a, 0.16, 2.0), 3)
               + 0.018 * fbm(vec2(p.y * 4.6, 8.4) + orbit(a, 0.10, 4.2), 2)
               + 0.012 * sin(a + p.y * 1.6);
    float x = p.x - lane;
    float widthNoise = 0.58 + 0.72 * (0.5 + 0.5 * fbm(vec2(p.y * 2.5, 7.2), 3));
    float w = mix(0.0065, 0.0210, down) * widthNoise * (0.72 + 0.28 * vis);
    float tex = ridgedFbm(vec2(x * 44.0, p.y * 2.7) + orbit(a, 0.20, 5.5), 4);
    float strand = 0.38 + 0.62 * ridgedFbm(vec2(x * 68.0, p.y * 2.4) + orbit(a, 0.16, 6.8), 3);
    float core = 1.0 - smoothstep(w * 0.42, w * 0.90, abs(x));
    float feather = 1.0 - smoothstep(w * 0.8, w * 3.6, abs(x));
    return vertical * vis * (core * (0.62 + 0.58 * tex) * strand * 1.12 + feather * 0.30);
}

float blackTrails(vec2 p, float a) {
    // Permanent left column: continuous, rough, branched and top-to-bottom.
    float main = trailLane(p, a, 0.0, -0.40, 0.018, 1.9) * 1.12;
    float branch = trailLane(p, a, 2.0, -0.31, 0.007, 2.7) * 0.54
                 * (1.0 - smoothstep(0.12, 0.62, p.y))
                 * (1.0 - smoothstep(-0.72, -0.28, p.y));
    return main + branch + feederColumn(p, a) * 1.18;
}

// A branch in the right-hand sepia tree. slope spreads the branch sideways as
// it descends from its attachment height.
float sepiaBranch(vec2 p, float a, float seed, float rootX, float slope,
                  float width, float topY, float bottomY) {
    float yy = max(topY - p.y, 0.0);
    float lane = rootX + slope * yy
               + 0.040 * fbm(vec2(p.y * 1.6 + seed, seed * 2.7), 3)
               + 0.010 * sin(a + p.y * 1.4 + seed);
    float x = p.x - lane;
    float tex = ridgedFbm(vec2(x * 48.0, p.y * 4.0) + orbit(a, 0.20, seed), 3);
    float core = 1.0 - smoothstep(width, width * 2.0, abs(x));
    float feather = 1.0 - smoothstep(width * 1.5, width * 5.0, abs(x));
    float span = smoothstep(bottomY, bottomY + 0.10, p.y)
               * (1.0 - smoothstep(topY - 0.04, topY + 0.04, p.y));
    return (core * (0.55 + 0.58 * tex) + feather * 0.20) * span;
}

// Right-hand sepia column: a visible branching tree plus a broad translucent
// brown halo, rather than a single line pasted to the frame edge.
float sepiaTrail(vec2 p, float a) {
    float main = sepiaBranch(p, a, 4.0, 0.41, 0.055, 0.0075, 0.96, -0.86) * 1.25;
    float leftBranch = sepiaBranch(p, a, 5.0, 0.41, -0.135, 0.0058, 0.40, -0.35);
    float rightBranch = sepiaBranch(p, a, 6.0, 0.43, 0.150, 0.0048, 0.12, -0.58);
    float upperFork = sepiaBranch(p, a, 7.0, 0.40, -0.090, 0.0045, 0.70, 0.05) * 0.72;

    vec2 q = p - vec2(0.42, 0.05);
    float haz = fbm(q * vec2(4.2, 2.2) + orbit(a, 0.26, 2.2), 4);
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
float plume(vec2 p, float a) {
    float u = cycleU(a);
    float vis = plumeVisibility(u);
    if (vis <= 0.0) return 0.0;

    vec2 c = plumeCenter(a);
    vec2 radii = plumeRadii(u);
    vec2 q = p - c;

    vec2 warp = vec2(
        fbm(vec2(q.y * 4.2, q.x * 1.4) + orbit(a, 0.28, 0.8), 3),
        fbm(vec2(q.x * 3.8, q.y * 1.6) + orbit(a, 0.28, 2.1) + vec2(4.7, 1.9), 3));
    vec2 wq = q + vec2(0.12 * radii.x * warp.x, 0.10 * radii.y * warp.y);

    float lower = 1.0 - smoothstep(-0.55, 0.10, wq.y / max(radii.y, 0.001));
    vec2 capQ = wq / radii;
    float cap = length(capQ) - 1.0;
    float boundary = fbm(wq * vec2(3.0, 3.7) + orbit(a, 0.34, 1.3), 4);
    float rag = ridgedFbm(wq * vec2(8.0, 10.5) + orbit(a, 0.25, 2.6), 4);
    cap += (0.13 + 0.38 * lower) * boundary + 0.20 * lower * (rag - 0.5);

    // Two shallow lower lobes make the underside read as clustered cauliflower
    // rather than one circular noise blob.
    vec2 lobeScale = vec2(radii.x * 0.48, radii.y * 0.56);
    float lobeL = length((wq - vec2(-0.39 * radii.x, -0.34 * radii.y)) / lobeScale) - 1.0;
    float lobeR = length((wq - vec2( 0.39 * radii.x, -0.37 * radii.y)) / lobeScale) - 1.0;
    float sdf = smin(cap, smin(lobeL, lobeR, 0.20), 0.15);

    float shape = 1.0 - smoothstep(-0.05, 0.20, sdf);
    float edgeBand = smoothstep(-0.24, -0.02, sdf) * (1.0 - smoothstep(0.02, 0.38, sdf));

    float fibers = ridgedFbm(wq * vec2(13.0, 5.4) + orbit(a, 0.29, 1.7), 4);
    float holes = smoothstep(0.10, 0.58,
        fbm(wq * vec2(4.5, 6.0) + orbit(a, 0.31, 3.4), 3));
    float interior = shape * (0.16 + 0.86 * pow(fibers, 1.35)) * (1.0 - 0.82 * holes);

    // Dense feeding core enters from the upper-center of the cap.
    float feedCore = shape
                   * (1.0 - smoothstep(radii.x * 0.10, radii.x * 0.34, abs(wq.x)))
                   * smoothstep(-0.45 * radii.y, 0.35 * radii.y, wq.y);

    float fringeNoise = pow(ridgedFbm(wq * vec2(10.5, 6.8) + orbit(a, 0.24, 4.4), 3), 1.75);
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
    return saturate(m * vis);
}

// Broad translucent washes — deliberately weak, only enough to tint water
// around existing ink structures.
float veils(vec2 p, float a) {
    vec2 q = vec2(p.x * 0.50, p.y * 0.28);
    vec2 w = vec2(fbm(q * 1.4 + orbit(a, 0.28, 0.2), 3),
                  fbm(q * 1.4 + orbit(a, 0.28, 2.9) + vec2(5.2, 1.3), 3));
    float v = 0.5 + 0.5 * fbm(q * 1.6 + 1.6 * w + orbit(a, 0.32, 4.4), 4);
    float streak = 0.72 + 0.28 * fbm(vec2(p.x * 8.0, p.y * 0.45)
                   + orbit(a, 0.28, 3.7), 3);
    float leftBias = 0.62 + 0.38 * (1.0 - smoothstep(-0.55, 0.85, p.x));
    return v * v * streak * leftBias;
}

// Bottom accumulation — a permanent smoky sediment mass with bright holes,
// blue-grey shadowing and a living upper edge. Late in the cycle the sinking
// plume adds a temporary central bulge, then disappears into this residue.
float bottomMurk(vec2 p, float a) {
    float u = cycleU(a);
    float edgeNoise = fbm(vec2(p.x * 2.8, 4.0) + orbit(a, 0.24, 2.2), 3);
    float slowSurge = 0.5 + 0.5 * sin(a - 0.4);
    float merge = smoothstep(0.56, 0.82, u) * (1.0 - smoothstep(0.84, 0.99, u));
    float centerBulge = merge * exp(-pow((p.x - plumeCenter(a).x) / 0.34, 2.0));
    float edge = -0.60 - 0.09 * slowSurge + 0.12 * edgeNoise - 0.12 * centerBulge;
    float g = 1.0 - smoothstep(edge - 0.20, edge + 0.20, p.y);

    float n = billowFbm(vec3(p * vec2(3.0, 4.2), 0.0)
              + vec3(orbit(a, 0.26, 4.1), 0.0), 3);
    float holes = smoothstep(0.16, 0.64,
        fbm(p * vec2(2.7, 3.8) + orbit(a, 0.22, 5.3), 3));
    float wisps = ridgedFbm(p * vec2(5.5, 7.0) + orbit(a, 0.20, 1.1), 3);
    float leftBias = 0.66 + 0.34 * (1.0 - smoothstep(-0.50, 0.70, p.x));
    float clumps = smoothstep(0.22, 0.76,
        billowFbm(vec3(p * vec2(2.1, 3.3), 0.0) + vec3(orbit(a, 0.18, 6.2), 0.0), 3));
    float density = (0.25 + 0.62 * n + 0.20 * wisps)
                  * (0.52 + 0.48 * clumps)
                  * (1.0 - 0.62 * holes);
    return g * density * leftBias + centerBulge * 0.24 * g;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv   = (2.0 * fragCoord - iResolution.xy) / iResolution.y;
    vec2 uv01 = fragCoord / iResolution.xy;
    float a = TAU * fract(iTime / LOOP);
    float u = cycleU(a);

    vec3 col = waterBackground(uv, uv01);

    vec2 pc = plumeCenter(a);
    float wakeVis = plumeVisibility(u);
    float webs = 0.62 * cloudWeb(uv, a, vec2(-0.34, -0.18), vec2(0.38, 0.90), 2.1)
               + 0.34 * cloudWeb(uv, a, vec2(0.10, -0.05), vec2(0.50, 0.72), 3.1)
               + 0.48 * cloudWeb(uv, a, vec2(-0.08, 0.48), vec2(0.50, 0.30), 4.2)
               + wakeVis * 0.90 * cloudWeb(uv, a, pc + vec2(0.0, -0.08), vec2(0.55, 0.48), 0.0);

    float dB = 0.15 * veils(uv, a)
             + 0.24 * threads(uv, a)
             + 0.46 * webs
             + 0.52 * topRag(uv, a)
             + blackTrails(uv, a)
             + 1.48 * plume(uv, a)
             + 0.82 * bottomMurk(uv, a)
             + 0.012 * (0.5 + 0.5 * fbm3(vec3(uv * 1.1, 0.0)
                      + vec3(orbit(a, 0.5, 5.0), 0.0), 3));
    float dS = sepiaTrail(uv, a);

#if DEBUG_MODE == 1
    fragColor = vec4(vec3(saturate(dB), saturate(dS), 0.0), 1.0);
    return;
#endif

    float sepA = 1.0 - exp(-2.55 * dS);
    vec3 sepCol = mix(vec3(0.50, 0.40, 0.32), INK_SEPIA, smoothstep(0.05, 0.55, dS));
    col = mix(col, sepCol, saturate(sepA));

    float inkA = 1.0 - exp(-3.65 * dB);
    vec3 ink = mix(INK_GRAY, INK_BLACK, smoothstep(0.06, 0.58, dB));
    // Bottom ink keeps a cold blue cast even when it becomes nearly black.
    float blueDepth = 1.0 - smoothstep(-0.85, -0.20, uv.y);
    ink = mix(ink, vec3(0.025, 0.034, 0.060), blueDepth * 0.42 * inkA);
    col = mix(col, ink, saturate(inkA));

    col += (hash12(fragCoord) - 0.5) * 0.009;
    fragColor = vec4(col, 1.0);
}
