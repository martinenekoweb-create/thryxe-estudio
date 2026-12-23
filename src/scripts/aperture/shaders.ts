/** Fullscreen backdrop: black, the light behind the iris and the halo of the blue piece. */
export const BACKDROP_VERT = `#version 300 es
in vec2 aCorner;
void main() { gl_Position = vec4(aCorner, 1.0, 1.0); }`;

export const BACKDROP_FRAG = `#version 300 es
precision highp float;
uniform vec2 uCenter;
uniform float uRadius;
uniform float uIris;
uniform float uLeak;
uniform float uSettled;
uniform float uRoom;
uniform vec2 uView;
uniform vec2 uPlate;
uniform sampler2D uChamber;
uniform vec3 uPaper;
uniform vec4 uHalo;
out vec4 color;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// Pointy-top hexagon, like the outline of the emblem.
float hexagon(vec2 p, float r) {
  p = abs(p);
  return max(p.x, p.x * 0.5 + p.y * 0.8660254) - r;
}

vec2 cover(vec2 uv) {
  float view = uView.x / max(uView.y, 1.0);
  float plate = uPlate.x / max(uPlate.y, 1.0);
  vec2 scale = view > plate ? vec2(1.0, plate / view) : vec2(view / plate, 1.0);
  return (uv - 0.5) * scale + 0.5;
}

void main() {
  vec2 p = (gl_FragCoord.xy - uCenter) / uRadius;
  float d = hexagon(p, uIris);
  float halo = uHalo.w * 0.34 / (1.0 + 26.0 * dot(p - uHalo.xy, p - uHalo.xy));
  halo *= smoothstep(1.5, 0.2, length(p - uHalo.xy));
  vec2 uv = cover(gl_FragCoord.xy / uView);
  vec3 room = texture(uChamber, uv).rgb;
  // The title sits on the quiet side of the hall.
  float quiet = mix(0.42, 1.0, smoothstep(0.08, 0.58, uv.x));
  float show = uRoom * (1.0 - smoothstep(0.0, 0.38, uLeak));
  vec3 c = room * quiet * show;
  c += vec3(0.0, 0.42, 0.55) * halo;
  c += uPaper * uLeak * 0.5 * exp(-max(d, 0.0) * 5.0);
  float px = 1.0 / uRadius;
  // A touch brighter in the middle until it becomes the page.
  vec3 light = mix(vec3(1.0), uPaper, max(uSettled, smoothstep(-uIris * 0.9, 0.0, d)));
  c = mix(c, light, smoothstep(px, -px, d) * step(0.001, uIris));
  c += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  color = vec4(c, 1.0);
}`;

export const PIECE_VERT = `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in float aFace;
uniform mat4 uProjection;
uniform mat4 uModel;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vLocal;
out float vFace;
void main() {
  vec4 world = uModel * vec4(aPosition, 1.0);
  vWorld = world.xyz;
  vNormal = mat3(uModel) * aNormal;
  vLocal = aPosition.xy;
  vFace = aFace;
  gl_Position = uProjection * world;
}`;

