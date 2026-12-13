import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cancelRender, continueRender, delayRender, staticFile, useVideoConfig } from "remotion";
import { useTimeline } from "../core/constants";
import { ShaderStage } from "../core/WebGLStage";
import { hexToRgb01 } from "./ColorScience";

export type GraphicSurfaceEffect =
  | "risograph"
  | "halftone"
  | "bayer-dither"
  | "duotone"
  | "fluted-glass";

const VERT_SURFACE = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

/**
 * Multi-Mode WebGL2 Graphic Design Print & Optical Surface Fragment Shader:
 *   uMode = 0: Risograph 2-Ink Soy Print (misregistered spot channels + organic drum grain)
 *   uMode = 1: Rotated 45° Optical Dot Halftone Screen
 *   uMode = 2: Ordered 4×4 Bayer Matrix Brutalist Dither
 *   uMode = 3: 3-Stop Perceptual Duotone / Tritone Gradient Map
 *   uMode = 4: Architectural Vertical Fluted / Reeded Glass Refraction
 */
const FRAG_SURFACE = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform sampler2D uTex;
uniform vec2 uRes;
uniform vec2 uTexSize;
uniform int uMode;
uniform vec3 uPaper;
uniform vec3 uInkA;
uniform vec3 uInkB;
uniform float uFrequency;
uniform float uLoopT;

vec2 coverUv(vec2 uv, vec2 canvasSize, vec2 texSize) {
  float cAspect = canvasSize.x / max(1.0, canvasSize.y);
  float tAspect = texSize.x / max(1.0, texSize.y);
  vec2 scale = cAspect > tAspect
    ? vec2(1.0, tAspect / cAspect)
    : vec2(cAspect / tAspect, 1.0);
  return clamp((uv - 0.5) * scale + 0.5, 0.002, 0.998);
}

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float bayer4x4(ivec2 p) {
  int x = p.x & 3;
  int y = p.y & 3;
  int idx = y * 4 + x;
  int m[16] = int[16](
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5
  );
  return (float(m[idx]) + 0.5) / 16.0;
}

