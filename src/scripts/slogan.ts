import { attribute, createPrograms, type Program } from '../lib/gl.ts';
import { SLOGAN } from '../lib/slogan.ts';

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

const VERT = `#version 300 es
in vec2 aCorner;
out vec2 vAt;
void main() {
  vAt = vec2(aCorner.x, -aCorner.y) * 0.5 + 0.5;
  gl_Position = vec4(aCorner, 0.0, 1.0);
}`;

/** The reference is a square grid turned ten degrees. The more ink, the bigger the dot. */
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uDrawing;
uniform vec3 uInk;
/** Size of the canvas and distance between dots, both in its pixels. */
uniform vec2 uStage;
uniform float uPitch;
/** 1 = letters, 0 = a cloud of dots. */
uniform float uFocus;
in vec2 vAt;
out vec4 color;

const mat2 TURN = mat2(0.98481, 0.17365, -0.17365, 0.98481);

float inkAt(vec2 at) {
  float blur = 1.0 - uFocus;
  /* The first step of ink is left out: there the compression of the drawing leaves specks. */
  float ink = max(0.0, textureLod(uDrawing, at, 5.0 * blur).r - 0.025);
  /* The cloud fades out before the edge of the canvas. */
  vec2 edge = min(at, 1.0 - at) * vec2(textureSize(uDrawing, 0)) / ${SLOGAN.capital.toFixed(1)};
  return ink * mix(1.0, smoothstep(0.0, 0.8, min(edge.x, edge.y)), min(1.0, blur * 4.0)) * smoothstep(0.0, 0.5, uFocus);
}

void main() {
  vec2 p = (vAt * uStage) * TURN / uPitch;
  vec2 first = floor(p - 0.5) + 0.5;
  float soft = 0.6 / uPitch;
  float cover = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 dot = first + vec2(float(i & 1), float(i >> 1));
    float radius = 0.73 * sqrt(inkAt(TURN * dot * uPitch / uStage));
    /* A dot smaller than a pixel fades out instead of leaving a speck. */
    float size = smoothstep(0.35 * soft, 1.6 * soft, radius);
    cover = max(cover, size * (1.0 - smoothstep(radius - soft, radius + soft, length(p - dot))));
  }
  color = vec4(uInk * cover, cover);
}`;

const box = document.querySelector<HTMLElement>('[data-slogan]');
if (box) {
  const approach = new IntersectionObserver(
    (entries) => {
      if (!entries.at(-1)!.isIntersecting) return;
      approach.disconnect();
      const canvas = box.querySelector('canvas')!;
      const giveUp = (): void => {
        canvas.remove();
        box.dataset.plain = '';
      };
      canvas.addEventListener('webglcontextlost', giveUp);
      mount(box, canvas).then((drawn) => {
        if (!drawn) giveUp();
      }, giveUp);
    },
    { rootMargin: '100% 0px' },
  );
  approach.observe(box);
}

/** The letters come into focus as they come in, and then nothing moves. False when they cannot be drawn. */
async function mount(box: HTMLElement, canvas: HTMLCanvasElement): Promise<boolean> {
  const context = canvas.getContext('webgl2', { antialias: false, depth: false });
  if (!context) return false;
  const gl = context;
  const [programs, drawing] = await Promise.all([
    createPrograms(gl, [[VERT, FRAG]]),
    fetch(box.dataset.slogan!)
      .then((response) => response.blob())
      .then((blob) => createImageBitmap(blob)),
  ]);
  if (!programs) return false;
  const [print] = programs as [Program];

  gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  attribute(gl, print, 'aCorner', 2, 0, 0);
  gl.useProgram(print.program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, drawing);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const [red = 0, green = 0, blue = 0] = getComputedStyle(canvas)
    .color.match(/[\d.]+/g)!
    .map(Number);
  gl.uniform3f(print.at('uInk'), red / 255, green / 255, blue / 255);

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let focus = still ? 1 : 0;
  let handle = 0;
  let last = 0;

  /** Where the focus should be: nothing when they start to show, all of it when they can be seen whole. */
  function goal(): number {
    if (still) return 1;
    const { bottom, height } = canvas.getBoundingClientRect();
    return clamp(1 - (bottom - innerHeight) / (height * 0.75), 0, 1);
  }

  function draw(): void {
    gl.uniform1f(print.at('uFocus'), focus);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function resize(): void {
    const scale = Math.min(devicePixelRatio || 1, 3);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const capital = (canvas.clientHeight * SLOGAN.capital) / drawing.height;
    gl.uniform2f(print.at('uStage'), canvas.width, canvas.height);
    gl.uniform1f(print.at('uPitch'), (capital * scale) / clamp(capital / 6, 13, 24));
    draw();
  }

  function tick(now: number): void {
    handle = 0;
    const to = goal();
    if (to === focus || gl.isContextLost()) return;
    focus += (to - focus) * (1 - Math.exp(-Math.min(100, now - last) / 170));
    if (Math.abs(to - focus) < 0.004) focus = to;
    last = now;
    draw();
    handle = requestAnimationFrame(tick);
  }

  function wake(): void {
    if (handle) return;
    last = performance.now();
    handle = requestAnimationFrame(tick);
  }

  new ResizeObserver(resize).observe(canvas);
  addEventListener('resize', resize);
  addEventListener('scroll', wake, { passive: true });
  wake();
  canvas.dataset.ready = '';
  return true;
}
