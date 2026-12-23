import { attribute, createPrograms, type Program } from '../../lib/gl.ts';
import { FRAG, VERT } from './shaders.ts';
import { createZones } from './zones.ts';

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

const MAX_PIXELS = 3_200_000;
/** Size of the original picture once it repeats, in its own pixels, and half its diagonal. */
const ORIGINAL = { width: 1130, height: 1560, reach: 1148 } as const;
/** The folds go up slower than the page. */
const PACE = 0.42;

const canvas = document.querySelector<HTMLCanvasElement>('[data-halftone]');
if (canvas) {
  const say = (dots: 'live' | 'plain'): void => {
    document.documentElement.dataset.dots = dots;
  };
  canvas.addEventListener('webglcontextlost', () => {
    canvas.remove();
    say('plain');
  });
  mount(canvas).then(
    (drawn) => say(drawn ? 'live' : 'plain'),
    () => say('plain'),
  );
}

/**
 * The dot pattern behind the whole page. It is still while you read: the scroll is the wind that
 * moves its folds, and when it stops they settle and nothing is drawn any more. False when the
 * browser cannot draw it.
 */
async function mount(canvas: HTMLCanvasElement): Promise<boolean> {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!context) return false;
  const gl = context;
  const [programs, tone] = await Promise.all([
    createPrograms(gl, [[VERT, FRAG]]),
    fetch(canvas.dataset.halftone!)
      .then((response) => response.blob())
      .then((blob) => createImageBitmap(blob)),
  ]);
  if (!programs) return false;
  const [dots] = programs as [Program];

  gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  attribute(gl, dots, 'aCorner', 2, 0, 0);
  gl.useProgram(dots.program);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  for (const [unit, name] of ['uTone', 'uZones'].entries()) {
    gl.uniform1i(dots.at(name), unit);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const wrap = unit === 0 ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, unit === 0 ? gl.REPEAT : wrap);
  }
  gl.activeTexture(gl.TEXTURE0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, tone);
  gl.activeTexture(gl.TEXTURE1);

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  let width = 0;
  let height = 0;
  let cloth = { width: 0, height: 0 };
  let handle = 0;
  let last = 0;
  let before = scrollY;
  /** 1 = the page is moving, 0 = it has been still for a while. */
  let wind = 0;
  let time = 0;
  /** Redraws that are due although nothing scrolls: a text unfolds, a font arrives. */
  let due = 0;

  const zones = createZones(() => wake());

  function resize(): void {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (width * height)));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const size = clamp(0.5 + width / 3200, 0.6, 1.3);
    // From the upper left corner to the lower right one, the grid always turns the same.
    const bend = ORIGINAL.reach / (Math.hypot(width, height) / 2 / size);
    cloth.width = Math.max(width * 1.08, ORIGINAL.width * size);
    cloth.height = (cloth.width * ORIGINAL.height) / ORIGINAL.width;
    gl.uniform2f(dots.at('uStage'), width, height);
    gl.uniform1f(dots.at('uPixel'), 1 / scale);
    gl.uniform1f(dots.at('uSize'), size);
    gl.uniform1f(dots.at('uBend'), bend);
    zones.measure();
  }

  function draw(): void {
    const from = hero ? hero.getBoundingClientRect().bottom : -height;
    // Behind the opening nobody sees it.
    if (from >= height) return;
    zones.paint(width, height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, zones.columns, zones.rows, 0, gl.RG, gl.UNSIGNED_BYTE, zones.data);
    gl.uniform2f(dots.at('uMargin'), ...zones.margin);
    gl.uniform3f(dots.at('uCloth'), cloth.width, cloth.height, scrollY * (still ? 1 : PACE));
    gl.uniform1f(dots.at('uTime'), time);
    gl.uniform1f(dots.at('uFrom'), from);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function tick(now: number): void {
    handle = 0;
    if (gl.isContextLost()) return;
    const elapsed = Math.min(100, now - last);
    last = now;
    const moved = Math.abs(scrollY - before);
    before = scrollY;
    if (!still) {
      wind = Math.min(1, wind * Math.exp(-elapsed / 900) + moved / 700);
      time += (elapsed / 1000) * wind;
    }
    due -= elapsed;
    draw();
    if (wind > 0.02 || due > 0) handle ||= requestAnimationFrame(tick);
  }

  /** Draws for a moment, enough for what has changed to finish changing. */
  function wake(): void {
    due = 950;
    if (handle) return;
    last = performance.now();
    handle = requestAnimationFrame(tick);
  }

  new ResizeObserver(resize).observe(canvas);
  // A window that moves to a screen with other density keeps its size.
  addEventListener('resize', resize);
  // Texts change their width with the font and their place with the content.
  void document.fonts.ready.then(() => zones.measure());
  new ResizeObserver(() => zones.measure()).observe(document.body);
  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('click', wake);
  canvas.dataset.ready = '';
  return true;
}
