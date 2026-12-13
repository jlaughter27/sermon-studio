import React, { useLayoutEffect, useRef } from "react";
import { cancelRender, useVideoConfig } from "remotion";
import { noise2D } from "@remotion/noise";
import { computeSafeBox } from "./churchConfig";
import { TAU, pr, useTimeline } from "./constants";

const VERT_SRC = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

/**
 * Hardened WebGL2 shader host (Wave 0):
 * - Compiles shader & allocates quad VBO ONCE on mount
 * - Dynamic dimensions via `useVideoConfig()` (works on 1900x700, 1080p, 9:16!)
 * - Supports custom `uniforms` + `lumaCap` (`uLumaCap`) for worship plates
 * - React 18 StrictMode-safe `WEBGL_lose_context` cleanup (prevents Chromium's 16-context cap leaks)
 */
export const ShaderStage: React.FC<{
  fragmentShader: string;
  opacity?: number;
  mixBlendMode?: React.CSSProperties["mixBlendMode"];
  uniforms?: Record<string, number | number[]>;
  lumaCap?: number;
}> = ({
  fragmentShader,
  opacity = 1,
  mixBlendMode = "normal",
  uniforms,
  lumaCap = 1.0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glState = useRef<{
    gl: WebGL2RenderingContext;
    prog: WebGLProgram;
    locs: Map<string, WebGLUniformLocation | null>;
  } | null>(null);

  const { width, height } = useVideoConfig();
  const { t, sec } = useTimeline();

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) {
      cancelRender(new Error("ShaderStage: WebGL2RenderingContext unavailable"));
      return;
    }

    let vs: WebGLShader | null = null;
    let fs: WebGLShader | null = null;
    let prog: WebGLProgram | null = null;
    let vbo: WebGLBuffer | null = null;

    const compile = (type: number, src: string): WebGLShader | null => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(sh) ?? "unknown GLSL error";
        gl.deleteShader(sh);
        cancelRender(new Error(`ShaderStage GLSL compile error:\n${log}`));
        return null;
      }
      return sh;
    };

    const init = () => {
      vs = compile(gl.VERTEX_SHADER, VERT_SRC);
      fs = compile(gl.FRAGMENT_SHADER, fragmentShader);
      if (!vs || !fs) return;
      prog = gl.createProgram();
      if (!prog) {
        cancelRender(new Error("ShaderStage: createProgram() returned null"));
        return;
      }
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(prog) ?? "unknown GLSL link error";
        cancelRender(new Error(`ShaderStage GLSL link error:\n${log}`));
        return;
      }
      gl.useProgram(prog);

      vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
      const loc = gl.getAttribLocation(prog, "aPos");
      if (loc >= 0) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      }

      glState.current = {
        gl,
        prog,
        locs: new Map(),
      };
    };

    const onLost = (e: Event) => {
      e.preventDefault();
      glState.current = null;
    };
    const onRestored = () => {
      init();
    };
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    init();

    return () => {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      if (vbo) gl.deleteBuffer(vbo);
      if (prog) gl.deleteProgram(prog);
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      glState.current = null;
      // StrictMode-safe WebGL context release: ONLY release if canvas actually unmounted from DOM
      const ext = gl.getExtension("WEBGL_lose_context");
      queueMicrotask(() => {
        if (!canvas.isConnected) {
          ext?.loseContext();
        }
      });
    };
  }, [fragmentShader]);

  useLayoutEffect(() => {
    const st = glState.current;
    if (!st) return;
    const { gl, prog, locs } = st;
    if (gl.isContextLost()) return;

    const getLoc = (name: string) => {
      if (!locs.has(name)) locs.set(name, gl.getUniformLocation(prog, name));
      return locs.get(name) ?? null;
    };

    gl.viewport(0, 0, width, height);
    gl.useProgram(prog);

    const uRes = getLoc("uRes");
    const uLoopT = getLoc("uLoopT");
    const uTime = getLoc("uTime");
    const uLumaCap = getLoc("uLumaCap");
    if (uRes) gl.uniform2f(uRes, width, height);
    if (uLoopT) gl.uniform1f(uLoopT, t);
    if (uTime) gl.uniform1f(uTime, sec);
    if (uLumaCap) gl.uniform1f(uLumaCap, lumaCap);

    if (uniforms) {
      for (const [k, v] of Object.entries(uniforms)) {
        const u = getLoc(k);
        if (!u) continue;
        if (typeof v === "number") gl.uniform1f(u, v);
        else if (v.length === 2) gl.uniform2f(u, v[0], v[1]);
        else if (v.length === 3) gl.uniform3f(u, v[0], v[1], v[2]);
        else if (v.length === 4) gl.uniform4f(u, v[0], v[1], v[2], v[3]);
      }
    }

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }, [t, sec, width, height, uniforms, lumaCap]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{
        position: "absolute",
        inset: 0,
        width,
        height,
        opacity,
        mixBlendMode,
        pointerEvents: "none",
      }}
    />
  );
};

