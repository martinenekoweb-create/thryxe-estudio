import { BLADES, EMBLEM_CENTER, EMBLEM_RADIUS, type Blade } from '../../lib/emblem.ts';

type Vec2 = [number, number];
type Vec3 = [number, number, number];

export interface PieceMesh {
  readonly id: Blade['id'];
  /** Interleaved position (3), normal (3) and front-face flag (1). */
  readonly data: Float32Array<ArrayBuffer>;
  readonly count: number;
  /** Piece centre in emblem units; vertices are relative to it. */
  readonly center: Vec2;
  readonly outline: Vec2[];
}

const HALF_DEPTH = 0.07;
const CHAMFER = 0.03;

const area = (p: Vec2[]): number =>
  p.reduce((sum, [x, y], i) => {
    const [nx, ny] = p[(i + 1) % p.length]!;
    return sum + (x * ny - nx * y) / 2;
  }, 0);

/** Move every edge inwards and return the new corners. Expects counter-clockwise input. */
function inset(points: Vec2[], distance: number): Vec2[] {
  const n = points.length;
  return points.map((current, i) => {
    const prev = points[(i + n - 1) % n]!;
    const next = points[(i + 1) % n]!;
    const a = edgeNormal(prev, current);
    const b = edgeNormal(current, next);
    // Offset corner = corner + (na + nb) * d / (1 + na . nb), towards the inside.
    const k = distance / (1 + a[0] * b[0] + a[1] * b[1]);
    return [current[0] - (a[0] + b[0]) * k, current[1] - (a[1] + b[1]) * k];
  });
}

function edgeNormal(a: Vec2, b: Vec2): Vec2 {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = Math.hypot(dx, dy);
  return [dy / length, -dx / length];
}

/** Ear clipping. The tee is concave, so a fan would not do. */
function triangulate(points: Vec2[]): [number, number, number][] {
  const cross = (o: Vec2, a: Vec2, b: Vec2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const left = points.map((_, i) => i);
  const triangles: [number, number, number][] = [];
  let guard = 200;
  while (left.length > 3 && guard-- > 0) {
    for (let i = 0; i < left.length; i++) {
      const ia = left[(i + left.length - 1) % left.length]!;
      const ib = left[i]!;
      const ic = left[(i + 1) % left.length]!;
      const [a, b, c] = [points[ia]!, points[ib]!, points[ic]!];
      if (cross(a, b, c) <= 0) continue;
      const blocked = left.some((k) => {
        if (k === ia || k === ib || k === ic) return false;
        const p = points[k]!;
        return cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
      });
      if (blocked) continue;
      triangles.push([ia, ib, ic]);
      left.splice(i, 1);
      break;
    }
  }
  if (left.length === 3) triangles.push([left[0]!, left[1]!, left[2]!]);
  return triangles;
}

const unit = ([x, y, z]: Vec3): Vec3 => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};

function buildPiece(blade: Blade): PieceMesh {
  let outline = blade.points.map(([x, y]): Vec2 => [
    (x - EMBLEM_CENTER[0]) / EMBLEM_RADIUS,
    -(y - EMBLEM_CENTER[1]) / EMBLEM_RADIUS,
  ]);
  if (area(outline) < 0) outline = outline.reverse();
  const center: Vec2 = [
    outline.reduce((s, p) => s + p[0], 0) / outline.length,
    outline.reduce((s, p) => s + p[1], 0) / outline.length,
  ];
  outline = outline.map(([x, y]): Vec2 => [x - center[0], y - center[1]]);
  const chamfer = blade.id === 'triangle' ? CHAMFER * 1.25 : CHAMFER;
  const inner = inset(outline, chamfer);
  const out: number[] = [];
  const push = (p: Vec2, z: number, n: Vec3, face: number) => out.push(p[0], p[1], z, n[0], n[1], n[2], face);
  const quad = (a: Vec2, b: Vec2, za: number, c: Vec2, d: Vec2, zc: number, na: Vec3, nc: Vec3, face: number) => {
    push(a, za, na, face);
    push(b, za, na, face);
    push(c, zc, nc, face);
    push(a, za, na, face);
    push(c, zc, nc, face);
    push(d, zc, nc, face);
  };

  outline.forEach((a, i) => {
    const j = (i + 1) % outline.length;
    const b = outline[j]!;
    const [nx, ny] = edgeNormal(a, b);
    const side: Vec3 = [nx, ny, 0];
    quad(a, b, -HALF_DEPTH, b, a, HALF_DEPTH - chamfer, side, side, 0);
    // A chamfer whose normals bend slightly reads as a machined edge, not a flat facet.
    quad(
      a,
      b,
      HALF_DEPTH - chamfer,
      inner[j]!,
      inner[i]!,
      HALF_DEPTH,
      unit([nx, ny, 0.72]),
      unit([nx * 0.62, ny * 0.62, 1]),
      0.5,
    );
  });
  for (const [a, b, c] of triangulate(inner)) {
    for (const k of [a, b, c]) push(inner[k]!, HALF_DEPTH, [0, 0, 1], 1);
  }
  return { id: blade.id, data: new Float32Array(out), count: out.length / 7, center, outline };
}

export const buildEmblem = (): PieceMesh[] => BLADES.map(buildPiece);
