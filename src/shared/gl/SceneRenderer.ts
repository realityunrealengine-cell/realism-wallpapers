// Minimal WebGL2 full-screen fragment-shader runner shared by the live-wallpaper player,
// the in-app live previews and the offline asset generator.
import { COMMON_GLSL } from './common';

export interface SceneShader {
  /** Body of the shader: must define `void mainImage(out vec4 c, in vec2 p)`. */
  frag: string;
}

const VERT = `#version 300 es
in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

function buildFrag(body: string, aa: number): string {
  return `#version 300 es
precision highp float;
precision highp int;
uniform vec3 iResolution;
uniform float iTime;
uniform float iQuality;
uniform vec2 iOrigin;
out vec4 outColor;
#define AA ${Math.max(1, Math.floor(aa))}
${COMMON_GLSL}
${body}
void main(){
  vec2 fc = gl_FragCoord.xy + iOrigin;
  vec3 col = vec3(0.0);
#if AA > 1
  for (int j = 0; j < AA; j++)
  for (int i = 0; i < AA; i++) {
    vec4 c; mainImage(c, fc + (vec2(float(i), float(j)) + 0.5) / float(AA) - 0.5);
    col += clamp(c.rgb, 0.0, 1.0);
  }
  col /= float(AA * AA);
#else
  vec4 c; mainImage(c, fc); col = clamp(c.rgb, 0.0, 1.0);
#endif
  // Triangular dithering removes banding in smooth gradients.
  float d = hash12(gl_FragCoord.xy + fract(iTime) * 13.0) + hash12(gl_FragCoord.yx * 1.37 + 7.0) - 1.0;
  col += d / 255.0;
  outColor = vec4(col, 1.0);
}`;
}

export interface RendererOptions {
  aa?: number;
  preserveDrawingBuffer?: boolean;
  powerPreference?: WebGLPowerPreference;
}

export class SceneRenderer {
  readonly gl: WebGL2RenderingContext;
  private program: WebGLProgram | null = null;
  private uRes: WebGLUniformLocation | null = null;
  private uTime: WebGLUniformLocation | null = null;
  private uQuality: WebGLUniformLocation | null = null;
  private uOrigin: WebGLUniformLocation | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private buffer: WebGLBuffer | null = null;
  quality = 1;

  constructor(readonly canvas: HTMLCanvasElement, private opts: RendererOptions = {}) {
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: !!opts.preserveDrawingBuffer,
      powerPreference: opts.powerPreference ?? 'default',
      desynchronized: false,
    });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  }

  setScene(scene: SceneShader) {
    const gl = this.gl;
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s);
        gl.deleteShader(s);
        throw new Error('Shader compile error: ' + log);
      }
      return s;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, buildFrag(scene.frag, this.opts.aa ?? 1));
    const p = gl.createProgram()!;
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Program link error: ' + gl.getProgramInfoLog(p));
    if (this.program) gl.deleteProgram(this.program);
    this.program = p;
    gl.useProgram(p);
    this.uRes = gl.getUniformLocation(p, 'iResolution');
    this.uTime = gl.getUniformLocation(p, 'iTime');
    this.uQuality = gl.getUniformLocation(p, 'iQuality');
    this.uOrigin = gl.getUniformLocation(p, 'iOrigin');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  /** Resize the drawing buffer to CSS size × devicePixelRatio × scale. */
  fit(scale: number) {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr * scale));
    const h = Math.max(1, Math.round(this.canvas.clientHeight * dpr * scale));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  render(time: number) {
    const gl = this.gl;
    if (!this.program) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.uniform3f(this.uRes, this.canvas.width, this.canvas.height, 1);
    gl.uniform1f(this.uTime, time);
    gl.uniform1f(this.uQuality, this.quality);
    gl.uniform2f(this.uOrigin, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /**
   * Offline rendering of a huge frame in tiles (keeps every draw call short so the GPU
   * watchdog never resets the context). The full virtual resolution is `w`×`h`.
   */
  renderTiled(time: number, w: number, h: number, tile = 512) {
    const gl = this.gl;
    if (!this.program) return;
    this.canvas.width = w;
    this.canvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.uniform3f(this.uRes, w, h, 1);
    gl.uniform1f(this.uTime, time);
    gl.uniform1f(this.uQuality, this.quality);
    gl.uniform2f(this.uOrigin, 0, 0);
    gl.enable(gl.SCISSOR_TEST);
    for (let y = 0; y < h; y += tile) {
      for (let x = 0; x < w; x += tile) {
        gl.scissor(x, y, Math.min(tile, w - x), Math.min(tile, h - y));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.finish();
      }
    }
    gl.disable(gl.SCISSOR_TEST);
  }

  dispose() {
    const gl = this.gl;
    if (this.program) gl.deleteProgram(this.program);
    if (this.buffer) gl.deleteBuffer(this.buffer);
    if (this.vao) gl.deleteVertexArray(this.vao);
    this.program = null;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
