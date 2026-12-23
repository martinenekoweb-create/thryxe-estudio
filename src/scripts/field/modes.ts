/**
 * Seven ways to play with the same pieces. A mode is a pure function: given a piece and the
 * time since the round started, it says where that piece should be. Piece 0 is the blue one;
 * the other 360 are steel.
 *
 * One unit is the shorter side of the stage. X goes right, Y away from the viewer and Z up
 * from a black, polished floor.
 */
export const PIECES = 361;

export interface Stage {
  /** Half the width and half the height of the stage. */
  x: number;
  y: number;
  /** Where the visitor points, on the floor. */
  pointer: { x: number; y: number };
  /** Random numbers of this round, all in 0..1. */
  dice: Float32Array;
}

export interface Pose {
  x: number;
  y: number;
  z: number;
  /** Centre to corner. */
  size: number;
  /** Thickness, compared with a standard piece. */
  depth: number;
  /** Brightness; the room is black, so 0 is invisible. */
  alpha: number;
  /** Orientation as a quaternion. */
  turn: [number, number, number, number];
}

export interface Camera {
  /** 0 looks straight down, PI / 2 looks at the horizon. */
  pitch: number;
  yaw: number;
  zoom: number;
  /** Point of the scene that stays in the middle of the picture. */
  x: number;
  y: number;
  z: number;
}

export interface Mode {
  /** Seconds a round lasts. */
  length: number;
  camera(t: number, stage: Stage): Camera;
  pose(i: number, t: number, stage: Stage, out: Pose): void;
}

const TAU = Math.PI * 2;
/** The angle of a play button. */
const PLAY = Math.PI / 2;
const DEGREE = Math.PI / 180;
const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (v: number): number => v * v * (3 - 2 * v);
const view = (pitch: number, yaw: number, zoom: number, x = 0, y = 0, z = 0): Camera => ({
  pitch: pitch * DEGREE,
  yaw: yaw * DEGREE,
  zoom,
  x,
  y,
  z,
});

export const blank = (): Pose => ({ x: 0, y: 0, z: 0, size: 0, depth: 1, alpha: 0, turn: [0, 0, 0, 1] });

/** `angle` 0 points away from the viewer and PI / 2 to the right, like the hands of a clock. */
function put(out: Pose, x: number, y: number, z: number, size: number, alpha: number, angle: number, depth = 1): void {
  out.x = x;
  out.y = y;
  out.z = z;
  out.size = size;
  out.alpha = alpha;
  out.depth = depth;
  tip(out, angle, 0, 0);
}

/** Lays the piece flat pointing at `angle`, then tips it over the horizontal axis (ax, ay). */
function tip(out: Pose, angle: number, amount: number, ax: number, ay = 0): void {
  const bz = Math.sin(-angle / 2);
  const bw = Math.cos(angle / 2);
  const s = Math.sin(amount / 2);
  const w = Math.cos(amount / 2);
  out.turn[0] = ax * s * bw + ay * s * bz;
  out.turn[1] = ay * s * bw - ax * s * bz;
  out.turn[2] = w * bz;
  out.turn[3] = w * bw;
}

/** The future is a fan of paths that closes as the blue piece climbs. */
const prediction: Mode = {
  length: 5.8,
  camera: (t) => view(74, -24 + t * 3.2, 1.02, 0, 0, 0.27),
  pose(i, t, { x, dice }, out) {
    const left = -x * 0.95;
    const span = x * 1.75;
    const height = (q: number): number =>
      0.035 + 0.46 * Math.pow(q, 1.7) + 0.075 * Math.sin(q * 7 + dice[0]! * TAU) * q * (1.1 - q * 0.5);
    const drift = (q: number): number => 0.16 * Math.sin(q * 3.4 + dice[1]! * TAU) * q;
    const head = smooth(clamp(t / 4.7)) * 0.96 + 0.04;
    const slope = (q: number): number => Math.atan2(height(q + 0.01) - height(q - 0.01), span * 0.02);
    if (i === 0) {
      put(out, left + head * span, drift(head), height(head), 0.05, 1, PLAY - slope(head), 1.3);
      return tip(out, PLAY - slope(head), 74 * DEGREE, 1);
    }
    if (i <= 120) {
      // The trail stands on the floor like a bar chart of what already happened.
      const q = (i - 0.5) / 120;
      const passed = q < head - 0.012;
      const at = Math.min(q, head);
      put(out, left + at * span, drift(at), height(at), passed ? 0.018 : 0, 0.95, 0, 1.6);
      return tip(out, PLAY - slope(at), 74 * DEGREE, 1);
    }
    const branch = (i - 121) % 12;
    const step = (Math.floor((i - 121) / 12) + 1) / 20;
    const q = head + (1 - head) * step;
    const turn = (branch / 12) * TAU + 0.3;
    const open = (q - head) * (0.42 + 0.1 * Math.sin(branch * 2.4));
    const bend = 1 + 0.35 * Math.sin((q - head) * 7 + branch * 1.7);
    put(
      out,
      left + q * span,
      drift(head) + (drift(q) - drift(head)) * 0.3 + Math.cos(turn) * open * bend,
      Math.max(0.02, height(head) + (height(q) - height(head)) * 0.45 + Math.sin(turn) * open * 0.8 * bend),
      0.0098,
      0.8 * (1 - step * 0.62),
      0,
    );
    tip(out, PLAY, 74 * DEGREE, 1);
  },
};

