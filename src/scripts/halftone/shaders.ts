export const VERT = `#version 300 es
in vec2 aCorner;
out vec2 vAt;
void main() {
  vAt = vec2(aCorner.x, -aCorner.y) * 0.5 + 0.5;
  gl_Position = vec4(aCorner, 0.0, 1.0);
}`;

/**
 * The dot pattern of the studio, printed again at the size of the screen. The numbers of the grid
 * come from tools/brand/halftone.py, which measured them on the original picture.
 */
export const FRAG = `#version 300 es
precision highp float;

/** How much ink there is at each point. It repeats downwards. */
uniform sampler2D uTone;
/** Red: something to read here, no dots. Green: a black screen here, only dots. */
uniform sampler2D uZones;
/** How much that picture goes beyond the window. */
uniform vec2 uMargin;
/** Size of the window, in CSS pixels, and of a canvas pixel. */
uniform vec2 uStage;
uniform float uPixel;
/** CSS pixels for each pixel of the original, and how fast the grid turns. */
uniform float uSize;
uniform float uBend;
/** Width and height that the picture of the ink takes, and how far down it has moved. */
uniform vec3 uCloth;
uniform float uTime;
/** Where the opening ends. The dots are born below it. */
uniform float uFrom;
in vec2 vAt;
out vec4 color;

const vec3 PAPER = vec3(239.0 / 255.0);
/** Two families of rows. Their spacing and their angle change from corner to corner. */
const vec2 A = vec2(0.00927, 0.10975);
const vec2 B = vec2(0.10387, 0.04726);
const mat2 TURN_A = mat2(-1.172e-5, -1.378e-5, -1.378e-5, -1.915e-5);
const mat2 TURN_B = mat2(8.625e-6, 1.386e-5, 1.386e-5, 2.634e-5);

float inkAt(vec2 px) {
  vec2 at = vec2((px.x - uStage.x * 0.5) / uCloth.x + 0.5, (px.y + uCloth.z) / uCloth.y);
  at += 0.022 * vec2(
    sin(at.y * 5.1 + uTime * 0.90) + 0.6 * sin(at.x * 4.3 - at.y * 2.0 + uTime * 0.61),
    sin(at.x * 3.7 - uTime * 0.74) + 0.6 * sin(at.y * 6.2 + at.x * 1.7 - uTime * 0.53)
  );
  return texture(uTone, at).r;
}

void main() {
  vec2 px = vAt * uStage;
  vec2 zone = texture(uZones, (px + uMargin) / (uStage + 2.0 * uMargin)).rg;
  float ink = mix(inkAt(px), 1.0, zone.g) * smoothstep(0.0, uStage.y * 0.5, px.y - uFrom);
  /* Squared, so it is the size of the dots what goes down evenly. */
  ink *= (1.0 - zone.r) * (1.0 - zone.r);

  /* Distance to the closest crossing of two rows. */
  vec2 p = (px - uStage * 0.5) / uSize;
  vec2 turnA = uBend * (TURN_A * p);
  vec2 turnB = uBend * (TURN_B * p);
  vec2 rows = vec2(dot(p, A + turnA * 0.5), dot(p, B + turnB * 0.5));
  vec2 a = A + turnA;
  vec2 b = B + turnB;
  float cross = a.x * b.y - a.y * b.x;
  vec2 cell = fract(rows);
  float near = 1e6;
  for (int i = 0; i < 4; i++) {
    vec2 d = cell - vec2(float(i & 1), float(i >> 1));
    vec2 v = (d.x * vec2(b.y, -b.x) + d.y * vec2(-a.y, a.x)) / cross;
    near = min(near, dot(v, v));
  }

  float radius = sqrt(ink / (abs(cross) * 3.1416)) * (1.0 + 0.24 * smoothstep(0.62, 1.0, ink));
  float soft = 0.6 * uPixel / uSize;
  float dot = (1.0 - smoothstep(radius - soft, radius + soft, sqrt(near))) * smoothstep(0.35 * soft, 1.6 * soft, radius);
  /* Where everything is ink there is no gap left between the dots. */
  dot = max(dot, smoothstep(0.93, 0.99, ink));
  color = vec4(PAPER * (1.0 - dot), 1.0);
}`;
