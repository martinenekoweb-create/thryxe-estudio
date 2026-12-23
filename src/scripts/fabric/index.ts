import { watchVisibility } from '../../lib/visibility.ts';
import { createRenderer, type Box } from './renderer.ts';
import { createRipples, type Ripples } from './ripples.ts';

const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
const smooth = (v: number): number => v * v * (3 - 2 * v);

/** Above this many pixels the picture is drawn smaller and scaled up. */
const MAX_PIXELS = 3_200_000;
/** Seconds the breeze takes to arrive. Until then the canvas looks like the picture under it. */
const ARRIVAL = 2.6;
/** Where the poster is brightest: the light rests there when nobody moves it. */
const REST = { x: 420, y: 330 } as const;

export interface Parts {
  hero: HTMLElement;
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  cloth: HTMLImageElement;
  word: SVGSVGElement;
}

/** The file that the browser chose, decoded away from the page. It comes from its cache. */
async function pixels(url: string): Promise<ImageBitmap> {
  const response = await fetch(url);
  return createImageBitmap(await response.blob());
}

/** The word in white over black, at the resolution of the screen. */
function drawWord(path: string, view: DOMRect, scale: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(view.width * scale);
  canvas.height = Math.ceil(view.height * scale);
  const context = canvas.getContext('2d', { alpha: false })!;
  context.scale(canvas.width / view.width, canvas.height / view.height);
  context.translate(-view.x, -view.y);
  context.fillStyle = '#fff';
  context.fill(new Path2D(path));
  return canvas;
}

/**
 * Brings the poster to life: its fabric moves with the air and with the pointer, and the scroll
 * raises the light behind it until nothing else is left.
 */
