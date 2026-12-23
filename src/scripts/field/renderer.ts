import { attribute, createPrograms, type Program } from '../../lib/gl.ts';
import { PIECES, type Camera, type Pose } from './modes.ts';
import { buildPrism, VERTEX } from './prism.ts';
import { FLOOR_FRAG, FLOOR_VERT, PIECE_FRAG, PIECE_VERT } from './shaders.ts';
import { look, type Frame, type View } from './view.ts';

export interface Scene {
  camera: Camera;
  frame: Frame;
  pieces: readonly Pose[];
  /** Position of the lamps, from left to right. */
  sweep: number;
}

export interface Painter {
  /** Draws the scene and says from where it was seen. */
  draw(scene: Scene): View;
}

/** Floats per piece: place and size (4), orientation (4), brightness, depth and blue (3). */
const STRIDE = 11;

/** Steel pieces on a black mirror, the page itself. Null when the browser cannot do it. */
export async function createRenderer(canvas: HTMLCanvasElement): Promise<Painter | null> {
  const context = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
  if (!context) return null;
  const gl = context;
  const programs = await createPrograms(gl, [
    [PIECE_VERT, PIECE_FRAG],
    [FLOOR_VERT, FLOOR_FRAG],
  ]);
  if (!programs) return null;
  const [piece, floor] = programs as [Program, Program];

  const mesh = buildPrism();
  const vertices = mesh.length / VERTEX;
  const prism = gl.createVertexArray();
  gl.bindVertexArray(prism);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
  attribute(gl, piece, 'aPosition', 3, VERTEX * 4, 0);
  attribute(gl, piece, 'aNormal', 3, VERTEX * 4, 12);
  attribute(gl, piece, 'aFace', 1, VERTEX * 4, 24);
  const data = new Float32Array(PIECES * STRIDE);
  const instances = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, instances);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  attribute(gl, piece, 'iPlace', 4, STRIDE * 4, 0, true);
  attribute(gl, piece, 'iTurn', 4, STRIDE * 4, 16, true);
  attribute(gl, piece, 'iLook', 3, STRIDE * 4, 32, true);

  const ground = gl.createVertexArray();
  gl.bindVertexArray(ground);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  attribute(gl, floor, 'aCorner', 2, 0, 0);

  return {
    draw({ camera, frame, pieces, sweep }) {
      const view = look(camera, frame);
      pieces.forEach((pose, i) => {
        const at = i * STRIDE;
        data[at] = pose.x;
        data[at + 1] = pose.y;
        data[at + 2] = pose.z;
        data[at + 3] = pose.size;
        data.set(pose.turn, at + 4);
        // No two pieces of steel are quite the same.
        data[at + 8] = pose.alpha * (i === 0 ? 1 : 0.86 + ((i * 37) % 29) / 100);
        data[at + 9] = pose.depth;
        data[at + 10] = i === 0 ? 1 : 0;
      });
      const blue = pieces[0]!;
      const { width, height } = gl.canvas;
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);

      gl.useProgram(piece.program);
      gl.bindVertexArray(prism);
      gl.bindBuffer(gl.ARRAY_BUFFER, instances);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      gl.uniformMatrix4fv(piece.at('uCamera'), false, view.matrix);
      gl.uniformMatrix3fv(piece.at('uAxes'), false, view.axes);
      gl.uniform3fv(piece.at('uEye'), view.eye);
      gl.uniform2f(piece.at('uResolution'), width, height);
      gl.uniform1f(piece.at('uDark'), frame.dark / frame.width);
      gl.uniform4f(piece.at('uBlue'), blue.x, blue.y, blue.z, blue.alpha * Math.min(1, blue.size / 0.05));
      gl.uniform1f(piece.at('uSweep'), sweep);
      // A polished floor reflects more the closer you look to the horizon.
      gl.uniform1f(piece.at('uMirrorPower'), 0.15 + 0.38 * Math.sin(camera.pitch) ** 5);
      gl.uniform1f(piece.at('uMirror'), -1);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, vertices, PIECES);

      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(floor.program);
      gl.bindVertexArray(ground);
      gl.uniformMatrix4fv(floor.at('uCamera'), false, view.matrix);
      gl.uniform2f(floor.at('uResolution'), width, height);
      gl.uniform1f(floor.at('uDark'), frame.dark / frame.width);
      gl.uniform4f(floor.at('uBlue'), blue.x, blue.y, blue.z, blue.alpha * Math.min(1, blue.size / 0.05));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);

      gl.useProgram(piece.program);
      gl.bindVertexArray(prism);
      gl.uniform1f(piece.at('uMirror'), 1);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, vertices, PIECES);
      return view;
    },
  };
}