/** A clock of dominoes that falls in three seconds. */
const quick: Mode = {
  length: 4.6,
  camera: (t) => view(50, -16 + t * 5, 1.04, 0, 0, 0.01),
  pose(i, t, _stage, out) {
    const lap = 3;
    const over = t > lap + 0.35;
    if (i === 0) {
      if (over) {
        put(out, 0, 0, 0.12, 0.13, 1, PLAY, 1.2);
        return tip(out, PLAY, 34 * DEGREE, 1);
      }
      const a = clamp(t / lap) * TAU;
      return put(out, Math.sin(a) * 0.355, Math.cos(a) * 0.355, 0.1, 0.05, 1, a + PLAY, 1.2);
    }
    const ring = (i - 1) % 3;
    const at = Math.floor((i - 1) / 3) / 120;
    const a = at * TAU;
    const r = 0.44 - ring * 0.085;
    const size = 0.034 - ring * 0.0055;
    const since = t - at * lap;
    // Falling speeds up, like anything that falls, and rests on the next one.
    const fall = clamp(since / 0.26);
    const rise = over ? smooth(clamp((t - lap - 0.35 - ring * 0.08) / 0.5)) : 0;
    const lean = mix(90, 17, fall * fall * (1 - rise)) * DEGREE;
    const forward = Math.cos(lean) * size * 0.5;
    const sin = Math.sin(a);
    const cos = Math.cos(a);
    put(out, sin * r + cos * forward, cos * r - sin * forward, Math.sin(lean) * size * 0.5 + 0.004, size, 1, 0, 0.8);
    tip(out, a + PLAY, lean, -sin, -cos);
  },
};

const COLUMNS = 30;
const ROWS = 12;
/** Triangles that fit together and cover a rectangle. Returns [x, y, size, angle]. */
function tile(i: number, { x, y }: Stage, out: [number, number, number, number]): void {
  const size = Math.min((x * 2.02) / ((COLUMNS + 1) * 0.866), (y * 2.3) / (ROWS * 1.5));
  const column = (i - 1) % COLUMNS;
  const row = Math.floor((i - 1) / COLUMNS);
  const up = (column + row) % 2 === 0;
  out[0] = (column - (COLUMNS - 1) / 2) * 0.866 * size;
  out[1] = (row - (ROWS - 1) / 2) * 1.5 * size + (up ? -0.25 : 0.25) * size;
  out[2] = size;
  out[3] = up ? 0 : Math.PI;
}
const here: [number, number, number, number] = [0, 0, 0, 0];
const there: [number, number, number, number] = [0, 0, 0, 0];

