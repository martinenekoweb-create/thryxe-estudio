export const VERT = `#version 300 es
in vec2 aCorner;
out vec2 vAt;
void main() {
  vAt = vec2(aCorner.x, -aCorner.y) * 0.5 + 0.5;
  gl_Position = vec4(aCorner, 0.0, 1.0);
}`;

/**
 * The fabric hangs in front of a light, and the word between both. The light goes through the
 * fabric but not through the word, so when it grows it burns the fabric first and then eats the
 * word from its edges until only the light is left.
 */
export const FRAG = `#version 300 es
precision highp float;

uniform sampler2D uCloth;
/** What the poster shows inside the letters: the veils that pass in front of them. */
uniform sampler2D uVeil;
uniform sampler2D uWord;
/** Distance to the edge of the letters: 0 = 4 px outside, 1 = 14 px inside. */
uniform sampler2D uDepth;
uniform sampler2D uRipples;
/** Left, top, width and height, in CSS pixels. */
uniform vec4 uClothBox;
uniform vec4 uWordBox;
uniform vec2 uStage;
/** Corner of the poster on the stage, and what one of its pixels measures there. */
uniform vec3 uPoster;
uniform float uTime;
/** 0 = as still as the picture underneath, 1 = in the breeze. */
uniform float uStir;
/** 0 = the poster, 1 = only light. */
uniform float uBurn;
/** Where the light stands, in pixels of the poster, and how strong it is. */
uniform vec3 uLamp;
/** The word is behind the fabric: it moves less than what is in front when you lean. */
uniform vec2 uLean;
in vec2 vAt;
out vec4 color;

const float PAPER = 239.0 / 255.0;

float wave(vec2 q, vec2 way, float size, float pace, float start) {
  return cos(dot(q, way) * 6.2832 / size + uTime * 6.2832 / pace + start);
}

/** Slope of the long waves that the breeze sends through the fabric. */
vec2 breeze(vec2 q) {
  q += 46.0 * vec2(sin(q.y / 170.0 + uTime * 0.17), sin(q.x / 210.0 - uTime * 0.13));
  float gust = 0.65 + 0.35 * sin(q.x / 420.0 - uTime * 0.38);
  return gust * (
    vec2(0.86, 0.50) * wave(q, vec2(0.86, 0.50), 430.0, 9.0, 0.4) * 0.40 +
    vec2(-0.35, 0.94) * wave(q, vec2(-0.35, 0.94), 290.0, 7.0, 2.1) * 0.30 +
    vec2(0.60, -0.80) * wave(q, vec2(0.60, -0.80), 640.0, 13.0, 4.0) * 0.38 +
    vec2(0.97, -0.24) * wave(q, vec2(0.97, -0.24), 185.0, 5.3, 1.2) * 0.14
  );
}

vec2 ripples() {
  vec2 cell = 1.0 / vec2(textureSize(uRipples, 0));
  return vec2(
    texture(uRipples, vAt + vec2(cell.x, 0.0)).r - texture(uRipples, vAt - vec2(cell.x, 0.0)).r,
    texture(uRipples, vAt + vec2(0.0, cell.y)).r - texture(uRipples, vAt - vec2(0.0, cell.y)).r
  );
}

float grain(vec2 at) {
  return fract(52.9829189 * fract(dot(at, vec2(0.06711056, 0.00583715))));
}

void main() {
  vec2 px = vAt * uStage;
  vec2 q = (px - uPoster.xy) / uPoster.z;

  vec2 slope = breeze(q) * uStir + ripples();
  slope /= sqrt(1.0 + dot(slope, slope));
  vec2 moved = px + (slope * 13.0 + uLean) * uPoster.z;
  float cloth = texture(uCloth, (moved - uClothBox.xy) / uClothBox.zw, -0.7).r;
  float veil = texture(uVeil, (moved - uWordBox.xy) / uWordBox.zw).r;
  /* A slope catches the light on one side and loses it on the other. */
  float relief = 1.0 + dot(slope, vec2(-0.42, -0.62)) - 0.22 * dot(slope, slope);

  /* The light spreads from where it stands, and also comes up from the next section. */
  float far = distance(q, uLamp.xy);
  float burn = uBurn * (1.25 + 0.5 * smoothstep(0.45, 1.0, vAt.y)) - 0.25 * min(far / 620.0, 1.0) * min(uBurn * 4.0, 1.0);
  burn = clamp(burn, 0.0, 1.0);
  float glow = uLamp.z * exp(-far * far / 26000.0);
  float open = exp2(burn * burn * 9.0) - 1.0;
  /* Not even the blackest fold stops it. */
  float lit = 1.0 - pow(1.0 - clamp(cloth * relief, burn * 0.03, 1.0), 1.0 + glow + open);

  /* It goes round the letters and thins them, sooner where the fabric in front is clearer. */
  vec2 at = (px - uLean * 0.35 * uPoster.z - uWordBox.xy) / uWordBox.zw;
  float eaten = smoothstep(0.42, 1.0, burn + (cloth - 0.55) * 0.3 * burn);
  float inside = texture(uDepth, at).r * 18.0 - 4.0;
  float soft = 0.8 + 3.2 * eaten;
  float left = smoothstep(-soft, soft, inside - eaten * 18.0 + soft * (1.0 - eaten));
  float solid = texture(uWord, at).r * mix(1.0, left, min(eaten * 12.0, 1.0));
  float shut = 1.0 - pow(1.0 - clamp(veil * relief, 0.0, 1.0), 1.0 + eaten * 5.0);

  float tone = mix(lit, shut, solid);
  tone = max(tone, smoothstep(0.86, 1.0, uBurn));
  tone *= mix(1.0, PAPER, smoothstep(0.1, 0.9, burn));
  color = vec4(vec3(tone + (grain(gl_FragCoord.xy) - 0.5) / 255.0), 1.0);
}`;
