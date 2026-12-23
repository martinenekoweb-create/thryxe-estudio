import { watchVisibility } from '../../lib/visibility.ts';
import { createFlatPainter } from './flat.ts';
import { blank, INTERACTIVE, MODES, PIECES, type Camera, type Pose, type Stage } from './modes.ts';
import { createRenderer, type Painter } from './renderer.ts';
import { touch, type Frame, type View } from './view.ts';

/** Seconds the pieces have to take their places before a round starts. */
const LINE_UP = 0.85;
/** Above this many pixels the picture is drawn smaller and scaled up. */
const MAX_PIXELS = 2_600_000;
const AXES = ['pitch', 'yaw', 'zoom', 'x', 'y', 'z'] as const satisfies readonly (keyof Camera)[];

const root = document.querySelector<HTMLElement>('[data-field]');
if (root) {
  const lines = [...root.querySelectorAll<HTMLButtonElement>('[data-line]')];
  /** The line that was picked before the games were ready. */
  let wanted: number | null = null;
  let choose = (line: number): void => {
    wanted = line;
    press(lines, line);
  };
  lines.forEach((line, i) => line.addEventListener('click', () => choose(i)));
  // The shaders wait until the section is about to be seen.
  const approach = new IntersectionObserver(
    (entries) => {
      if (!entries.at(-1)!.isIntersecting) return;
      approach.disconnect();
      void mount(root, lines).then((play) => {
        choose = play;
        if (wanted !== null) play(wanted);
      });
    },
    { rootMargin: '100% 0px' },
  );
  approach.observe(root);
}

function press(lines: readonly HTMLElement[], current: number): void {
  lines.forEach((line, i) => line.setAttribute('aria-pressed', String(i === current)));
}