export const PIECE_FRAG = `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
in vec2 vLocal;
in float vFace;
uniform vec3 uEye;
uniform vec3 uKey;
uniform vec3 uTangent;
uniform float uPower;
uniform float uLeak;
uniform vec4 uBlue;
uniform float uGlass;
uniform vec2 uTriangle[3];
out vec4 color;

const vec3 CYAN = vec3(0.0, 0.66, 0.86);

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

float gloss(vec3 n, vec3 v, vec3 l, float power) {
  return pow(max(dot(n, normalize(v + l)), 0.0), power) * smoothstep(0.0, 0.25, dot(n, l));
}

vec3 toScreen(vec3 c) {
  c = max(c, 0.0);
  c = c * (1.0 + c * 0.18) / (1.0 + c * 0.42);
  return pow(c, vec3(1.0 / 2.2));
}

float band(float x, float width) {
  x /= width;
  return exp(-x * x);
}

// The room is a plane of softboxes facing the emblem. Brushing smears their reflection
// across the hairs, so on each face only the position along the hairs matters.
vec3 steel(vec3 n, vec3 v) {
  float front = step(0.9, vFace);
  float edge = step(0.4, vFace) * (1.0 - front);

  vec2 hairs = vec2(dot(vLocal, uTangent.xy), dot(vLocal, vec2(-uTangent.y, uTangent.x)));
  float grain = noise(vec2(hairs.x * 1.3, hairs.y * 190.0)) * 0.55 + noise(vec2(hairs.x * 5.0 + 7.0, hairs.y * 420.0)) * 0.45;

  vec3 t = normalize(uTangent - n * dot(uTangent, n));
  vec3 r = reflect(-v, n);
  vec2 hit = vWorld.xy + r.xy / max(r.z, 0.2) * 2.4;
  float along = dot(hit, t.xy) + (grain - 0.5) * 0.16;
  float key = band(along - uKey.x * 1.5, 0.42);
  float face = 0.1 + key * 0.86 + band(along + 1.02, 0.26) * 0.5 + band(along - 1.12, 0.2) * 0.42;
  face *= mix(0.74, 1.1, smoothstep(-0.9, 1.1, hit.y)) * (0.86 + 0.28 * grain);

  // Chamfers are polished: near lights, so the glint fades along each edge.
  float glint = gloss(n, v, normalize(vec3(-0.9, 1.7, 1.25) - vWorld), 20.0) * 1.7
    + gloss(n, v, normalize(vec3(1.7, 1.1, 1.2) - vWorld), 26.0) * 0.9
    + gloss(n, v, normalize(vec3(-1.9, -0.4, 1.1) - vWorld), 30.0) * 0.7
    + gloss(n, v, normalize(vec3(uKey.x * 1.6, -1.7, 1.0) - vWorld), 34.0) * 0.5;
  float machined = 0.012 + 0.05 * max(n.y, 0.0) + glint;

  vec3 c = vec3(0.95, 0.965, 0.985) * mix(machined * mix(0.22, 1.0, edge), face, front) * uPower;

  // Light coming through the opening grazes everything that looks at the centre.
  vec2 inward = -normalize(vWorld.xy + 1e-4);
  float graze = max(dot(n.xy, inward), 0.0) * (1.0 - front) + 0.05 * front;
  c += vec3(0.95) * graze * uLeak * 1.5 / (0.6 + dot(vWorld.xy, vWorld.xy));

  vec3 toBlue = uBlue.xyz - vWorld;
  float d2 = dot(toBlue, toBlue);
  c += CYAN * uBlue.w * max(dot(n, toBlue / sqrt(d2)), 0.0) * 0.12 / (0.05 + d2 * 2.6);
  return c;
}

// Cut glass: through the front you see the three back facets and the floor between them.
vec3 glass(vec3 n, vec3 v) {
  float front = step(0.9, vFace);
  float edge = step(0.4, vFace) * (1.0 - front);
  vec2 through = vLocal + v.xy / max(v.z, 0.2) * 0.12 + vec2(0.006, 0.014);
  vec3 d;
  for (int i = 0; i < 3; i++) {
    vec2 a = uTriangle[i], e = uTriangle[(i + 1) % 3] - a;
    d[i] = dot(through - a, vec2(e.y, -e.x)) / length(e);
  }
  float deep = max(d.x, max(d.y, d.z));
  float second = d.x + d.y + d.z - deep - min(d.x, min(d.y, d.z));
  float px = fwidth(deep) + 1e-5;
  // 0 on the rim, 1 at the heart of the piece.
  float heart = clamp(-deep / 0.185, 0.0, 1.0);

  // Each back facet bends the room its own way.
  vec3 facets = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    vec2 e = uTriangle[(i + 1) % 3] - uTriangle[i];
    vec2 facing = normalize(vec2(e.y, -e.x));
    float lit = 0.5 + 0.5 * dot(facing, normalize(vec2(-0.35 - uKey.x * 0.6, -0.9)));
    float run = dot(vLocal, normalize(e));
    float wave = 0.5 + 0.5 * sin(run * 9.0 + float(i) * 2.1 + uKey.x * 4.0 + heart * 3.0);
    vec3 tone = mix(vec3(0.0, 0.05, 0.085), vec3(0.01, 0.56, 0.74), clamp(lit * lit * 0.85 + wave * 0.3 - 0.05, 0.0, 1.0));
    tone *= mix(0.55, 1.2, smoothstep(0.0, 0.62, heart));
    facets = mix(facets, tone, step(deep - 1e-6, d[i]));
  }
  // The floor: deep at the bottom, lit from above, crossed by the reflection of the key light.
  float rise = smoothstep(-0.2, 0.2, vLocal.y * 0.9 + vLocal.x * 0.35 + uKey.x * 0.1);
  vec3 ground = mix(vec3(0.0, 0.17, 0.25), vec3(0.02, 0.66, 0.84), rise * rise * 0.9 + 0.1);
  float sheen = dot(vLocal, vec2(0.5, 0.866)) - 0.03 - uKey.x * 0.32;
  ground += vec3(0.3, 0.75, 0.8) * (band(sheen, 0.035) * 0.3 + band(sheen - 0.085, 0.012) * 0.22);
  const float INNER = -0.088;
  vec3 body = mix(ground, facets, smoothstep(INNER - px, INNER + px, deep));
  // Light collects in the edges: the floor outline and the three ridges.
  body += vec3(0.12, 0.7, 0.85) * band(deep - INNER, px * 1.1) * 0.5 * (0.35 + rise);
  body += vec3(0.1, 0.6, 0.75) * band(deep - second, px * 1.3) * step(INNER, deep) * 0.4;
  // And spills over the lower rim, opposite the lamp.
  body += CYAN * band(deep + 0.02, 0.026) * (1.0 - rise) * 0.55;

  float fresnel = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  float glint = gloss(n, v, normalize(vec3(-0.9, 1.7, 1.25) - vWorld), 26.0) * 1.3
    + gloss(n, v, normalize(vec3(1.7, 1.1, 1.2) - vWorld), 30.0) * 0.9
    + gloss(n, v, normalize(vec3(0.6, -1.7, 1.0) - vWorld), 34.0) * 0.7;
  vec3 rim = mix(vec3(0.0, 0.16, 0.22), vec3(0.0, 0.3, 0.4), edge) + CYAN * 0.35 * fresnel + vec3(0.6, 0.96, 1.0) * glint;
  vec3 c = mix(rim, body, front);
  return c * mix(0.03, 1.0, uBlue.w) * mix(0.2, 1.0, uPower);
}

void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(uEye - vWorld);
  vec3 c = uGlass > 0.5 ? glass(n, v) : steel(n, v);
  color = vec4(toScreen(c) + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;
