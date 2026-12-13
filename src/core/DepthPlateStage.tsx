import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useVideoConfig } from "remotion";
import { noise2D } from "@remotion/noise";
import { TAU, clamp01, useTimeline } from "./constants";
import { OpticalGlow } from "./Materials";
import { GOD_RAYS_SHADER, ParticleWings, ShaderStage } from "./WebGLStage";

const VERT_25D = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

/**
 * WebGL2 2.5D Parallax Occlusion, Depth-Aware Atmospheric Fog & Vogel-Disk Rack Focus Shader.
 * - 12-step parallax occlusion ray-march prevents foreground silhouette stretching
 * - Depth-aware atmospheric haze & volumetric shafts settle behind near foreground (`depth > 0.62`)
 * - 8-tap Golden-Angle Vogel disk aperture blur gives smooth 70mm cinema depth-of-field on GPU
 */
const FRAG_25D = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform sampler2D uColorTex;
uniform sampler2D uDepthTex;
uniform vec2 uRes;
uniform vec2 uTexSize;
uniform vec2 uCamOffset;
uniform float uZoom;
uniform float uFocusDepth;
uniform float uAperture;
uniform float uFogStrength;
uniform vec3 uFogColor;
uniform float uLoopT;

// Aspect-preserving cover UV transform (matches CSS object-fit: cover)
vec2 coverUv(vec2 uv, vec2 canvasSize, vec2 texSize) {
  float cAspect = canvasSize.x / max(1.0, canvasSize.y);
  float tAspect = texSize.x / max(1.0, texSize.y);
  vec2 scale = cAspect > tAspect
    ? vec2(1.0, tAspect / cAspect)
    : vec2(cAspect / tAspect, 1.0);
  return (uv - 0.5) * scale + 0.5;
}

float sampleDepth(vec2 uv) {
  return texture(uDepthTex, clamp(uv, 0.002, 0.998)).r;
}

// 12-step Parallax Occlusion Ray-March (near=1.0 -> far=0.0)
vec2 parallaxRaymarch(vec2 baseUv, vec2 parallaxVec, out float hitDepth) {
  const int STEPS = 12;
  float layerStep = 1.0 / float(STEPS);
  float curLayer = 1.0;
  vec2 curUv = baseUv - parallaxVec * 0.5;
  vec2 dUv = parallaxVec / float(STEPS);
  float dMap = sampleDepth(curUv);

  for (int i = 0; i < STEPS; i++) {
    if (curLayer <= dMap) break;
    curUv += dUv;
    dMap = sampleDepth(curUv);
    curLayer -= layerStep;
  }

  vec2 prevUv = curUv - dUv;
  float afterD = dMap - curLayer;
  float beforeD = sampleDepth(prevUv) - (curLayer + layerStep);
  float w = afterD / max(1e-4, afterD - beforeD);
  vec2 finalUv = mix(curUv, prevUv, clamp(w, 0.0, 1.0));
  hitDepth = sampleDepth(finalUv);
  return clamp(finalUv, 0.002, 0.998);
}

void main() {
  // Apply cinema dolly zoom around frame center
  vec2 zoomedUv = (vUv - 0.5) / max(1.001, uZoom) + 0.5;
  vec2 baseUv = coverUv(zoomedUv, uRes, uTexSize);

  float depth = 0.5;
  vec2 pUv = parallaxRaymarch(baseUv, uCamOffset, depth);

  // 8-tap Golden-Angle Vogel Disk Optical Depth-of-Field (GPU-native, ~0.2ms)
  float coc = abs(depth - uFocusDepth) * uAperture;
  vec3 accum = texture(uColorTex, pUv).rgb;
  float weightSum = 1.0;

  if (coc > 0.0004) {
    vec2 aspectFix = vec2(uRes.y / max(1.0, uRes.x), 1.0);
    for (int k = 1; k <= 8; k++) {
      float fk = float(k);
      float r = sqrt(fk / 8.5) * coc;
      float theta = fk * 2.39996323;
      vec2 tapUv = clamp(pUv + vec2(cos(theta), sin(theta)) * r * aspectFix, 0.002, 0.998);
      float tapDepth = sampleDepth(tapUv);
      // Prevent crisp foreground edges from bleeding onto blurred background
      float tapW = tapDepth >= depth - 0.08 ? 1.0 : 0.35;
      accum += texture(uColorTex, tapUv).rgb * tapW;
      weightSum += tapW;
    }
  }
  vec3 col = accum / weightSum;

  // Depth-aware atmospheric haze & subtle warm volumetric lift in mid/background
  float farFactor = pow(clamp(1.0 - depth, 0.0, 1.0), 1.45);
  float rayWave = 0.5 + 0.5 * sin((vUv.x * 5.0 - vUv.y * 2.2) + sin(6.2831853 * uLoopT) * 0.65);
  vec3 haze = uFogColor * (0.72 + 0.28 * rayWave);
  col = mix(col, haze, clamp(farFactor * uFogStrength, 0.0, 0.62));

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

function deriveDefaultDepthPath(plate: string): string {
  return plate.replace(/\.(jpe?g|png|webp)$/i, "") + ".depth.png";
}

function createFallbackDepthCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext("2d");
  if (ctx) {
    // Wing-framed architectural fallback depth (wings closer = brighter, center horizon deeper = darker)
    const g = ctx.createRadialGradient(64, 30, 8, 64, 32, 72);
    g.addColorStop(0, "#242424");
    g.addColorStop(0.55, "#686868");
    g.addColorStop(1, "#e2e2e2");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 64);
  }
  return c;
}

