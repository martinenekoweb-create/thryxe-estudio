/**
 * A film that moves with the page. Every frame is a picture and all of them travel in one file
 * whose header says how many bytes each one takes, so a frame can be shown as soon as it has
 * arrived. tools/sequences/pack.py makes the files.
 *
 * The compressed frames stay in memory, about one megabyte, and only a few around the current
 * one are kept open: an open frame takes four megabytes.
 */
export interface Player {
  /** 0 is the first frame and 1 the last one. The picture follows, it does not jump. */
  seek(progress: number): void;
  /** Closes the open frames. What is on the canvas stays, and the next `seek` opens them again. */
  rest(): void;
  /** Stops for good. */
  stop(): void;
}

interface Film {
  width: number;
  height: number;
  type: string;
  /** Where each frame starts, and where the last one ends. */
  offsets: number[];
}

/** Frames being opened at once. */
const PARALLEL = 3;
/** Open frames kept in the direction of travel, and in the other one. */
const AHEAD = 7;
const BEHIND = 3;
/** How fast the picture catches up with the page, in radians per second. */
const PULL = 14;

const isSize = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value > 0;

/** Null while the header has not arrived. */
function readHeader(bytes: Uint8Array): Film | null {
  if (bytes.length < 4) return null;
  const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  if (bytes.length < 4 + length) return null;
  const header: unknown = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length)));
  const { width, height, type, sizes } = header as Record<string, unknown>;
  if (!isSize(width) || !isSize(height) || typeof type !== 'string' || !Array.isArray(sizes) || !sizes.every(isSize)) {
    throw new Error('This file is not a sequence');
  }
  let at = 4 + length;
  return { width, height, type, offsets: [at, ...sizes.map((size) => (at += size))] };
}

/** `onReady` runs once, when the right frame is on the canvas. If it never does, nothing is lost. */
export function createPlayer(canvas: HTMLCanvasElement, url: string, onReady: () => void): Player {
  const abort = new AbortController();
  const open = new Map<number, ImageBitmap>();
  const opening = new Set<number>();
  const broken = new Set<number>();
  let context: CanvasRenderingContext2D | null = null;
  let film: Film | null = null;
  let store = new Uint8Array(1 << 17);
  let filled = 0;

  let target = 0;
  let position = 0;
  let speed = 0;
  let direction = 1;
  let shown = -1;
  let active = false;
  let request = 0;
  let last = 0;

  function wake(): void {
    if (active && film && !request) request = requestAnimationFrame(step);
  }

  async function download(): Promise<void> {
    const response = await fetch(url, { signal: abort.signal });
    if (!response.ok || !response.body) return;
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      if (filled + value.length > store.length) {
        const larger = new Uint8Array(Math.max(store.length * 2, filled + value.length));
        larger.set(store.subarray(0, filled));
        store = larger;
      }
      store.set(value, filled);
      filled += value.length;
      if (!film && (film = readHeader(store.subarray(0, filled)))) {
        canvas.width = film.width;
        canvas.height = film.height;
        context = canvas.getContext('2d');
        // Each frame takes the place of the one before, transparent parts included.
        if (context) context.globalCompositeOperation = 'copy';
      }
      wake();
    }
  }

  /** How many frames `i` is ahead of the current one, in the direction of travel. */
  const ahead = (i: number, at: number): number => (i - at) * direction;
  const inReach = (i: number, at: number): boolean => ahead(i, at) >= -BEHIND && ahead(i, at) <= AHEAD;
  const current = (): number => Math.round(position * (film!.offsets.length - 2));

  function openAround(at: number): void {
    const { offsets, type } = film!;
    for (let step = 0; step <= AHEAD && opening.size < PARALLEL; step++) {
      for (const i of [at + step * direction, at - step * direction]) {
        const end = offsets[i + 1];
        if (end === undefined || end > filled || !inReach(i, at)) continue;
        if (open.has(i) || opening.has(i) || broken.has(i) || opening.size >= PARALLEL) continue;
        opening.add(i);
        createImageBitmap(new Blob([store.subarray(offsets[i], end)], { type }))
          .then(
            (picture) => {
              if (active && inReach(i, current())) open.set(i, picture);
              else picture.close();
            },
            () => broken.add(i),
          )
          .finally(() => {
            opening.delete(i);
            wake();
          });
      }
    }
  }

  function draw(at: number): void {
    let best = shown;
    for (const i of open.keys()) if (best < 0 || Math.abs(i - at) < Math.abs(best - at)) best = i;
    // The still picture is there until the right frame arrives, so the film never starts elsewhere.
    if (best === shown || !context || (shown < 0 && best !== at && !broken.has(at))) return;
    context.drawImage(open.get(best)!, 0, 0);
    const first = shown < 0;
    shown = best;
    if (first) onReady();
  }

  function step(now: number): void {
    request = 0;
    if (shown < 0) position = target;
    const time = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    // A critically damped spring, solved exactly: it moves the same at 30 and at 144 Hz.
    const gap = position - target;
    const push = (speed + PULL * gap) * time;
    const fade = Math.exp(-PULL * time);
    position = target + (gap + push) * fade;
    speed = (speed - PULL * push) * fade;
    const moving = Math.abs(position - target) > 0.0004 || Math.abs(speed) > 0.004;
    if (moving) direction = Math.sign(speed) || direction;
    else {
      position = target;
      speed = last = 0;
    }
    const at = current();
    for (const [i, picture] of open) {
      if (inReach(i, at)) continue;
      picture.close();
      open.delete(i);
    }
    openAround(at);
    draw(at);
    // When nothing moves, the next frame that opens wakes it up.
    if (moving) wake();
  }

  function rest(): void {
    active = false;
    cancelAnimationFrame(request);
    request = last = 0;
    for (const picture of open.values()) picture.close();
    open.clear();
  }

  // Without network there is still a picture on the page.
  download().catch(() => {});

  return {
    seek(progress) {
      target = Math.min(1, Math.max(0, progress));
      active = !abort.signal.aborted;
      wake();
    },
    rest,
    stop() {
      abort.abort();
      rest();
    },
  };
}