/** Prepares the games and returns how to choose one. */
async function mount(field: HTMLElement, lines: readonly HTMLElement[]): Promise<(line: number) => void> {
  const box = field.querySelector<HTMLElement>('[data-stage]')!;
  let canvas = box.querySelector('canvas')!;
  const replay = field.querySelector<HTMLButtonElement>('[data-replay]')!;
  const pause = field.querySelector<HTMLButtonElement>('[data-pause]')!;
  const pauseText = pause.textContent!;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** A canvas that has tried WebGL cannot go back to 2D, so a copy takes its place. */
  function flat(): Painter | null {
    const copy = canvas.cloneNode() as HTMLCanvasElement;
    canvas.replaceWith(copy);
    canvas = copy;
    return createFlatPainter(copy, getComputedStyle(field).getPropertyValue('--triangle').trim());
  }
  let painter = (await createRenderer(canvas)) ?? flat();
  canvas.addEventListener('webglcontextlost', () => {
    painter = flat();
    resize();
  });

  const stage: Stage = { x: 1, y: 1, pointer: { x: 0, y: 0 }, dice: new Float32Array(200) };
  const frame: Frame = { width: 1, height: 1, x: 0, y: 0, unit: 1, dark: 0 };
  const pieces: Pose[] = Array.from({ length: PIECES }, blank);
  const goal = blank();
  const camera: Camera = { pitch: 1, yaw: 0, zoom: 1, x: 0, y: 0, z: 0 };
  const speed: Camera = { pitch: 0, yaw: 0, zoom: 0, x: 0, y: 0, z: 0 };
  /** Where the visitor's pointer is, from -1 to 1, and where the camera thinks it is. */
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  let view: View | null = null;
  let mode = 0;
  /** Seconds since the round began; negative while the pieces line up. */
  let time = 0;
  /** Seconds since the last change of mode. */
  let age = 0;
  let sweep = 0;
  let last = 0;
  let handle = 0;
  let quality = 1;
  let slow = 0;
  let visible = false;
  let paused = false;
  /** Moves on by itself until the visitor takes over. */
  let auto = !still;
  let touched = 0;

  function start(next: number): void {
    const again = next === mode && age > 0;
    mode = next;
    age = again ? 0.6 : 0;
    time = again ? -0.4 : -LINE_UP;
    if (!again) sweep = -1.5;
    for (let i = 0; i < stage.dice.length; i++) stage.dice[i] = Math.random();
    press(lines, next);
    if (still) settle();
    else if (paused) setPaused(false);
    wake();
  }

  /** The last moment of a round, with everything already in place. */
  function settle(): void {
    time = MODES[mode]!.length * 0.9;
    age = 10;
    step(1e3);
  }

  function setPaused(value: boolean): void {
    paused = value;
    pause.textContent = value ? pause.dataset.resume! : pauseText;
    wake();
  }

  function resize(): void {
    const outer = canvas.getBoundingClientRect();
    const inner = box.getBoundingClientRect();
    if (outer.width < 1 || inner.width < 1) return;
    frame.width = outer.width;
    frame.height = outer.height;
    frame.x = inner.left - outer.left + inner.width / 2;
    frame.y = inner.top - outer.top + inner.height / 2;
    frame.unit = Math.min(inner.width, inner.height);
    frame.dark = inner.left - outer.left;
    stage.x = inner.width / frame.unit / 2;
    stage.y = inner.height / frame.unit / 2;
    const wanted = Math.min(devicePixelRatio || 1, 2);
    const scale = Math.min(wanted, Math.sqrt(MAX_PIXELS / (outer.width * outer.height))) * quality;
    canvas.width = Math.round(outer.width * scale);
    canvas.height = Math.round(outer.height * scale);
    if (still) settle();
    else step(0);
  }

  function step(dt: number): void {
    const now = Math.max(0, time);
    const { pose, camera: shot } = MODES[mode]!;

    if (mode === INTERACTIVE && !still && now - touched > 1.6) {
      const ease = 1 - Math.exp(-dt * 3);
      stage.pointer.x += (Math.sin(now * 1.15) * stage.x * 0.62 - stage.pointer.x) * ease;
      stage.pointer.y += (Math.sin(now * 1.9 + 0.6) * stage.y * 0.55 - stage.pointer.y) * ease;
    }

    // The camera is a heavy arm: it never starts nor stops all of a sudden.
    const next = shot(now, stage);
    lean.x += (lean.tx - lean.x) * (1 - Math.exp(-dt * 5));
    lean.y += (lean.ty - lean.y) * (1 - Math.exp(-dt * 5));
    next.yaw += lean.x * 0.09;
    next.pitch += lean.y * 0.06;
    const omega = 4.2;
    const decay = Math.exp(-omega * dt);
    for (const axis of AXES) {
      const away = camera[axis] - next[axis];
      const push = (speed[axis] + omega * away) * dt;
      camera[axis] = next[axis] + (away + push) * decay;
      speed[axis] = (speed[axis] - omega * push) * decay;
    }
    sweep += (Math.sin(now * 0.55) * 0.3 + lean.x * 0.22 - 0.04 - sweep) * (1 - Math.exp(-dt * 1.9));

    // Loose at first, so the pieces travel; then tight, so they keep up.
    const lift = still ? 0 : Math.sin(Math.PI * Math.min(1, age / 0.9)) * 0.17;
    for (let i = 0; i < PIECES; i++) {
      const piece = pieces[i]!;
      pose(i, now, stage, goal);
      const late = i === 0 ? 0 : ((i * 61) % 100) / 100;
      const grip = 1 - Math.exp(-dt * (3.2 + 22 * Math.min(1, Math.max(0, age - late * 0.22) / 1.05) ** 2));
      goal.z += lift * (0.25 + late);
      piece.x += (goal.x - piece.x) * grip;
      piece.y += (goal.y - piece.y) * grip;
      piece.z += (goal.z - piece.z) * grip;
      piece.size += (goal.size - piece.size) * grip;
      piece.depth += (goal.depth - piece.depth) * grip;
      piece.alpha += (goal.alpha - piece.alpha) * grip;
      // The two quaternions of a turn are the same turn: take the closest one.
      const [a, b] = [piece.turn, goal.turn];
      const side = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
      let length = 0;
      for (let k = 0; k < 4; k++) {
        a[k]! += (b[k]! * side - a[k]!) * grip;
        length += a[k]! ** 2;
      }
      length = Math.sqrt(length) || 1;
      for (let k = 0; k < 4; k++) a[k]! /= length;
    }
    view = painter?.draw({ camera, frame, pieces, sweep }) ?? null;
  }

  function tick(now: number): void {
    handle = 0;
    if (!visible || paused || document.hidden) return;
    const elapsed = now - last;
    const dt = Math.min(0.05, elapsed / 1000);
    last = now;
    time += dt;
    age += dt;
    step(dt);
    // Drop resolution once or twice if the device cannot keep up.
    slow = elapsed > 26 && elapsed < 200 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 40 && quality > 0.5) {
      quality *= 0.75;
      slow = 0;
      resize();
    }
    if (auto && time > MODES[mode]!.length) start((mode + 1) % MODES.length);
    handle ||= requestAnimationFrame(tick);
  }

  function wake(): void {
    if (still || handle || !visible || paused) return;
    last = performance.now();
    handle = requestAnimationFrame(tick);
  }

  function follow(event: PointerEvent): void {
    const area = canvas.getBoundingClientRect();
    const px = event.clientX - area.left;
    const py = event.clientY - area.top;
    if (event.pointerType === 'mouse') {
      lean.tx = (px / area.width) * 2 - 1;
      lean.ty = (py / area.height) * 2 - 1;
    }
    if (mode !== INTERACTIVE || !view) return;
    const at = touch(view, camera, frame, px, py);
    if (!at) return;
    stage.pointer.x = Math.min(stage.x, Math.max(-stage.x, at.x));
    stage.pointer.y = Math.min(stage.y, Math.max(-stage.y, at.y));
    touched = Math.max(0, time);
    auto = false;
    if (still) settle();
  }

  replay.addEventListener('click', () => {
    auto = false;
    start(mode);
  });
  pause.addEventListener('click', () => setPaused(!paused));
  pause.hidden = still;
  box.addEventListener('pointermove', follow);
  box.addEventListener('pointerdown', follow);
  box.addEventListener('pointerleave', () => {
    lean.tx = 0;
    lean.ty = 0;
  });
  box.addEventListener('click', () => {
    if (mode === INTERACTIVE) return;
    auto = false;
    start(mode);
  });
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(resize).observe(box);
  watchVisibility(
    box,
    (value) => {
      visible = value;
      wake();
    },
    { threshold: 0.25 },
  );

  Object.assign(camera, MODES[0]!.camera(0, stage));
  camera.zoom = 0.8;
  resize();
  // The first time, the pieces rise from the floor.
  for (let i = 0; i < PIECES; i++) {
    MODES[0]!.pose(i, 0, stage, pieces[i]!);
    pieces[i]!.z = -0.1;
    pieces[i]!.alpha = 0;
  }
  start(0);
  field.dataset.ready = '';
  return (line) => {
    auto = false;
    start(line);
  };
}