export interface DepthPlateStageProps {
  plate: string;
  depthMap?: string;
  /** Parallax amplitude (0.015 subtle sanctuary hold -> 0.048 dramatic micro-film dolly) */
  parallax?: number;
  /** Target focal plane in [0=far horizon, 1=near foreground] */
  focusDepth?: number;
  /** Optical depth-of-field aperture blur radius (0 = pin-sharp everywhere, 0.008 = 70mm f/2.0) */
  aperture?: number;
  /** Depth-aware atmospheric haze intensity in [0, 0.6] */
  fogStrength?: number;
  /** RGB tuple in [0..1] for depth haze */
  fogColor?: [number, number, number];
  /** Optional explicit normalized camera offset override `[camX, camY]` for film director shots */
  cameraOffset?: [number, number];
  /** Optional explicit zoom override (defaults to seamless periodic breathing dolly) */
  zoom?: number;
  lighting?: "candlelight" | "dawn-rays" | "warm-desk" | "none";
  centerScrim?: "dark" | "light" | "none";
  particles?: boolean;
  children?: React.ReactNode;
}

/**
 * True WebGL2 2.5D Depth-Displaced Cinema Plate Stage (V6).
 * Pairs any high-res still plate with its local M2 Max `.depth.png` depth map (`npm run ingest:depth`)
 * to deliver genuine 3D occlusion parallax, depth-aware volumetric haze, and GPU optical rack focus.
 */
