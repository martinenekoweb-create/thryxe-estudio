/** The dents that the pointer leaves on the fabric: a small grid of heights that spread and fade. */
export interface Ripples {
  readonly columns: number;
  readonly rows: number;
  readonly heights: Float32Array;
  /**
   * Sinks the fabric around a point, never deeper than `depth`, however many times it is called:
   * a fast mouse sends hundreds of notices. Coordinates go from 0 to 1.
   */
  press(x: number, y: number, depth: number): void;
  /** Moves the waves on, always at the same pace whatever the screen refreshes at. */
  advance(seconds: number): void;
}

const STEP = 1 / 60;
/** How fast a wave travels, how long it lasts and how soon its small creases are ironed out. */
const TENSION = 0.05;
const KEEP = 0.984;
const SMOOTHING = 0.12;
/** Radius of the dent, in cells. */
const REACH = 8;

export function createRipples(columns: number, rows: number): Ripples {
  let heights = new Float32Array(columns * rows);
  let speeds = new Float32Array(columns * rows);
  let nextHeights = new Float32Array(columns * rows);
  let nextSpeeds = new Float32Array(columns * rows);
  let owed = 0;

  function step(): void {
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < columns - 1; x++) {
        const i = y * columns + x;
        const height = heights[i]!;
        const speed = speeds[i]!;
        const pull = heights[i - 1]! + heights[i + 1]! + heights[i - columns]! + heights[i + columns]! - 4 * height;
        const drag = speeds[i - 1]! + speeds[i + 1]! + speeds[i - columns]! + speeds[i + columns]! - 4 * speed;
        const next = (speed + pull * TENSION + drag * SMOOTHING) * KEEP;
        nextSpeeds[i] = next;
        nextHeights[i] = (height + next) * 0.996;
      }
    }
    [heights, nextHeights] = [nextHeights, heights];
    [speeds, nextSpeeds] = [nextSpeeds, speeds];
  }

  return {
    columns,
    rows,
    get heights() {
      return heights;
    },
    press(x, y, depth) {
      const cx = x * columns;
      const cy = y * rows;
      const fromX = Math.max(1, Math.floor(cx - REACH));
      const toX = Math.min(columns - 2, Math.ceil(cx + REACH));
      const fromY = Math.max(1, Math.floor(cy - REACH));
      const toY = Math.min(rows - 2, Math.ceil(cy + REACH));
      for (let row = fromY; row <= toY; row++) {
        for (let column = fromX; column <= toX; column++) {
          const far = ((column + 0.5 - cx) ** 2 + (row + 0.5 - cy) ** 2) / (REACH * REACH);
          const floor = -depth * Math.max(0, 1 - far) ** 3;
          const i = row * columns + column;
          if (heights[i]! > floor) heights[i]! += (floor - heights[i]!) * 0.35;
        }
      }
    },
    advance(seconds) {
      // After a pause there is nothing to catch up with.
      owed = Math.min(owed + seconds, STEP * 4);
      for (; owed >= STEP; owed -= STEP) step();
    },
  };
}