/** The whole floor spins, and a wave uncovers which piece it was. */
const instant: Mode = {
  length: 4,
  camera: (t) => view(mix(38, 47, smooth(clamp(t / 2.6))), 14 - t * 3, 1.03, 0, 0, 0.02),
  pose(i, t, stage, out) {
    const { dice } = stage;
    const spin = 1.15;
    // Away from the edges, so the wave has somewhere to go.
    const winner = 1 + COLUMNS * (3 + Math.floor(dice[0]! * 6)) + 6 + Math.floor(dice[1]! * 18);
    tile(winner, stage, there);
    if (i === 0) {
      if (t > spin) {
        const up = smooth(clamp((t - spin) / 0.7));
        put(out, there[0], there[1], mix(0.05, 0.2, up), there[2] * mix(1, 2.1, up), 1, PLAY, 1.2);
        return tip(out, PLAY, 42 * DEGREE * up, 1);
      }
      const guess = 1 + Math.floor(dice[2 + Math.floor(t * 8)]! * (PIECES - 1));
      tile(guess, stage, here);
      return put(out, here[0], here[1], 0.075, here[2] * 1.05, 1, here[3], 1.2);
    }
    tile(i, stage, here);
    const [x, y, size, angle] = here;
    if (t < spin) {
      const beat = t * 3.4 + dice[i % 200]! * 2;
      const flip = (Math.floor(beat) + smooth(clamp((beat % 1) * 1.9))) * Math.PI;
      put(out, x, y, 0.022 + Math.abs(Math.sin(flip)) * size * 0.7, size * 0.93, 1, angle);
      return tip(out, angle, flip, dice[(i * 7) % 200]! > 0.5 ? 1 : 0.5, dice[(i * 7) % 200]! > 0.5 ? 0 : 0.866);
    }
    const dx = x - there[0];
    const dy = y - there[1];
    const d = Math.hypot(dx, dy) || 1e-3;
    const wave = clamp((t - spin - d * 1.15) / 0.5);
    const flip = smooth(wave) * Math.PI;
    const crest = Math.sin(wave * Math.PI);
    put(
      out,
      x,
      y,
      0.018 + crest * 0.11 * Math.exp(-d * 1.6),
      i === winner ? 0 : size * mix(0.93, 0.8, wave),
      mix(1, 0.75, wave),
      angle,
    );
    tip(out, angle, flip, dy / d, -dx / d);
  },
};

/** A metal surface that rises towards whoever plays. */
const interactive: Mode = {
  length: 8,
  camera: (t) => view(50, -10 + Math.sin(t * 0.4) * 5, 1.03, 0, 0, 0.03),
  pose(i, t, stage, out) {
    const { pointer } = stage;
    const height = (x: number, y: number): number => {
      const d2 = (x - pointer.x) ** 2 + (y - pointer.y) ** 2;
      const d = Math.sqrt(d2);
      return 0.15 * Math.exp(-d2 * 26) + 0.02 * Math.sin(d * 34 - t * 6) * Math.exp(-d * 3.4);
    };
    if (i === 0) {
      put(
        out,
        pointer.x,
        pointer.y,
        height(pointer.x, pointer.y) + 0.115 + Math.sin(t * 2) * 0.008,
        0.062,
        1,
        PLAY,
        1.2,
      );
      return tip(out, PLAY, 24 * DEGREE, 1);
    }
    tile(i, stage, here);
    const [x, y, size, angle] = here;
    const e = 0.012;
    const sx = (height(x + e, y) - height(x - e, y)) / (2 * e);
    const sy = (height(x, y + e) - height(x, y - e)) / (2 * e);
    const steep = Math.hypot(sx, sy) || 1e-6;
    put(out, x, y, height(x, y) + 0.03, size * 0.93, 1, angle);
    // The piece lies on the slope: its normal is (-sx, -sy, 1).
    tip(out, angle, Math.atan(steep), sy / steep, -sx / steep);
  },
};

interface Gear {
  x: number;
  y: number;
  r: number;
  teeth: number;
  speed: number;
  phase: number;
}

const LINK_AB = 0.62;
const LINK_BC = -0.72;
const GEARS: readonly Gear[] = (() => {
  const teeth = [44, 28, 20] as const;
  const module = 0.0112;
  const [a, b, c] = teeth.map((n) => (n * module) / 2) as [number, number, number];
  const ax = -0.265;
  const ay = -0.085;
  const bx = ax + Math.cos(LINK_AB) * (a + b);
  const by = ay + Math.sin(LINK_AB) * (a + b);
  const speed = 0.62;
  // A tooth of one wheel falls in the gap of the next.
  const mesh = (phase: number, link: number, n: number, next: number): number =>
    link + Math.PI + Math.PI / next - ((phase - link) * n) / next;
  const phaseB = mesh(0, LINK_AB, teeth[0], teeth[1]);
  return [
    { x: ax, y: ay, r: a, teeth: teeth[0], speed, phase: 0 },
    { x: bx, y: by, r: b, teeth: teeth[1], speed: (-speed * a) / b, phase: phaseB },
    {
      x: bx + Math.cos(LINK_BC) * (b + c),
      y: by + Math.sin(LINK_BC) * (b + c),
      r: c,
      teeth: teeth[2],
      speed: (speed * a) / c,
      phase: mesh(phaseB, LINK_BC, teeth[1], teeth[2]),
    },
  ];
})();