export const DepthPlateStage: React.FC<DepthPlateStageProps> = ({
  plate,
  depthMap,
  parallax = 0.028,
  focusDepth = 0.55,
  aperture = 0.0045,
  fogStrength = 0.22,
  fogColor,
  cameraOffset,
  zoom: zoomOverride,
  lighting = "candlelight",
  centerScrim = "dark",
  particles = true,
  children,
}) => {
  const { width, height } = useVideoConfig();
  const { t } = useTimeline();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [textures, setTextures] = useState<{
    colorImg: HTMLImageElement;
    depthSource: HTMLImageElement | HTMLCanvasElement;
  } | null>(null);

  const glRef = useRef<{
    gl: WebGL2RenderingContext;
    prog: WebGLProgram;
    colorTex: WebGLTexture;
    depthTex: WebGLTexture;
    locs: Map<string, WebGLUniformLocation | null>;
  } | null>(null);

  // Deterministically decode RGB + Depth images before Remotion captures frame 0
  useEffect(() => {
    let cancelled = false;
    const handle = delayRender(`Loading 2.5D DepthPlateStage assets (${plate})`);
    const depthRel = depthMap ?? deriveDefaultDepthPath(plate);

    const loadImg = (src: string): Promise<HTMLImageElement> =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = (e) => reject(e);
        img.src = staticFile(src);
      });

    Promise.all([
      loadImg(plate),
      loadImg(depthRel).catch(() => createFallbackDepthCanvas()),
    ])
      .then(([colorImg, depthSource]) => {
        if (!cancelled) setTextures({ colorImg, depthSource });
      })
      .catch((err) => {
        if (!cancelled) cancelRender(err instanceof Error ? err : new Error(String(err)));
      })
      .finally(() => {
        continueRender(handle);
      });

    return () => {
      cancelled = true;
    };
  }, [plate, depthMap]);

  // Compile WebGL2 program & upload RGB + Depth textures ONCE per loaded pair
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !textures) return;

    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) {
      cancelRender(new Error("DepthPlateStage: WebGL2 unavailable"));
      return;
    }

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const info = gl.getShaderInfoLog(sh) ?? "GLSL error";
        gl.deleteShader(sh);
        cancelRender(new Error(`DepthPlateStage shader compile failed:\n${info}`));
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT_25D);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_25D);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      cancelRender(new Error(`DepthPlateStage link error: ${gl.getProgramInfoLog(prog)}`));
      return;
    }
    gl.useProgram(prog);

    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const aPos = gl.getAttribLocation(prog, "aPos");
    if (aPos >= 0) {
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    }

    const uploadTex = (unit: number, source: TexImageSource) => {
      const tex = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      return tex;
    };

    const colorTex = uploadTex(0, textures.colorImg);
    const depthTex = uploadTex(1, textures.depthSource);

    glRef.current = { gl, prog, colorTex, depthTex, locs: new Map() };

    return () => {
      gl.deleteTexture(colorTex);
      gl.deleteTexture(depthTex);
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
  }, [textures]);

  const camX = cameraOffset ? cameraOffset[0] : Math.sin(TAU * t) * parallax;
  const camY = cameraOffset ? cameraOffset[1] : Math.cos(TAU * t) * (parallax * 0.42);
  const zoom = zoomOverride ?? 1.065 + 0.042 * (0.5 - 0.5 * Math.cos(TAU * t));

  const resolvedFog: [number, number, number] =
    fogColor ??
    (lighting === "dawn-rays"
      ? [0.96, 0.84, 0.62]
      : lighting === "warm-desk"
        ? [0.88, 0.76, 0.58]
        : [0.18, 0.13, 0.09]);

  // Draw current frame deterministically
  useLayoutEffect(() => {
    const st = glRef.current;
    if (!st || !textures) return;
    const { gl, prog, colorTex, depthTex, locs } = st;
    if (gl.isContextLost()) return;

    const getLoc = (name: string) => {
      if (!locs.has(name)) locs.set(name, gl.getUniformLocation(prog, name));
      return locs.get(name) ?? null;
    };

    gl.viewport(0, 0, width, height);
    gl.useProgram(prog);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, colorTex);
    gl.uniform1i(getLoc("uColorTex"), 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, depthTex);
    gl.uniform1i(getLoc("uDepthTex"), 1);

    gl.uniform2f(getLoc("uRes"), width, height);
    gl.uniform2f(
      getLoc("uTexSize"),
      textures.colorImg.naturalWidth || width,
      textures.colorImg.naturalHeight || height
    );
    gl.uniform2f(getLoc("uCamOffset"), camX, camY);
    gl.uniform1f(getLoc("uZoom"), zoom);
    gl.uniform1f(getLoc("uFocusDepth"), clamp01(focusDepth));
    gl.uniform1f(getLoc("uAperture"), Math.max(0, aperture));
    gl.uniform1f(getLoc("uFogStrength"), clamp01(fogStrength));
    gl.uniform3f(getLoc("uFogColor"), resolvedFog[0], resolvedFog[1], resolvedFog[2]);
    gl.uniform1f(getLoc("uLoopT"), t);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }, [
    textures,
    width,
    height,
    camX,
    camY,
    zoom,
    focusDepth,
    aperture,
    fogStrength,
    resolvedFog,
    t,
  ]);

  const flicker =
    0.88 +
    0.12 * noise2D("depth-flick", Math.cos(TAU * t * 5) * 1.6, Math.sin(TAU * t * 5) * 1.6);

  return (
    <AbsoluteFill style={{ background: "#0b0908", overflow: "hidden" }}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{ position: "absolute", inset: 0, width, height, pointerEvents: "none" }}
      />

      {lighting === "candlelight" && (
        <>
          <OpticalGlow
            x={Math.round(width * 0.11 + camX * width * 0.45)}
            y={Math.round(height * 0.53 + camY * height * 0.35)}
            radius={Math.round(height * 0.58) * flicker}
            color="255, 186, 88"
            intensity={0.4 * flicker}
          />
          <OpticalGlow
            x={Math.round(width * 0.89 + camX * width * 0.45)}
            y={Math.round(height * 0.48 + camY * height * 0.35)}
            radius={Math.round(height * 0.46) * flicker}
            color="255, 196, 110"
            intensity={0.26 * flicker}
          />
        </>
      )}

      {lighting === "dawn-rays" && (
        <ShaderStage fragmentShader={GOD_RAYS_SHADER} opacity={0.56} mixBlendMode="screen" />
      )}

      {centerScrim === "dark" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse 38% 64% at 50% 50%, rgba(10, 8, 7, 0.54) 0%, rgba(10, 8, 7, 0.22) 60%, rgba(8, 6, 5, 0.32) 100%)",
            pointerEvents: "none",
          }}
        />
      )}

      {centerScrim === "light" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse 34% 58% at 50% 50%, rgba(250, 244, 232, 0.34) 0%, rgba(250, 244, 232, 0.08) 64%, transparent 100%)",
            pointerEvents: "none",
          }}
        />
      )}

      {particles && (
        <ParticleWings
          count={lighting === "warm-desk" ? 65 : 110}
          color={lighting === "dawn-rays" ? "255, 234, 178" : "255, 212, 138"}
          wingsOnly={lighting === "warm-desk"}
          maxRadius={lighting === "warm-desk" ? 4.5 : 6.5}
          opacity={lighting === "warm-desk" ? 0.34 : 0.52}
          seed={311}
        />
      )}

      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 74% 88% at 50% 50%, transparent 52%, rgba(8, 6, 4, 0.44) 100%)",
          pointerEvents: "none",
        }}
      />

      {children}
    </AbsoluteFill>
  );
};