// ─── Reusable GLSL Center-Luminance Cap Helper (Worship Lyric Plates) ────────
// Covers 100% of the 1026x560 SafeBox (|x| <= 0.54, |y| <= 0.80) before feathering into wings
export const GLSL_LUMA_CAP_FN = `
vec3 applyCenterLumaCap(vec3 col, vec2 uv, float lumaCap) {
  if (lumaCap >= 0.99) return col;
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float centerMask = smoothstep(0.74, 0.54, abs(uv.x - 0.5) * 2.0)
                   * smoothstep(0.96, 0.80, abs(uv.y - 0.5) * 2.0);
  float cap = mix(1.0, min(1.0, lumaCap / max(luma, 1e-4)), centerMask);
  return col * cap;
}
`;

// ─── Bespoke GLSL Shaders (strictly seamless via sin/cos of TAU * uLoopT) ────

export const AURORA_SILK_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform float uLumaCap;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0,0.0)), hash(i + vec2(1.0,0.0)), u.x),
    mix(hash(i + vec2(0.0,1.0)), hash(i + vec2(1.0,1.0)), u.x),
    u.y
  );
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = m * p * 2.02;
    a *= 0.5;
  }
  return v;
}
${GLSL_LUMA_CAP_FN}

void main() {
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float ang = 6.2831853 * uLoopT;
  vec2 drift = vec2(cos(ang) * 0.28, sin(ang) * 0.22);

  float q = fbm(p * 1.45 + drift);
  float r = fbm(p * 1.85 + vec2(q * 1.6, -q * 1.2) - drift * 0.7);
  float silk = smoothstep(0.18, 0.88, fbm(p * 1.3 + r * 1.8));

  vec3 deepNavy = vec3(0.045, 0.068, 0.115);
  vec3 midnightTeal = vec3(0.085, 0.175, 0.245);
  vec3 warmAmber = vec3(0.76, 0.47, 0.21);
  vec3 champagne = vec3(0.98, 0.87, 0.66);

  vec3 col = mix(deepNavy, midnightTeal, smoothstep(0.15, 0.75, q));
  float ribbon = pow(smoothstep(0.38, 0.86, silk), 1.6);
  col = mix(col, warmAmber, ribbon * 0.62);
  float crest = pow(smoothstep(0.68, 0.94, silk * (0.65 + 0.35 * r)), 2.2);
  col += champagne * crest * 0.45;

  float vig = 1.0 - smoothstep(0.38, 1.25, length(p * vec2(0.55, 0.95)));
  col *= (0.62 + 0.38 * vig);
  col = applyCenterLumaCap(col, uv, uLumaCap);

  // Integer-periodic grain with float epsilon so frame 0 === frame N strictly
  float grainPhase = mod(floor(uLoopT * 30.0 + 1e-4), 30.0);
  float grain = (hash(gl_FragCoord.xy + grainPhase) - 0.5) * 0.022;
  outColor = vec4(clamp(col + grain, 0.0, 1.0), 1.0);
}`;

export const GOD_RAYS_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;

void main() {
  vec2 uv = vUv;
  float ang = 6.2831853 * uLoopT;

  vec2 src = vec2(0.22 + sin(ang) * 0.03, 1.28);
  vec2 d = uv - src;
  float theta = atan(d.y, d.x);
  float dist = length(d);

  float rays = 0.0;
  rays += 0.50 * pow(0.5 + 0.5 * sin(theta * 14.0 + sin(ang) * 0.6), 3.0);
  rays += 0.35 * pow(0.5 + 0.5 * sin(theta * 23.0 - cos(ang) * 0.8 + 1.4), 4.0);
  rays += 0.25 * pow(0.5 + 0.5 * sin(theta * 37.0 + sin(ang) * 1.1 + 2.7), 5.0);

  float falloff = exp(-dist * 1.25) * smoothstep(0.0, 0.45, uv.y + 0.2);
  float alpha = clamp(rays * falloff * 0.72, 0.0, 0.75);

  vec3 goldLight = vec3(1.0, 0.84, 0.54);
  outColor = vec4(goldLight * alpha, alpha);
}`;

