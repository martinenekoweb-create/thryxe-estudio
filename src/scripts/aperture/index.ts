import { watchVisibility } from '../../lib/visibility.ts';
import { BLADES } from '../../lib/emblem.ts';
import { createRenderer, type Frame } from './renderer.ts';

const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
const ramp = (v: number, from: number, to: number): number => clamp((v - from) / (to - from));
const smooth = (v: number): number => v * v * (3 - 2 * v);
const settle = (v: number): number => 1 - Math.pow(1 - v, 4);

/** Right edge of the words, not of the box that holds them. */
function textEnd(element: Element): number {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect().right;
}

const INTRO_SECONDS = 1.9;
/** Above this many pixels the picture is drawn smaller and scaled up. */
const MAX_PIXELS = 3_200_000;

/**
 * Hero emblem. Scroll opens it: the blades part, the light behind them grows until it
 * fills the screen, and that light is the background of the next section.
 */
export async function mountAperture(
  hero: HTMLElement,
  canvas: HTMLCanvasElement,
  onProgress: (progress: number) => void,
): Promise<boolean> {
  const renderer = await createRenderer(canvas);
  if (!renderer) return false;

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = canvas.parentElement!;
  const inner = stage.querySelector<HTMLElement>('.wrap')!;
  let padding = 0;
  let copyHeight = 0;
  let titleEnd = 0;
  let width = 0;
  let height = 0;
  let scale = 1;
  let quality = 1;
  let visible = true;
  let handle = 0;
  let start = 0;
  let last = 0;
  let slow = 0;
  let progress = 0;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  function resize(): void {
    width = stage.clientWidth;
    height = stage.clientHeight;
    padding = parseFloat(getComputedStyle(inner).paddingRight);
    copyHeight = inner.offsetHeight;
    titleEnd = Math.max(...[...inner.querySelectorAll('h1 .line')].map(textEnd));
    const wanted = Math.min(devicePixelRatio || 1, 2);
    scale = Math.min(wanted, Math.sqrt(MAX_PIXELS / (width * height))) * quality;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    if (still) paint(0);
    else wake();
  }

  /** Where the emblem rests: beside the copy on wide screens, in the space above it on tall ones. */
  function layout(): { x: number; y: number; r: number } {
    if (width / height > 0.95) {
      const right = (width + inner.clientWidth) / 2 - padding;
      // The lower left blade starts 0.9 radii from the centre: never closer than that to the title,
      // whose right half sticks out a little after the cut.
      const r = Math.min(height * 0.34, inner.clientWidth * 0.2, (right - titleEnd - 26) / 1.9);
      return { x: right - r, y: height * 0.465, r };
    }
    // The figure is 1.86 times as tall as its radius.
    const top = 76;
    const free = height - copyHeight - top - 12;
    const r = Math.min(width * 0.44, free / 1.86);
    return { x: width * 0.5, y: top + free / 2, r };
  }

  function paint(seconds: number): void {
    const rest = layout();
    const intro = still ? 1 : clamp(seconds / INTRO_SECONDS);
    const p = progress;

    const open = smooth(ramp(p, 0, 0.86));
    // While it opens, the emblem drifts to the middle and grows past the corners.
    const drawn = smooth(ramp(p, 0.04, 0.8));
    const x = rest.x + (width / 2 - rest.x) * drawn;
    const y = rest.y + (height / 2 - rest.y) * drawn;
    const reach = Math.hypot(width, height) / 2 / (1.02 * rest.r);
    const zoom = Math.exp(Math.log(Math.max(reach, 1)) * Math.pow(ramp(p, 0.06, 0.94), 1.35));
    const lit = smooth(ramp(intro, 0.18, 0.8));

    const drift = still ? 0 : Math.sin(seconds * 0.32) * 0.09;
    const frame: Frame = {
      width: canvas.width,
      height: canvas.height,
      centerX: x * scale,
      centerY: y * scale,
      radius: rest.r * zoom * scale,
      tiltX: pointer.y * 0.09 * (1 - open) - 0.05,
      tiltY: pointer.x * 0.13 * (1 - open) - 0.1 + (1 - settle(intro)) * 0.35,
      key: [0.02 + pointer.x * 0.42 + drift + (1 - lit) * 0.7, 0.34 - pointer.y * 0.25, 0.92],
      power: lit,
      iris: p <= 0 ? 0 : 0.62 * smooth(ramp(p, 0, 0.3)) + 0.72 * open,
      leak: smooth(ramp(p, 0, 0.35)),
      settled: smooth(ramp(p, 0.55, 0.95)),
      blue: smooth(ramp(intro, 0.72, 0.94)),
      room: 1,
      pieces: BLADES.map((blade, index) => {
        // The blue piece arrives last and closes the figure.
        const delay = blade.id === 'triangle' ? 0.34 : index * 0.035;
        const arrive = settle(ramp(intro, delay, delay + 0.58));
        const travel = blade.id === 'tee' ? 1.9 : 1.05;
        return {
          shift: (1 - arrive) * 0.62 + open * travel,
          turn: (1 - arrive) * -0.5 + open * -0.55,
        };
      }),
    };
    renderer!.draw(frame);
  }

  function tick(now: number): void {
    handle = 0;
    if (!visible || document.hidden) return;
    start ||= now;
    const elapsed = now - last;
    last = now;
    pointer.x += (pointer.tx - pointer.x) * 0.06;
    pointer.y += (pointer.ty - pointer.y) * 0.06;
    readProgress();
    paint((now - start) / 1000);

    // Drop resolution once or twice if the device cannot keep up.
    slow = elapsed > 26 && elapsed < 200 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 40 && quality > 0.5) {
      quality *= 0.75;
      slow = 0;
      resize();
    }
    handle ||= requestAnimationFrame(tick);
  }

  function readProgress(): void {
    const travel = hero.offsetHeight - height;
    const next = travel > 0 ? clamp(-hero.getBoundingClientRect().top / travel) : 0;
    if (next !== progress) onProgress(next);
    progress = next;
  }

  function wake(): void {
    if (still || handle || !visible) return;
    last = performance.now();
    handle = requestAnimationFrame(tick);
  }

  const sizes = new ResizeObserver(resize);
  sizes.observe(stage);
  sizes.observe(inner);
  // Its width changes when the font arrives.
  sizes.observe(inner.querySelector('h1')!);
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
  const wide = canvas.dataset.chamberWide;
  const tall = canvas.dataset.chamberTall;
  if (wide && tall) {
    const pick = () => (stage.clientWidth / Math.max(stage.clientHeight, 1) > 0.95 ? wide : tall);
    let shown = '';
    const load = async () => {
      const src = pick();
      if (src === shown) return;
      shown = src;
      const image = new Image();
      image.decoding = 'async';
      image.src = src;
      try {
        await image.decode();
        if (shown === src) renderer.setChamber(image);
      } catch {
        renderer.setChamber(null);
      }
      if (still) paint(0);
    };
    await load();
    new ResizeObserver(() => {
      void load();
    }).observe(stage);
  }
  canvas.dataset.ready = '';
  return true;
}
