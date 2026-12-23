import type { Camera } from './modes.ts';

/** Distance to the camera, in stages. Shorter means more perspective. */
const DISTANCE = 2.7;

/** Where the picture goes inside the canvas, in CSS pixels. */
export interface Frame {
  width: number;
  height: number;
  /** Centre of the stage, from the top left corner. */
  x: number;
  y: number;
  /** Pixels that one unit measures. */
  unit: number;
  /** Where the black begins, from the left. Before that there is paper. */
  dark: number;
}

export interface View {
  /** Room to clip space, column by column. */
  matrix: Float32Array;
  /** Room to camera axes: right, up and towards the viewer. */
  axes: Float32Array;
  eye: [number, number, number];
}

export function look(camera: Camera, frame: Frame): View {
  const cy = Math.cos(camera.yaw);
  const sy = Math.sin(camera.yaw);
  const cp = Math.cos(camera.pitch);
  const sp = Math.sin(camera.pitch);
  const right = [cy, -sy, 0] as const;
  const up = [sy * cp, cy * cp, sp] as const;
  const back = [-sy * sp, -cy * sp, cp] as const;
  const eye: [number, number, number] = [
    camera.x + back[0] * DISTANCE,
    camera.y + back[1] * DISTANCE,
    camera.z + back[2] * DISTANCE,
  ];
  const dot = (axis: readonly [number, number, number]): number =>
    -(axis[0] * eye[0] + axis[1] * eye[1] + axis[2] * eye[2]);

  const scale = 2 * frame.unit * camera.zoom * DISTANCE;
  const kx = scale / frame.width;
  const ky = scale / frame.height;
  const ox = (2 * frame.x) / frame.width - 1;
  const oy = 1 - (2 * frame.y) / frame.height;
  const near = 0.4;
  const far = 9;
  const a = (far + near) / (near - far);
  const b = (2 * far * near) / (near - far);
  // Each row of the projection only mixes one axis with the depth.
  const column = (r: number, u: number, d: number): [number, number, number, number] => [
    r * kx - d * ox,
    u * ky - d * oy,
    d * a,
    -d,
  ];
  const matrix = new Float32Array([
    ...column(right[0], up[0], back[0]),
    ...column(right[1], up[1], back[1]),
    ...column(right[2], up[2], back[2]),
    ...column(dot(right), dot(up), dot(back)),
  ]);
  matrix[14]! += b;
  return {
    matrix,
    // As a mat3 for the shader, also by columns.
    axes: new Float32Array([right[0], up[0], back[0], right[1], up[1], back[1], right[2], up[2], back[2]]),
    eye,
  };
}

/** Point of the floor under a pixel. Null when the pixel is above the horizon. */
export function touch(
  view: View,
  camera: Camera,
  frame: Frame,
  px: number,
  py: number,
): { x: number; y: number } | null {
  const scale = frame.unit * camera.zoom * DISTANCE;
  const x = (px - frame.x) / scale;
  const y = -(py - frame.y) / scale;
  const m = view.axes;
  const ray = [0, 1, 2].map((i) => m[i * 3]! * x + m[i * 3 + 1]! * y - m[i * 3 + 2]!) as [number, number, number];
  if (ray[2] > -0.05) return null;
  const t = -view.eye[2] / ray[2];
  return { x: view.eye[0] + ray[0] * t, y: view.eye[1] + ray[1] * t };
}
