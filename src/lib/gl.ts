/** The little of WebGL2 that the opening, the pattern and the games share. */
export interface Program {
  program: WebGLProgram;
  at(name: string): WebGLUniformLocation | null;
}

export type Source = readonly [vertex: string, fragment: string];

/**
 * Compiles without blocking the page. Returns null when the driver rejects any of them.
 *
 * The work goes to the driver first and the question comes later: asking before it is ready
 * would freeze the page, words included.
 */
export async function createPrograms(
  gl: WebGL2RenderingContext,
  sources: readonly Source[],
): Promise<Program[] | null> {
  const programs = sources.map(([vertex, fragment]) => {
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) continue;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    return program;
  });

  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  if (parallel) {
    const done = (program: WebGLProgram): boolean => gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR);
    while (!gl.isContextLost() && !programs.every(done)) {
      // Not a frame: a tab opened in the background has none, and it can get ready meanwhile.
      await new Promise((next) => setTimeout(next, 16));
    }
  }

  const ready: Program[] = [];
  for (const program of programs) {
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (import.meta.env.DEV) {
        for (const shader of gl.getAttachedShaders(program) ?? []) console.error(gl.getShaderInfoLog(shader));
        console.error(gl.getProgramInfoLog(program));
      }
      return null;
    }
    const cache = new Map<string, WebGLUniformLocation | null>();
    ready.push({
      program,
      at(name) {
        if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name));
        return cache.get(name) ?? null;
      },
    });
  }
  return ready;
}

/** Points an attribute at the buffer that is bound now. `perInstance` moves on once per piece. */
export function attribute(
  gl: WebGL2RenderingContext,
  { program }: Program,
  name: string,
  size: number,
  stride: number,
  offset: number,
  perInstance = false,
): void {
  const location = gl.getAttribLocation(program, name);
  if (location < 0) return;
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset);
  if (perInstance) gl.vertexAttribDivisor(location, 1);
}