void main() {
  vec2 uv = coverUv(vUv, uRes, uTexSize);

  // Mode 4: Architectural Fluted / Reeded Glass
  if (uMode == 4) {
    float ribs = max(12.0, uFrequency * 0.55);
    float phase = fract(vUv.x * ribs);
    float normalX = (phase - 0.5) * 2.0;
    float refractOffset = sin(normalX * 1.570796) * 0.022;
    vec2 rUv = coverUv(vec2(vUv.x + refractOffset, vUv.y), uRes, uTexSize);
    vec3 base = texture(uTex, rUv).rgb;
    // Mix subtle brand duotone tint + specular rib highlight
    float ribSheen = pow(1.0 - abs(normalX), 3.2) * 0.16;
    float ribEdge = pow(abs(normalX), 6.0) * 0.18;
    vec3 col = mix(base, mix(uInkA, uPaper, luma(base)), 0.28) + ribSheen - ribEdge;
    outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    return;
  }

  // Mode 0: Risograph 2-Spot-Ink Separation with Plate Misregistration & Drum Grain
  if (uMode == 0) {
    vec2 pxShift = vec2(2.6, -1.8) / max(vec2(1.0), uRes);
    vec3 sampleA = texture(uTex, clamp(uv + pxShift, 0.002, 0.998)).rgb;
    vec3 sampleB = texture(uTex, clamp(uv - pxShift, 0.002, 0.998)).rgb;

    float grain = (hash(floor(gl_FragCoord.xy)) - 0.5) * 0.16;
    // Ink A carries deep shadow structure; Ink B carries warm/vibrant mid-highlights
    float densityA = clamp((1.0 - luma(sampleA)) * 1.18 + grain, 0.0, 1.0);
    float densityB = clamp(smoothstep(0.22, 0.78, sampleB.r * 0.65 + (1.0 - sampleB.b) * 0.35) * 0.85 + grain * 0.8, 0.0, 1.0);

    // Multiplicative soy-ink absorption onto unbleached paper stock
    vec3 afterA = mix(uPaper, uInkA, smoothstep(0.12, 0.88, densityA));
    vec3 overprint = afterA * mix(vec3(1.0), uInkB / max(vec3(0.08), uPaper), densityB * 0.72);
    vec3 col = mix(afterA, mix(uInkB, overprint, 0.55), densityB * 0.68);
    outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    return;
  }

  vec3 src = texture(uTex, uv).rgb;
  float Y = clamp(luma(src), 0.0, 1.0);

  // Mode 1: Classic 45° Rotated Dot Halftone Screen
  if (uMode == 1) {
    float aspect = uRes.x / max(1.0, uRes.y);
    vec2 p = vec2(vUv.x * aspect, vUv.y);
    float cs = 0.70710678;
    mat2 rot = mat2(cs, -cs, cs, cs);
    vec2 cell = fract(rot * p * uFrequency) - 0.5;
    float dist = length(cell);
    float inkAmt = 1.0 - Y;
    float radius = sqrt(clamp(inkAmt, 0.0, 0.96)) * 0.66;
    float dotMask = 1.0 - smoothstep(radius - 0.05, radius + 0.05, dist);
    vec3 col = mix(uPaper, uInkA, dotMask);
    outColor = vec4(col, 1.0);
    return;
  }

  // Mode 2: Ordered 4×4 Bayer Matrix Brutalist Dither
  if (uMode == 2) {
    ivec2 pix = ivec2(gl_FragCoord.xy / 2.0);
    float thresh = bayer4x4(pix);
    float adjusted = Y + (thresh - 0.5) * 0.42;
    vec3 col = adjusted < 0.38 ? uInkA : (adjusted < 0.68 ? uInkB : uPaper);
    outColor = vec4(col, 1.0);
    return;
  }

  // Mode 3: Perceptual 3-Stop Duotone / Tritone Gradient Map
  vec3 lowToMid = mix(uInkA, uInkB, smoothstep(0.04, 0.54, Y));
  vec3 fullMap = mix(lowToMid, uPaper, smoothstep(0.50, 0.96, Y));
  float fineGrain = (hash(gl_FragCoord.xy + floor(uLoopT * 24.0)) - 0.5) * 0.025;
  outColor = vec4(clamp(fullMap + fineGrain, 0.0, 1.0), 1.0);
}`;

const MODE_INDEX: Record<GraphicSurfaceEffect, number> = {
  risograph: 0,
  halftone: 1,
  "bayer-dither": 2,
  duotone: 3,
  "fluted-glass": 4,
};

/**
 * Hardware-Accelerated Graphic Design Surface Filter (<GraphicImageShader>).
 * Renders Risograph 2-ink prints, rotated dot halftones, Bayer brutalist dithering,
 * tritone gradient maps, and fluted glass refraction at any digital or 300-DPI resolution.
 */
export const GraphicImageShader: React.FC<{
  src: string;
  effect?: GraphicSurfaceEffect;
  paperColor?: string;
  inkA?: string;
  inkB?: string;
  frequency?: number;
  width?: number;
  height?: number;
  borderRadius?: number;
  style?: React.CSSProperties;
}> = ({
  src,
  effect = "risograph",
  paperColor = "#f4efe4",
  inkA = "#1c3fd1",
  inkB = "#e84a38",
  frequency = 78,
  width: propW,
  height: propH,
  borderRadius = 0,
  style,
}) => {
  const vc = useVideoConfig();
  const { t } = useTimeline();
  const w = Math.max(2, Math.round(propW ?? vc.width));
  const h = Math.max(2, Math.round(propH ?? vc.height));

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const glRef = useRef<{
    gl: WebGL2RenderingContext;
    prog: WebGLProgram;
    tex: WebGLTexture;
    locs: Map<string, WebGLUniformLocation | null>;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const handle = delayRender(`Loading GraphicImageShader (${src})`);
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      if (!cancelled) setImg(image);
      continueRender(handle);
    };
    image.onerror = (err) => {
      if (!cancelled) cancelRender(new Error(`Failed loading ${src}: ${String(err)}`));
      continueRender(handle);
    };
    image.src = src.startsWith("http") || src.startsWith("/") ? src : staticFile(src);
    return () => {
      cancelled = true;
    };
  }, [src]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !img) return;
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) {
      cancelRender(new Error("GraphicImageShader: WebGL2 unavailable"));
      return;
    }

    const compile = (type: number, code: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, code);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        cancelRender(new Error(gl.getShaderInfoLog(s) ?? "GLSL compile error"));
      }
      return s;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT_SURFACE);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SURFACE);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const aPos = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

    glRef.current = { gl, prog, tex, locs: new Map() };

    return () => {
      gl.deleteTexture(tex);
      if (vbo) gl.deleteBuffer(vbo);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      glRef.current = null;
      const ext = gl.getExtension("WEBGL_lose_context");
      queueMicrotask(() => {
        if (!canvas.isConnected) ext?.loseContext();
      });
    };
  }, [img]);

  useLayoutEffect(() => {
    const st = glRef.current;
    if (!st || !img) return;
    const { gl, prog, tex, locs } = st;
    if (gl.isContextLost()) return;

    const loc = (name: string) => {
      if (!locs.has(name)) locs.set(name, gl.getUniformLocation(prog, name));
      return locs.get(name) ?? null;
    };

    const pRgb = hexToRgb01(paperColor);
    const aRgb = hexToRgb01(inkA);
    const bRgb = hexToRgb01(inkB);

    gl.viewport(0, 0, w, h);
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(loc("uTex"), 0);
    gl.uniform2f(loc("uRes"), w, h);
    gl.uniform2f(loc("uTexSize"), img.naturalWidth || w, img.naturalHeight || h);
    gl.uniform1i(loc("uMode"), MODE_INDEX[effect]);
    gl.uniform3f(loc("uPaper"), pRgb[0], pRgb[1], pRgb[2]);
    gl.uniform3f(loc("uInkA"), aRgb[0], aRgb[1], aRgb[2]);
    gl.uniform3f(loc("uInkB"), bRgb[0], bRgb[1], bRgb[2]);
    gl.uniform1f(loc("uFrequency"), frequency);
    gl.uniform1f(loc("uLoopT"), t);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }, [img, w, h, effect, paperColor, inkA, inkB, frequency, t]);

  return (
    <canvas
      ref={canvasRef}
      width={w}
      height={h}
      style={{
        width: "100%",
        height: "100%",
        display: "block",
        borderRadius,
        ...style,
      }}
    />
  );
};

// ─── Procedural 4-Point Organic Mesh Gradient Shader (<MeshGradientStage>) ───

const MESH_GRADIENT_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uLoopT;
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec2 uv = vUv;
  float ang = 6.2831853 * uLoopT;

  vec2 p0 = vec2(0.18 + 0.14 * cos(ang), 0.22 + 0.12 * sin(ang));
  vec2 p1 = vec2(0.82 + 0.12 * sin(ang), 0.26 - 0.14 * cos(ang));
  vec2 p2 = vec2(0.24 - 0.12 * sin(ang), 0.80 + 0.10 * cos(ang));
  vec2 p3 = vec2(0.78 - 0.14 * cos(ang), 0.76 - 0.12 * sin(ang));

  float w0 = 1.0 / (pow(distance(uv, p0), 1.85) + 0.08);
  float w1 = 1.0 / (pow(distance(uv, p1), 1.85) + 0.08);
  float w2 = 1.0 / (pow(distance(uv, p2), 1.85) + 0.08);
  float w3 = 1.0 / (pow(distance(uv, p3), 1.85) + 0.08);

  vec3 col = (uC0 * w0 + uC1 * w1 + uC2 * w2 + uC3 * w3) / (w0 + w1 + w2 + w3);
  float grain = (hash(gl_FragCoord.xy) - 0.5) * 0.022;
  outColor = vec4(clamp(col + grain, 0.0, 1.0), 1.0);
}`;

export const MeshGradientStage: React.FC<{
  colors: [string, string, string, string];
  opacity?: number;
}> = ({ colors, opacity = 1 }) => {
  const c0 = hexToRgb01(colors[0]);
  const c1 = hexToRgb01(colors[1]);
  const c2 = hexToRgb01(colors[2]);
  const c3 = hexToRgb01(colors[3]);
  return (
    <ShaderStage
      fragmentShader={MESH_GRADIENT_SHADER}
      opacity={opacity}
      uniforms={{ uC0: c0, uC1: c1, uC2: c2, uC3: c3 }}
    />
  );
};
