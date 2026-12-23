const HALF_DEPTH = 0.17;
const CHAMFER = 0.085;

/** Floats per vertex: position (3), normal (3) and face (1). */
export const VERTEX = 7;

/**
 * The piece all the games are played with: a triangular tile, machined on both sides.
 * It points to +Y and measures 1 from the centre to each corner.
 */
export function buildPrism(): Float32Array<ArrayBuffer> {
  const corner = (k: number, r: number): [number, number] => {
    const a = Math.PI / 2 + (k * Math.PI * 2) / 3;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  // In an equilateral triangle, moving the sides in by d brings the corners in by 2d.
  const inner = 1 - CHAMFER * 2;
  const out: number[] = [];
  const push = (p: [number, number], z: number, n: [number, number, number], face: number): void => {
    const l = Math.hypot(...n);
    out.push(p[0], p[1], z, n[0] / l, n[1] / l, n[2] / l, face);
  };
  for (let k = 0; k < 3; k++) {
    const a = corner(k, 1);
    const b = corner(k + 1, 1);
    const middle = Math.PI / 2 + ((k + 0.5) * Math.PI * 2) / 3;
    const nx = Math.cos(middle);
    const ny = Math.sin(middle);
    const edge = HALF_DEPTH - CHAMFER;
    for (const [p, z] of [
      [a, -edge],
      [b, -edge],
      [b, edge],
      [a, -edge],
      [b, edge],
      [a, edge],
    ] as const) {
      push(p, z, [nx, ny, 0], 0);
    }
    for (const side of [1, -1]) {
      const c = corner(k, inner);
      const d = corner(k + 1, inner);
      // Normals bend a little, so a chamfer reads as a polished edge.
      const low: [number, number, number] = [nx, ny, side * 0.75];
      const high: [number, number, number] = [nx * 0.6, ny * 0.6, side];
      push(a, side * edge, low, 0.5);
      push(b, side * edge, low, 0.5);
      push(d, side * HALF_DEPTH, high, 0.5);
      push(a, side * edge, low, 0.5);
      push(d, side * HALF_DEPTH, high, 0.5);
      push(c, side * HALF_DEPTH, high, 0.5);
    }
  }
  for (const side of [1, -1]) {
    for (let k = 0; k < 3; k++) push(corner(k, inner), side * HALF_DEPTH, [0, 0, side], 1);
  }
  return new Float32Array(out);
}
