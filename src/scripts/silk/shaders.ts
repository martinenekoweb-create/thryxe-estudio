export const SILK_VERT = `#version 300 es
in vec2 aCorner;
uniform float uTime;
uniform vec2 uPointer;
uniform float uScroll;
uniform vec2 uView;
uniform vec2 uOrigin;
uniform vec2 uDraw;
out vec2 vImage;
out vec3 vNormal;
out float vFold;

vec2 imageAt(vec2 uv) {
  vec2 px = uv * uView;
  return (px - uOrigin) / uDraw;
}

float heightAt(vec2 uv) {
  vec2 image = imageAt(uv);
  // Letters stay readable: the cloth moves most away from the lockup.
  float away = smoothstep(0.16, 0.42, length((image - vec2(0.5, 0.52)) * vec2(1.15, 1.0)));
  float a = sin(uv.x * 6.2 + uTime * 0.7) * cos(uv.y * 4.4 - uTime * 0.46);
  float b = sin((uv.x * 1.4 + uv.y) * 8.5 - uTime * 0.52);
  float c = sin(uv.y * 10.0 - uv.x * 2.4 + uTime * 0.33);
  float curl = smoothstep(0.55, 1.0, abs(uv.x * 2.0 - 1.0)) * 0.35;
  return ((a * 0.5 + b * 0.32 + c * 0.18) * mix(0.04, 0.2, away) + curl * 0.05) * (1.0 - uScroll * 0.7);
}

void main() {
  vec2 uv = aCorner * 0.5 + 0.5;
  float h = heightAt(uv);
  float hx = heightAt(uv + vec2(0.01, 0.0));
  float hy = heightAt(uv + vec2(0.0, 0.01));
  vNormal = normalize(vec3((h - hx) * 8.0, (h - hy) * 8.0, 1.0));
  vFold = h;
  vImage = imageAt(uv);

  vec3 p = vec3(aCorner, h);
  p.xy += uPointer * 0.035 * (1.0 - uScroll);
  // A short camera, so the folds read as depth and not only as shading.
  float depth = 2.2 - p.z * 1.7;
  // The sheet is drawn past the edges, so a tall screen stays covered too.
  vec2 projected = p.xy * (2.35 / depth) * 1.12;
  projected *= 1.0 + uScroll * 0.06;
  gl_Position = vec4(projected, 0.0, 1.0);
  vec2 screen = projected * 0.5 + 0.5;
  vImage = (screen * uView - uOrigin) / uDraw;
}`;

export const SILK_FRAG = `#version 300 es
precision highp float;
in vec2 vImage;
in vec3 vNormal;
in float vFold;
uniform sampler2D uSilk;
uniform float uScroll;
uniform vec3 uPaper;
out vec4 color;

void main() {
  vec3 silk = texture(uSilk, clamp(vImage, 0.0, 1.0)).rgb;
  vec3 n = normalize(vNormal);
  vec3 lightDir = normalize(vec3(-0.42, 0.62, 0.78));
  float diffuse = max(dot(n, lightDir), 0.0);
  float sheen = pow(max(dot(n, normalize(lightDir + vec3(0.0, 0.0, 1.0))), 0.0), 18.0);
  float light = 0.62 + 0.46 * diffuse;
  vec3 c = silk * light + sheen * 0.16;
  c *= 0.94 + vFold * 0.8;
  c = mix(c, uPaper, smoothstep(0.42, 0.96, uScroll));
  color = vec4(c, 1.0);
}`;