/** Route of the blue piece: a turn on each wheel, changing wheel where they mesh. */
const ROUTE = (() => {
  const back = (from: number, to: number): number => -((((from - to) % TAU) + TAU) % TAU);
  const legs = [
    { gear: 0, from: LINK_AB - TAU, turn: TAU },
    { gear: 1, from: LINK_AB + Math.PI, turn: back(LINK_AB + Math.PI, LINK_BC) },
    { gear: 2, from: LINK_BC + Math.PI, turn: TAU },
    { gear: 1, from: LINK_BC, turn: back(LINK_BC, LINK_AB + Math.PI) },
  ].map((leg) => ({ ...leg, time: Math.abs(leg.turn / GEARS[leg.gear]!.speed) }));
  return { legs, total: legs.reduce((sum, leg) => sum + leg.time, 0) };
})();

/** Wheels that only move because the others do. */
const original: Mode = {
  length: 9.5,
  camera: (t) => view(52, -10 + t * 2.2, 1.03, 0.01, 0.01, 0.04),
  pose(i, t, _stage, out) {
    const level = 0.075;
    if (i === 0) {
      let left = (t + 5.2) % ROUTE.total;
      const leg = ROUTE.legs.find((l) => (left -= l.time) < 0) ?? ROUTE.legs[0]!;
      const gear = GEARS[leg.gear]!;
      const a = leg.from + leg.turn * (1 + left / leg.time);
      const ahead = leg.turn > 0 ? 1 : -1;
      return put(
        out,
        gear.x + Math.cos(a) * gear.r,
        gear.y + Math.sin(a) * gear.r,
        level + 0.075,
        0.05,
        1,
        PLAY - (a + (Math.PI / 2) * ahead),
        1.3,
      );
    }
    let k = i - 1;
    for (const gear of GEARS) {
      const turned = gear.phase + gear.speed * t;
      const { teeth: n, r } = gear;
      if (k < n) {
        const a = turned + (k / n) * TAU;
        return put(out, gear.x + Math.cos(a) * r, gear.y + Math.sin(a) * r, level, 0.0175, 1, PLAY - a, 3.4);
      }
      k -= n;
      // The rim: triangles in and out, closing a band.
      if (k < n) {
        const a = turned + ((k + 0.5) / n) * TAU;
        const inwards = k % 2 === 1;
        const size = (TAU * r * 0.86) / n / 0.94;
        const at = r * 0.86 + (inwards ? 0.25 : -0.25) * size;
        return put(
          out,
          gear.x + Math.cos(a) * at,
          gear.y + Math.sin(a) * at,
          level,
          size * 0.9,
          0.85,
          PLAY - a + (inwards ? Math.PI : 0),
          1.7,
        );
      }
      k -= n;
      // Five spokes and the hub.
      const spokes = Math.max(3, Math.round(n / 8));
      if (k < spokes * 3) {
        const a = turned + (Math.floor(k / 3) / spokes) * TAU;
        // Three pieces, each behind the point of the previous one, make an arrow-shaped arm.
        const at = r * (0.28 + 0.19 * (k % 3));
        return put(
          out,
          gear.x + Math.cos(a) * at,
          gear.y + Math.sin(a) * at,
          level - 0.004,
          r * 0.15,
          0.9,
          PLAY - a,
          1.4,
        );
      }
      k -= spokes * 3;
      if (k < 9) {
        const a = turned + (k / 9) * TAU;
        return put(
          out,
          gear.x + Math.cos(a) * r * 0.16,
          gear.y + Math.sin(a) * r * 0.16,
          level + 0.02,
          r * 0.066,
          1,
          PLAY - a,
          2,
        );
      }
      k -= 9;
    }
    put(out, 0, 0, -0.2, 0, 0, 0);
  },
};

const LANES = 8;
const TAIL = 45;

/** How far each runner has gone, from 0 to 1. */
function runner(lane: number, t: number, dice: Float32Array): number {
  const q = clamp(t / (4.1 + dice[lane]! * 1.5));
  return (
    mix(q, Math.pow(q, 1.2 + dice[lane + 8]! * 1.5), 0.75) +
    Math.sin(q * Math.PI * 2 + dice[lane + 16]! * TAU) * 0.035 * Math.sin(q * Math.PI)
  );
}

/** Whoever finishes first keeps the lead, even when the others arrive. */
function leader(t: number, dice: Float32Array): number {
  let lead = 0;
  let best = -1;
  for (let lane = 0; lane < LANES; lane++) {
    const score = runner(lane, t, dice) + Math.max(0, t - (4.1 + dice[lane]! * 1.5));
    if (score > best) [best, lead] = [score, lane];
  }
  return lead;
}