/**
 * Depth-layered floating golden dust motes & warm bokeh concentrated in the
 * 437px left/right wings (or full-bleed for prayer/atmosphere moments).
 */
export const ParticleWings: React.FC<{
  count?: number;
  color?: string;
  wingsOnly?: boolean;
  maxRadius?: number;
  opacity?: number;
  seed?: number;
}> = ({
  count = 110,
  color = "255, 224, 152",
  wingsOnly = true,
  maxRadius = 9,
  opacity = 0.75,
  seed = 1,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { width, height } = useVideoConfig();
  const { t } = useTimeline();

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    const wingW = computeSafeBox(width, height).left;

    for (let i = 0; i < count; i++) {
      const s = seed * 1000 + i * 17;
      const depth = 0.25 + pr(s + 1) * 0.75;
      let baseX: number;
      if (wingsOnly) {
        const leftWing = i % 2 === 0;
        baseX = leftWing
          ? pr(s + 2) * (wingW - 18)
          : width - wingW + 18 + pr(s + 2) * (wingW - 18);
      } else {
        baseX = pr(s + 2) * width;
      }
      const baseY = pr(s + 3) * height;

      const phase = pr(s + 4) * TAU;
      const speedX = (18 + pr(s + 5) * 34) * depth;
      const speedY = (24 + pr(s + 6) * 44) * depth;
      const nOff = noise2D(
        `p-${seed}-${i}`,
        Math.cos(TAU * t + phase) * 0.5,
        Math.sin(TAU * t + phase) * 0.5
      );
      const x = baseX + Math.sin(TAU * t + phase) * speedX + nOff * 14;
      const y = baseY + Math.cos(TAU * t + phase * 1.3) * speedY;

      const r = 1.4 + Math.pow(depth, 2.2) * maxRadius;
      const twinkle =
        0.35 +
        0.65 * Math.pow(0.5 + 0.5 * Math.sin(TAU * (t * (1 + (i % 2))) + phase), 2);
      const a = opacity * twinkle * (0.28 + 0.72 * (1 - depth * 0.45));

      const grad = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
      grad.addColorStop(0, `rgba(${color}, ${a})`);
      grad.addColorStop(0.45, `rgba(${color}, ${a * 0.45})`);
      grad.addColorStop(1, `rgba(${color}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.2, 0, TAU);
      ctx.fill();
    }
  }, [count, color, wingsOnly, maxRadius, opacity, seed, t, width, height]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{
        position: "absolute",
        inset: 0,
        width,
        height,
        pointerEvents: "none",
      }}
    />
  );
};
