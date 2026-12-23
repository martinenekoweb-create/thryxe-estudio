import { attribute, createPrograms, type Program } from '../../lib/gl.ts';
import { buildEmblem, type PieceMesh } from './geometry.ts';
import { BACKDROP_FRAG, BACKDROP_VERT, PIECE_FRAG, PIECE_VERT } from './shaders.ts';

/** Everything that changes from one frame to the next. */
export interface Frame {
  /** Canvas size, emblem centre and emblem radius, in device pixels. */
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  radius: number;
  /** Tilt of the emblem and direction of the main light. */
  tiltX: number;
  tiltY: number;
  key: [number, number, number];
  power: number;
  /** Radius of the light behind the blades, in emblem units, and its glare. */
  iris: number;
  leak: number;
  /** 1 = the light has become the flat background of the next section. */
  settled: number;
  /** 0 = off, 1 = the blue piece is on. */
  blue: number;
  /** 1 = the Blender hall is fully visible behind the emblem. */
  room: number;
  /** Displacement and turn of each piece, in the order of BLADES. */
  pieces: { shift: number; turn: number }[];
}

export interface Renderer {
  draw(frame: Frame): void;
  setChamber(image: HTMLImageElement | null): void;
  dispose(): void;
}

// Each blade is brushed at its own angle, so a moving light finds them one at a time.
const BRUSH: Record<PieceMesh['id'], number> = {
  top: 0.06,
  topRight: -0.42,
  triangle: 0,
  bottomRight: 0.38,
  bottomLeft: -0.3,
  tee: 0,
};

const PAPER: [number, number, number] = [239 / 255, 239 / 255, 239 / 255];
const FOV = Math.tan((15 * Math.PI) / 180);

export async function createRenderer(canvas: HTMLCanvasElement): Promise<Renderer | null> {
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!context) return null;
  const gl = context;

  const programs = await createPrograms(gl, [
    [BACKDROP_VERT, BACKDROP_FRAG],
    [PIECE_VERT, PIECE_FRAG],
  ]);
  if (!programs) return null;
  const [backdrop, piece] = programs as [Program, Program];

  const screen = gl.createVertexArray();
  gl.bindVertexArray(screen);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  attribute(gl, backdrop, 'aCorner', 2, 0, 0);

  const meshes = buildEmblem().map((mesh) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
    attribute(gl, piece, 'aPosition', 3, 28, 0);
    attribute(gl, piece, 'aNormal', 3, 28, 12);
    attribute(gl, piece, 'aFace', 1, 28, 24);
    return { ...mesh, vao };
  });
  const triangle = meshes.find((m) => m.id === 'triangle')!;
  const chamber = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, chamber);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  let plate: [number, number] = [1, 1];
  let roomReady = 0;

  function setChamber(image: HTMLImageElement | null): void {
    if (!image) {
      roomReady = 0;
      return;
    }
    gl.bindTexture(gl.TEXTURE_2D, chamber);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    plate = [image.naturalWidth, image.naturalHeight];
    roomReady = 1;
  }

  function draw(f: Frame): void {
    gl.viewport(0, 0, f.width, f.height);
    const cy = f.height - f.centerY;

    const cosX = Math.cos(f.tiltX);
    const sinX = Math.sin(f.tiltX);
    const cosY = Math.cos(f.tiltY);
    const sinY = Math.sin(f.tiltY);
    // Yaw, then pitch.
    const tilt = [cosY, sinX * sinY, -cosX * sinY, 0, cosX, sinX, sinY, -sinX * cosY, cosX * cosY];
    const place = (x: number, y: number, z: number): [number, number, number] => [
      tilt[0]! * x + tilt[3]! * y + tilt[6]! * z,
      tilt[1]! * x + tilt[4]! * y + tilt[7]! * z,
      tilt[2]! * x + tilt[5]! * y + tilt[8]! * z,
    ];
    const travel = (index: number): [number, number] => {
      const { center } = meshes[index]!;
      const length = Math.hypot(center[0], center[1]) || 1;
      const { shift } = f.pieces[index]!;
      return [center[0] + (center[0] / length) * shift, center[1] + (center[1] / length) * shift];
    };
    const blueAt = place(...travel(meshes.indexOf(triangle)), 0.12);

    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(backdrop.program);
    gl.uniform2f(backdrop.at('uCenter'), f.centerX, cy);
    gl.uniform1f(backdrop.at('uRadius'), f.radius);
    gl.uniform1f(backdrop.at('uIris'), f.iris);
    gl.uniform1f(backdrop.at('uLeak'), f.leak);
    gl.uniform1f(backdrop.at('uSettled'), f.settled);
    gl.uniform1f(backdrop.at('uRoom'), f.room * roomReady);
    gl.uniform2f(backdrop.at('uView'), f.width, f.height);
    gl.uniform2f(backdrop.at('uPlate'), plate[0], plate[1]);
    gl.uniform3f(backdrop.at('uPaper'), ...PAPER);
    gl.uniform4f(backdrop.at('uHalo'), blueAt[0], blueAt[1], 0, f.blue * f.power * (1 - f.leak));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, chamber);
    gl.uniform1i(backdrop.at('uChamber'), 0);
    gl.bindVertexArray(screen);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Camera distance that makes one emblem unit measure `radius` pixels at z = 0. The
    // lens shift moves the picture sideways without changing the vanishing point.
    const eye = f.height / 2 / (f.radius * FOV);
    const near = 0.05;
    const far = eye + 4;
    const sx = f.height / f.width / FOV;
    const sy = 1 / FOV;
    const ox = (2 * f.centerX) / f.width - 1;
    const oy = (2 * cy) / f.height - 1;
    const a = (far + near) / (near - far);
    const b = (2 * far * near) / (near - far);
    // projection * translate(0, 0, -eye), column by column
    const projection = [sx, 0, 0, 0, 0, sy, 0, 0, -ox, -oy, a, -1, ox * eye, oy * eye, -a * eye + b, eye];

    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(piece.program);
    gl.uniformMatrix4fv(piece.at('uProjection'), false, projection);
    gl.uniform3f(piece.at('uEye'), 0, 0, eye);
    gl.uniform3f(piece.at('uKey'), ...f.key);
    gl.uniform1f(piece.at('uPower'), f.power);
    gl.uniform1f(piece.at('uLeak'), f.leak);
    gl.uniform4f(piece.at('uBlue'), ...blueAt, f.blue);
    gl.uniform2fv(piece.at('uTriangle[0]'), triangle.outline.flat());

    meshes.forEach((mesh, index) => {
      const [x, y] = travel(index);
      const turn = f.pieces[index]!.turn;
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      const ax = place(c, s, 0);
      const ay = place(-s, c, 0);
      const az = place(0, 0, 1);
      const at = place(x, y, 0);
      gl.uniformMatrix4fv(piece.at('uModel'), false, [...ax, 0, ...ay, 0, ...az, 0, ...at, 1]);
      const angle = BRUSH[mesh.id];
      gl.uniform3f(piece.at('uTangent'), Math.cos(angle), Math.sin(angle), 0);
      gl.uniform1f(piece.at('uGlass'), mesh.id === 'triangle' ? 1 : 0);
      gl.bindVertexArray(mesh.vao);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    });
  }

  return {
    draw,
    setChamber,
    dispose: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}
