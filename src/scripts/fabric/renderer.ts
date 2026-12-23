import { attribute, createPrograms, type Program } from '../../lib/gl.ts';
import type { Ripples } from './ripples.ts';
import { FRAG, VERT } from './shaders.ts';

/** Left, top, width and height, in CSS pixels of the stage. */
export type Box = readonly [x: number, y: number, width: number, height: number];

/** Where everything stands. It only changes with the size of the window. */
export interface Layout {
  width: number;
  height: number;
  /** Canvas pixels in a CSS pixel. */
  scale: number;
  cloth: Box;
  word: Box;
  /** Corner of the poster on the stage, and what one of its pixels measures there. */
  poster: readonly [x: number, y: number, unit: number];
}

export interface Frame {
  time: number;
  stir: number;
  burn: number;
  lamp: readonly [x: number, y: number, power: number];
  lean: readonly [x: number, y: number];
}

export type Picture = 'uCloth' | 'uVeil' | 'uWord' | 'uDepth';

export interface Renderer {
  /** Loads a picture. All of them are grey, so one channel is enough. */
  show(name: Picture, image: ImageBitmap | HTMLCanvasElement): void;
  arrange(layout: Layout): void;
  draw(frame: Frame, ripples: Ripples): void;
}

const UNITS = { uCloth: 0, uVeil: 1, uWord: 2, uDepth: 3, uRipples: 4 } as const;

export async function createRenderer(canvas: HTMLCanvasElement): Promise<Renderer | null> {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!context) return null;
  const gl = context;
  const programs = await createPrograms(gl, [[VERT, FRAG]]);
  if (!programs) return null;
  const [fabric] = programs as [Program];

  gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  attribute(gl, fabric, 'aCorner', 2, 0, 0);

  gl.useProgram(fabric.program);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  for (const [name, unit] of Object.entries(UNITS)) {
    gl.uniform1i(fabric.at(name), unit);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  let grid = 0;

  return {
    show(name, image) {
      gl.activeTexture(gl.TEXTURE0 + UNITS[name]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, image);
      if (name !== 'uCloth') return;
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    },
    arrange({ width, height, scale, cloth, word, poster }) {
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(fabric.at('uStage'), width, height);
      gl.uniform4f(fabric.at('uClothBox'), ...cloth);
      gl.uniform4f(fabric.at('uWordBox'), ...word);
      gl.uniform3f(fabric.at('uPoster'), ...poster);
    },
    draw({ time, stir, burn, lamp, lean }, { columns, rows, heights }) {
      gl.activeTexture(gl.TEXTURE0 + UNITS.uRipples);
      if (grid === columns * rows) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, columns, rows, gl.RED, gl.FLOAT, heights);
      } else {
        grid = columns * rows;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, columns, rows, 0, gl.RED, gl.FLOAT, heights);
      }
      gl.uniform1f(fabric.at('uTime'), time);
      gl.uniform1f(fabric.at('uStir'), stir);
      gl.uniform1f(fabric.at('uBurn'), burn);
      gl.uniform3f(fabric.at('uLamp'), ...lamp);
      gl.uniform2f(fabric.at('uLean'), ...lean);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
