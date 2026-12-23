import { watchVisibility } from '../../lib/visibility.ts';
import { attribute, createPrograms } from '../../lib/gl.ts';
import { SILK_FRAG, SILK_VERT } from './shaders.ts';

const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
const PAPER: [number, number, number] = [239 / 255, 239 / 255, 239 / 255];
const COLS = 72;
const ROWS = 96;

/**
 * The lockup has to stay whole and above the words. On a wide screen the poster
 * cannot fill the height without cropping THRYXE, so the cloth continues past it.
 * Origin is from the bottom left, in CSS pixels, matching the shader.
 */
function placePoster(
  viewW: number,
  viewH: number,
  imageW: number,
  imageH: number,
  frame: { originX: number; originY: number; drawW: number; drawH: number },
): void {
  const aspect = imageW / imageH;
  // Full width, so THRYXE is never cropped and the sides never repeat the wordmark.
  const drawW = viewW;
  const drawH = drawW / aspect;
  frame.drawW = drawW;
  frame.drawH = drawH;
  frame.originX = 0;
  if (drawH <= viewH) {
    // Tall screen: the poster sits under the header and the words stay below STUDIOS.
    const imageTop = viewH - Math.max(48, viewH * 0.055);
    frame.originY = imageTop - drawH;
  } else {
    // Wide screen: crop the empty cloth, keep the lockup, and leave the lower fold for the words.
    const windowTop = 0.355;
    frame.originY = viewH - drawH * (1 - windowTop);
  }
}

function mesh(): { data: Float32Array; index: Uint16Array } {
  const data = new Float32Array((COLS + 1) * (ROWS + 1) * 2);
  let at = 0;
  for (let y = 0; y <= ROWS; y++) {
    for (let x = 0; x <= COLS; x++) {
      data[at++] = (x / COLS) * 2 - 1;
      data[at++] = (y / ROWS) * 2 - 1;
    }
  }
  const index = new Uint16Array(COLS * ROWS * 6);
  let i = 0;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const a = y * (COLS + 1) + x;
      const b = a + 1;
      const c = a + COLS + 1;
      const d = c + 1;
      index[i++] = a;
      index[i++] = c;
      index[i++] = b;
      index[i++] = b;
      index[i++] = c;
      index[i++] = d;
    }
  }
  return { data, index };
}

/**
 * The hero cloth. The brand picture is the texture; the mesh gives it depth,
 * and scroll washes it into the paper of the next section.
 */
export async function mountSilk(
  hero: HTMLElement,
  canvas: HTMLCanvasElement,
  onProgress: (progress: number) => void,
): Promise<boolean> {
  const source = canvas.dataset.silk;
  if (!source) return false;
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!context) return false;
  const gl = context;

  const programs = await createPrograms(gl, [[SILK_VERT, SILK_FRAG]]);
  if (!programs) return false;
  const program = programs[0]!;

  const image = new Image();
  image.decoding = 'async';
  image.src = source;
  try {
    await image.decode();
  } catch {
    return false;
  }

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

  const { data, index } = mesh();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  attribute(gl, program, 'aCorner', 2, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = canvas.parentElement!;
  let width = 0;
  let height = 0;
  const frame = { originX: 0, originY: 0, drawW: 1, drawH: 1 };
  let progress = 0;
  let visible = true;
  let handle = 0;
  let start = 0;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  function resize(): void {
    width = stage.clientWidth;
    height = stage.clientHeight;
    placePoster(width, height, image.naturalWidth, image.naturalHeight, frame);
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    paint(still ? 0 : (performance.now() - (start || performance.now())) / 1000);
  }

  function paint(seconds: number): void {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program.program);
    gl.bindVertexArray(vao);
    gl.uniform1f(program.at('uTime'), still ? 0 : seconds);
    gl.uniform2f(program.at('uPointer'), pointer.x, pointer.y);
    gl.uniform1f(program.at('uScroll'), progress);
    gl.uniform2f(program.at('uView'), width, height);
    gl.uniform2f(program.at('uOrigin'), frame.originX, frame.originY);
    gl.uniform2f(program.at('uDraw'), frame.drawW, frame.drawH);
    gl.uniform3f(program.at('uPaper'), ...PAPER);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(program.at('uSilk'), 0);
    gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
  }

  function readProgress(): void {
    const travel = hero.offsetHeight - height;
    const next = travel > 0 ? clamp(-hero.getBoundingClientRect().top / travel) : 0;
    if (next !== progress) onProgress(next);
    progress = next;
  }

  function tick(now: number): void {
    handle = 0;
    if (!visible || document.hidden) return;
    start ||= now;
    pointer.x += (pointer.tx - pointer.x) * 0.06;
    pointer.y += (pointer.ty - pointer.y) * 0.06;
    readProgress();
    paint((now - start) / 1000);
    handle = requestAnimationFrame(tick);
  }

  function wake(): void {
    if (still || handle || !visible) return;
    handle = requestAnimationFrame(tick);
  }

  new ResizeObserver(resize).observe(stage);
  watchVisibility(hero, (value) => {
    visible = value;
    wake();
  });
  document.addEventListener('visibilitychange', wake);
  if (!still && matchMedia('(hover: hover)').matches) {
    addEventListener(
      'pointermove',
      (event) => {
        pointer.tx = (event.clientX / innerWidth) * 2 - 1;
        pointer.ty = (event.clientY / innerHeight) * 2 - 1;
      },
      { passive: true },
    );
  }
  canvas.addEventListener('webglcontextlost', () => hero.classList.add('is-static'));
  resize();
  canvas.dataset.ready = '';
  wake();
  return true;
}
