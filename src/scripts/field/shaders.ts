/** What both programs share: colour, noise and the way out to the screen. */
const COMMON = `#version 300 es
precision highp float;
const vec3 CYAN = vec3(0.0, 0.58, 0.87);
uniform vec2 uResolution;
uniform float uDark;
uniform vec4 uBlue;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec3 toScreen(vec3 c) {
  c = max(c, 0.0);
  c = c * (1.0 + c * 0.18) / (1.0 + c * 0.42);
  return pow(c, vec3(1.0 / 2.2));
}

// The room ends before the canvas does, so nothing is ever cut by a straight edge.
float curtain() {
  vec2 p = gl_FragCoord.xy / uResolution;
  vec2 d = smoothstep(vec2(0.0), vec2(0.09, 0.07), min(p, 1.0 - p));
  return d.x * d.y;
}

// Light can only be added to the black: on the paper it would leave a ghost.
float onBlack() {
  return uDark > 0.0 ? smoothstep(uDark, uDark + 0.06, gl_FragCoord.x / uResolution.x) : 1.0;
}
`;

export const PIECE_VERT = `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in float aFace;
in vec4 iPlace;
in vec4 iTurn;
in vec3 iLook;
uniform mat4 uCamera;
uniform float uMirror;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vLocal;
out float vFace;
flat out vec2 vLook;

vec3 rotate(vec3 v, vec4 q) {
  return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}

void main() {
  vec3 p = iPlace.xyz + rotate(aPosition * vec3(1.0, 1.0, iLook.y) * iPlace.w, iTurn);
  vWorld = p;
  // Nobody lays two pieces exactly alike: a couple of degrees make the metal come alive.
  float seed = float(gl_InstanceID);
  vec2 lean = fract(sin(vec2(seed * 12.9898, seed * 78.233)) * 43758.5453) - 0.5;
  vNormal = rotate(normalize(aNormal + vec3(lean * 0.11 * (1.0 - iLook.z), 0.0)), iTurn);
  vLocal = aPosition.xy;
  vFace = aFace;
  vLook = iLook.xz;
  // The floor is a mirror: everything is drawn again, upside down.
  gl_Position = uCamera * vec4(p.xy, p.z * uMirror, 1.0);
}`;

export const PIECE_FRAG = `${COMMON}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vLocal;
in float vFace;
flat in vec2 vLook;
uniform vec3 uEye;
uniform mat3 uAxes;
uniform float uSweep;
uniform float uMirror;
uniform float uMirrorPower;
out vec4 color;

float band(float x, float width) {
  x /= width;
  return exp(-x * x);
}

// A dark studio seen from the camera: a row of lamps overhead, one strip behind that draws the
// far edges, a weak fill from the front and the floor below.
float room(vec3 r, float soft) {
  float across = r.x * 1.25 + r.z * 0.22;
  float overhead = smoothstep(-0.12, 0.5, r.y);
  float lamps = band(across - uSweep, 0.15 + soft) * 1.35
    + band(across - uSweep + 0.5, 0.08 + soft) * 0.5
    + band(across - uSweep - 0.56, 0.1 + soft) * 0.42
    + 0.06;
  float behind = (1.0 - smoothstep(-0.98, -0.72, r.z)) * smoothstep(-0.35, 0.1, r.y) * 1.7;
  float front = smoothstep(0.55, 1.0, r.z) * 0.2;
  float floor_ = (1.0 - smoothstep(-0.7, 0.1, r.y)) * 0.05;
  float strips = (smoothstep(0.72, 0.95, -r.x) * 0.7 + smoothstep(0.8, 0.97, r.x) * 0.45) * smoothstep(-0.5, 0.1, r.y);
  return lamps * overhead + behind + front + floor_ + strips;
}

void main() {
  vec3 n = normalize(vNormal);
  vec3 eye = vec3(uEye.xy, uEye.z * uMirror);
  vec3 v = normalize(eye - vWorld);
  vec3 r = uAxes * reflect(-v, n);
  float facing = max(dot(n, v), 0.0);
  float edge = step(0.4, vFace) * step(vFace, 0.9);
  float front = step(0.9, vFace);
  vec3 c;

  if (vLook.y > 0.5) {
    // Blue glass: lit from inside, deeper at the base, with the lamps running over it.
    float rise = clamp(vLocal.y * 0.5 + 0.42 + vLocal.x * 0.12, 0.0, 1.0);
    vec3 body = mix(vec3(0.0, 0.2, 0.36), vec3(0.03, 0.74, 1.02), smoothstep(0.0, 0.95, rise));
    vec2 p = abs(vLocal);
    float inside = max(p.x * 0.8660254 + vLocal.y * 0.5, -vLocal.y);
    body *= mix(1.0, 0.72, smoothstep(0.17, 0.2, inside) * (1.0 - smoothstep(0.2, 0.42, inside)));
    body += CYAN * band(inside - 0.19, 0.02) * 0.7;
    float shine = room(r, 0.0);
    float fresnel = 0.06 + 0.94 * pow(1.0 - facing, 4.0);
    c = body * mix(0.62, 1.0, front) + vec3(0.75, 0.97, 1.0) * shine * mix(0.16, 0.5, edge) + CYAN * fresnel * 0.5;
  } else {
    float metal = room(r, mix(0.0, 0.05, front));
    c = vec3(0.93, 0.95, 0.98) * metal * mix(mix(0.5, 1.0, edge), 0.88, front);
    c += vec3(0.02) * (1.0 - facing);
    // The blue piece lights whatever is close.
    vec3 to = uBlue.xyz - vWorld;
    float d2 = dot(to, to);
    vec3 l = to / sqrt(d2 + 1e-5);
    float lit = max(dot(n, l), 0.0) * 0.55 + pow(max(dot(reflect(-v, n), l), 0.0), 7.0) * 1.1;
    c += CYAN * uBlue.w * lit * 0.0105 / (0.004 + d2);
  }

  c *= vLook.x * curtain();
  // The light above is linear and the screen is not: with the same curve, what fades also fades over the paper.
  float presence = pow(min(vLook.x, 1.0) * curtain(), 1.0 / 2.2);
  if (uMirror < 0.0) {
    c *= uMirrorPower * exp(-max(vWorld.z, 0.0) * 4.2) * onBlack();
    presence = 0.0;
  }
  color = vec4(toScreen(c) + (hash(gl_FragCoord.xy) - 0.5) / 255.0, presence);
}`;

export const FLOOR_VERT = `#version 300 es
in vec2 aCorner;
uniform mat4 uCamera;
out vec2 vFloor;
void main() {
  vFloor = aCorner * 2.6;
  gl_Position = uCamera * vec4(vFloor, 0.0, 1.0);
}`;

/** Light on the floor. It is added to what is already there. */
export const FLOOR_FRAG = `${COMMON}
in vec2 vFloor;
out vec4 color;
void main() {
  vec2 to = vFloor - uBlue.xy;
  float d2 = dot(to, to);
  float reach = uBlue.z * uBlue.z;
  vec3 c = CYAN * uBlue.w * 0.003 /(0.012 + reach * 0.7 + d2) * (1.0 - smoothstep(0.1, 1.1, d2));
  c += vec3(0.0075) * exp(-dot(vFloor, vFloor) * 1.7);
  c *= curtain() * onBlack();
  // Added in screen space over black, which is what the floor is made of.
  color = vec4(pow(c, vec3(1.0 / 1.7)) * 0.62 + (hash(gl_FragCoord.xy) - 0.5) / 255.0 * step(0.0004, c.g), 0.0);
}`;