/** Eight lanes, one finish line. The blue piece marks whoever is ahead. */
const race: Mode = {
  length: 6.4,
  camera(t, { x, dice }) {
    const front = runner(leader(t, dice), t, dice);
    return view(64, -32 + t * 3, 1.42, (front - 0.5) * x * 1.5 - 0.1, 0, 0.03);
  },
  pose(i, t, { x, dice }, out) {
    const lane = i === 0 ? leader(t, dice) : (i - 1) % LANES;
    const row = (lane - (LANES - 1) / 2) * 0.108;
    const left = -x * 0.98;
    const span = x * 1.86;
    const at = runner(lane, t, dice);
    if (i === 0) return put(out, left + at * span + 0.062, row, 0.05, 0.05, 1, PLAY, 1.4);
    const back = Math.floor((i - 1) / LANES);
    const q = back / (TAIL - 1);
    const speed = clamp(at * 5);
    put(
      out,
      left + at * span - back * 0.0148 * speed,
      row,
      mix(0.03, 0.012, Math.min(1, q * 3)),
      back === 0 ? 0.034 : mix(0.024, 0.006, q),
      mix(1, 0.1, q),
      PLAY,
      back === 0 ? 1.5 : 1,
    );
  },
};

/** [half width, half height] of each screen; the last one is a circle. */
const SCREENS = [
  [0.17, 0.33],
  [0.29, 0.29],
  [0.52, 0.27],
  [0.32, 0.32],
] as const;
const BEAT = 1.9;

/** A screen that has not decided what it is. */
const formats: Mode = {
  length: BEAT * 4,
  camera: (t) => view(80, Math.sin(t * 0.5) * 12, 1.02, 0, 0, 0.35),
  pose(i, t, { x }, out) {
    const kind = Math.floor(t / BEAT) % SCREENS.length;
    const spin = (Math.floor(t / BEAT) + smooth(clamp(((t % BEAT) - 0.02) / 1.1))) * Math.PI - 0.42;
    const [halfWidth, halfHeight] = SCREENS[kind]!;
    const hw = Math.min(halfWidth, x * 0.9);
    const hh = halfHeight;
    const middle = hh + 0.055;
    /** From the plane of the screen to the room. */
    const stand = (
      u: number,
      v: number,
      w: number,
      size: number,
      alpha: number,
      angle: number,
      depth: number,
    ): void => {
      const c = Math.cos(spin);
      const s = Math.sin(spin);
      put(out, u * c - w * s, u * s + w * c, middle + v, size, alpha, 0, depth);
      // Upright first, then around the vertical axis.
      tip(out, angle, Math.PI / 2, 1);
      const [qx, qy, qz, qw] = out.turn;
      const hs = Math.sin(spin / 2);
      const hc = Math.cos(spin / 2);
      out.turn[0] = hc * qx - hs * qy;
      out.turn[1] = hc * qy + hs * qx;
      out.turn[2] = hc * qz + hs * qw;
      out.turn[3] = hc * qw - hs * qz;
    };
    if (i === 0) {
      put(out, 0, -0.02, middle, 0.12, 1, PLAY, 1.2);
      return tip(out, PLAY, Math.PI / 2, 1);
    }
    // Two outlines, front and back, so the screen has a body.
    const side = i % 2 === 0 ? 1 : -1;
    const s = Math.floor((i - 1) / 2) / 180;
    if (kind === 3) {
      const a = s * TAU + Math.PI / 4;
      return stand(Math.sin(a) * hw, Math.cos(a) * hh, side * 0.034, 0.023, 1, a, 2.2);
    }
    let d = s * 4 * (hw + hh);
    const sides = [
      [-hw, hh, 1, 0, 2 * hw, 0],
      [hw, hh, 0, -1, 2 * hh, PLAY],
      [hw, -hh, -1, 0, 2 * hw, Math.PI],
      [-hw, -hh, 0, 1, 2 * hh, -PLAY],
    ] as const;
    for (const [u, v, du, dv, length, angle] of sides) {
      if (d > length) {
        d -= length;
        continue;
      }
      return stand(u + du * d, v + dv * d, side * 0.034, 0.023, 1, angle, 2.2);
    }
  },
};

/** Same order as `projects.lines` in the copy. */
export const MODES: readonly Mode[] = [prediction, quick, instant, interactive, original, race, formats];
export const INTERACTIVE = 3;
