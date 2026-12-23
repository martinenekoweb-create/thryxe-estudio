import type { Painter, Scene } from './renderer.ts';
import { look } from './view.ts';

const CORNERS = [
  [0, 1],
  [0.866, -0.5],
  [-0.866, -0.5],
] as const;

/** The same scene with plain triangles, for browsers without WebGL2. */
export function createFlatPainter(canvas: HTMLCanvasElement, blue: string): Painter | null {
  const context = canvas.getContext('2d');
  if (!context) return null;
  const ctx = context;
  return {
    draw({ camera, frame, pieces }: Scene) {
      const view = look(camera, frame);
      const m = view.matrix;
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const order = pieces.map((pose, i) => ({
        pose,
        i,
        depth: m[3]! * pose.x + m[7]! * pose.y + m[11]! * pose.z + m[15]!,
      }));
      order.sort((a, b) => b.depth - a.depth);
      for (const { pose, i } of order) {
        if (pose.size < 0.001 || pose.alpha < 0.01) continue;
        const [qx, qy, qz, qw] = pose.turn;
        ctx.beginPath();
        for (const [cx, cy] of CORNERS) {
          // cross(q, v) + w * v, and then again, is a rotation.
          const tx = -qz * cy + qw * cx;
          const ty = qz * cx + qw * cy;
          const tz = qx * cy - qy * cx;
          const x = pose.x + pose.size * (cx + 2 * (qy * tz - qz * ty));
          const y = pose.y + pose.size * (cy + 2 * (qz * tx - qx * tz));
          const z = pose.z + pose.size * 2 * (qx * ty - qy * tx);
          const w = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
          const px = (m[0]! * x + m[4]! * y + m[8]! * z + m[12]!) / w;
          const py = (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!) / w;
          ctx.lineTo((px * 0.5 + 0.5) * canvas.width, (0.5 - py * 0.5) * canvas.height);
        }
        // The more it faces up, the more light it takes.
        const up = Math.abs(1 - 2 * (qx * qx + qy * qy));
        ctx.globalAlpha = pose.alpha * (i === 0 ? 1 : 0.35 + 0.5 * up);
        ctx.fillStyle = i === 0 ? blue : '#fff';
        ctx.fill();
      }
      return view;
    },
  };
}