export async function mountFabric(
  { hero, stage, canvas, cloth, word }: Parts,
  onProgress: (progress: number) => void,
  burnAt: (progress: number) => number,
): Promise<boolean> {
  const veil = word.querySelector('pattern')!;
  const path = word.querySelector(':scope > path')!.getAttribute('d')!;
  const [renderer] = await Promise.all([createRenderer(canvas), cloth.decode()]);
  if (!renderer) return false;
  let shown = cloth.currentSrc;
  const pictures = {
    uCloth: shown,
    uVeil: veil.querySelector('image')!.href.baseVal,
    uDepth: word.dataset.word!,
  } as const;
  await Promise.all(
    (Object.keys(pictures) as (keyof typeof pictures)[]).map(async (name) =>
      renderer.show(name, await pixels(pictures[name])),
    ),
  );

  let width = 0;
  let height = 0;
  let quality = 1;
  let ripples: Ripples = createRipples(2, 2);
  let visible = true;
  let handle = 0;
  let start = 0;
  let last = 0;
  let slow = 0;
  let progress = 0;
  /** The pointer, from 0 to 1 on the stage. It is null until it moves over it. */
  let pointer: { x: number; y: number } | null = null;
  const lamp = { x: REST.x, y: REST.y, power: 0 };
  const lean = { x: 0, y: 0 };
  let poster: readonly [number, number, number] = [0, 0, 1];

  function arrange(): void {
    width = stage.clientWidth;
    height = stage.clientHeight;
    const corner = stage.getBoundingClientRect();
    const picture = cloth.getBoundingClientRect();
    const letters = word.getBoundingClientRect();
    const frame = word.viewBox.baseVal;
    const unit = letters.width / frame.width;
    poster = [letters.x - corner.x - frame.x * unit, letters.y - corner.y - frame.y * unit, unit];
    const view = new DOMRect(
      veil.x.baseVal.value,
      veil.y.baseVal.value,
      veil.width.baseVal.value,
      veil.height.baseVal.value,
    );
    const box: Box = [poster[0] + view.x * unit, poster[1] + view.y * unit, view.width * unit, view.height * unit];
    const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (width * height))) * quality;
    renderer!.show('uWord', drawWord(path, view, unit * scale));
    renderer!.arrange({
      width,
      height,
      scale,
      cloth: [picture.x - corner.x, picture.y - corner.y, picture.width, picture.height],
      word: box,
      poster,
    });
    // Square cells, about as many on a phone as on a desktop.
    const cell = Math.sqrt((width * height) / 5800);
    const columns = Math.max(16, Math.round(width / cell));
    const rows = Math.max(16, Math.round(height / cell));
    if (ripples.columns !== columns || ripples.rows !== rows) ripples = createRipples(columns, rows);
    wake();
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
    const elapsed = now - last;
    last = now;
    readProgress();
    const seconds = (now - start) / 1000;
    const ease = 1 - Math.exp(-elapsed / 260);
    const goal = pointer
      ? { x: (pointer.x * width - poster[0]) / poster[2], y: (pointer.y * height - poster[1]) / poster[2] }
      : { x: REST.x + Math.sin(seconds * 0.21) * 60, y: REST.y + Math.cos(seconds * 0.27) * 40 };
    lamp.x += (goal.x - lamp.x) * ease;
    lamp.y += (goal.y - lamp.y) * ease;
    lamp.power += ((pointer ? 0.75 : 0.3) - lamp.power) * ease;
    lean.x += ((pointer ? pointer.x - 0.5 : 0) * 9 - lean.x) * ease;
    lean.y += ((pointer ? pointer.y - 0.5 : 0) * 6 - lean.y) * ease;
    const arrived = smooth(clamp(seconds / ARRIVAL));
    ripples.advance(elapsed / 1000);
    renderer!.draw(
      {
        time: seconds,
        stir: arrived,
        burn: burnAt(progress),
        lamp: [lamp.x, lamp.y, lamp.power * arrived],
        lean: [lean.x * arrived, lean.y * arrived],
      },
      ripples,
    );

    // Drop resolution once or twice if the device cannot keep up.
    slow = elapsed > 26 && elapsed < 200 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 40 && quality > 0.5) {
      quality *= 0.75;
      slow = 0;
      arrange();
    }
    handle ||= requestAnimationFrame(tick);
  }

  function wake(): void {
    if (handle || !visible) return;
    last = performance.now();
    handle = requestAnimationFrame(tick);
  }

  /** Follows the pointer and leaves a wake behind it, deeper the faster it goes. */
  function stroke(event: PointerEvent): void {
    const corner = stage.getBoundingClientRect();
    const x = (event.clientX - corner.x) / width;
    const y = (event.clientY - corner.y) / height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    const from = pointer ?? { x, y };
    const far = Math.hypot((x - from.x) * width, (y - from.y) * height);
    const steps = Math.min(8, Math.ceil(far / 24));
    for (let i = 1; i <= steps; i++) {
      ripples.press(
        from.x + ((x - from.x) * i) / steps,
        from.y + ((y - from.y) * i) / steps,
        Math.min(3.4, far * 0.13),
      );
    }
    if (event.type === 'pointerdown') for (let i = 0; i < 4; i++) ripples.press(x, y, 3.4);
    if (event.pointerType === 'mouse') pointer = { x, y };
  }

  arrange();
  const observer = new ResizeObserver(arrange);
  observer.observe(stage);
  // The browser takes another file when the window grows or changes its shape.
  cloth.addEventListener('load', () => {
    if (cloth.currentSrc === shown) return;
    shown = cloth.currentSrc;
    void pixels(shown).then((image) => {
      renderer.show('uCloth', image);
      arrange();
    });
  });
  watchVisibility(hero, (value) => {
    visible = value;
    wake();
  });
  document.addEventListener('visibilitychange', wake);
  hero.addEventListener('pointermove', stroke, { passive: true });
  hero.addEventListener('pointerdown', stroke, { passive: true });
  hero.addEventListener('pointerleave', () => (pointer = null));
  canvas.addEventListener('webglcontextlost', () => hero.classList.add('is-static'));
  requestAnimationFrame(() => requestAnimationFrame(() => (canvas.dataset.ready = '')));
  return true;
}
