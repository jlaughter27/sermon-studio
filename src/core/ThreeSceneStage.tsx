import React, { useEffect, useMemo } from "react";
import { AbsoluteFill, staticFile, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useGLTF } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useHoldMode } from "./choreography";
import { TAU, clamp01, pr, useTimeline } from "./constants";

/**
 * Deterministic Catmull-Rom 3D Spline Camera Controller.
 * Evaluates camera position & look-at target strictly from `frame / durationInFrames`
 * (NEVER R3F `useFrame(delta)`), guaranteeing bit-identical parallel rendering.
 */
export const SplineCameraRig: React.FC<{
  waypoints?: [number, number, number][];
  lookAtPoints?: [number, number, number][];
  closedLoop?: boolean;
}> = ({
  waypoints = [
    [0, 1.8, 9.5],
    [1.6, 2.1, 6.2],
    [0, 2.3, 3.4],
  ],
  lookAtPoints = [
    [0, 1.4, -4],
    [0, 1.6, -6],
  ],
  closedLoop = false,
}) => {
  const { camera } = useThree();
  const { t } = useTimeline();
  const holdOnly = useHoldMode();

  const posCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        waypoints.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
        closedLoop
      ),
    [waypoints, closedLoop]
  );

  const lookCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        lookAtPoints.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
        closedLoop
      ),
    [lookAtPoints, closedLoop]
  );

  const u = closedLoop || holdOnly ? t % 1 : clamp01(t);
  const camPos = posCurve.getPointAt(u);
  const target = lookCurve.getPointAt(u);

  camera.position.copy(camPos);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  return null;
};

/**
 * Frame-Accurate Deterministic GLB/GLTF Skeletal Character & Prop Actor.
 * Seeks `THREE.AnimationMixer` directly via `mixer.setTime(timeSec)` — zero delta drift.
 */
export const DeterministicGltfActor: React.FC<{
  src: string;
  clipIndex?: number;
  clipName?: string;
  playbackRate?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}> = ({
  src,
  clipIndex = 0,
  clipName,
  playbackRate = 1,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}) => {
  const { sec } = useTimeline();
  const resolvedUrl = src.startsWith("http") || src.startsWith("/") ? src : staticFile(src);
  const { scene, animations } = useGLTF(resolvedUrl);

  const mixer = useMemo(() => new THREE.AnimationMixer(scene), [scene]);

  useEffect(() => {
    if (animations.length === 0) return;
    const clip =
      (clipName ? animations.find((a) => a.name === clipName) : undefined) ??
      animations[Math.min(clipIndex, animations.length - 1)];
    if (clip) {
      const action = mixer.clipAction(clip);
      action.reset().play();
    }
    return () => {
      mixer.stopAllAction();
    };
  }, [mixer, animations, clipIndex, clipName]);

  if (animations.length > 0) {
    mixer.setTime(sec * playbackRate);
    scene.updateMatrixWorld(true);
  }

  return (
    <primitive
      object={scene}
      position={position}
      rotation={rotation}
      scale={[scale, scale, scale]}
    />
  );
};

/**
 * Built-In Procedural 3D Sacred Colonnade & Floating Golden Ember Sanctuary
 * (Ready out of the box with zero external `.glb` downloads required).
 */
const SacredSanctuary3DWorld: React.FC<{ preset: "sacred-colonnade" | "starlit-wilderness" }> = ({
  preset,
}) => {
  const { t } = useTimeline();
  const emberCount = 140;

  const embers = useMemo(
    () =>
      Array.from({ length: emberCount }, (_, i) => ({
        x: (pr(i * 13 + 1) - 0.5) * 14,
        y: 0.4 + pr(i * 17 + 2) * 5.2,
        z: -1.5 - pr(i * 23 + 3) * 12,
        s: 0.012 + pr(i * 29 + 4) * 0.022,
        ph: pr(i * 31 + 5) * TAU,
      })),
    []
  );

  const pillars = useMemo(
    () =>
      preset === "sacred-colonnade"
        ? [-4.4, -2.6, 2.6, 4.4].flatMap((x) =>
            [-1.5, -5.0, -8.5].map((z) => ({ x, z }))
          )
        : [],
    [preset]
  );

  return (
    <>
      <color attach="background" args={[preset === "sacred-colonnade" ? "#0e0b09" : "#070b14"]} />
      <fog
        attach="fog"
        args={[preset === "sacred-colonnade" ? "#1a130d" : "#0b1324", 4, 18]}
      />
      <ambientLight intensity={0.42} color={preset === "sacred-colonnade" ? "#f5d7a1" : "#9bb8e8"} />
      <directionalLight
        position={[3.5, 7.5, -6]}
        intensity={2.1}
        color={preset === "sacred-colonnade" ? "#ffcf7c" : "#ffdca8"}
      />
      <pointLight position={[0, 2.6, -5.5]} intensity={3.2} distance={14} color="#ffbe66" />

      {/* Warm Stone Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -4]}>
        <planeGeometry args={[32, 32]} />
        <meshStandardMaterial
          color={preset === "sacred-colonnade" ? "#211913" : "#141a26"}
          roughness={0.82}
          metalness={0.12}
        />
      </mesh>

      {/* Stone Sanctuary Pillars */}
      {pillars.map((p, idx) => (
        <group key={idx} position={[p.x, 0, p.z]}>
          <mesh position={[0, 2.4, 0]}>
            <cylinderGeometry args={[0.34, 0.4, 4.8, 24]} />
            <meshStandardMaterial color="#3b2d22" roughness={0.76} metalness={0.08} />
          </mesh>
          <mesh position={[0, 0.14, 0]}>
            <boxGeometry args={[1.02, 0.28, 1.02]} />
            <meshStandardMaterial color="#2c2118" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Distant Glowing Sacred Arch / Horizon Portal */}
      <mesh position={[0, 2.1, -10.5]}>
        <torusGeometry args={[1.65, 0.06, 16, 64]} />
        <meshStandardMaterial color="#f5cf82" emissive="#e8b254" emissiveIntensity={1.4} />
      </mesh>

      {/* Periodic 3D Golden Dust / Starlight Embers */}
      {embers.map((e, idx) => {
        const y = e.y + Math.sin(TAU * t + e.ph) * 0.35;
        const x = e.x + Math.cos(TAU * t + e.ph) * 0.28;
        return (
          <mesh key={idx} position={[x, y, e.z]}>
            <sphereGeometry args={[e.s, 8, 8]} />
            <meshBasicMaterial color="#ffe29e" />
          </mesh>
        );
      })}
    </>
  );
};

export interface ThreeSceneStageProps {
  preset?: "sacred-colonnade" | "starlit-wilderness";
  gltfSrc?: string;
  gltfScale?: number;
  waypoints?: [number, number, number][];
  lookAtPoints?: [number, number, number][];
  closedLoop?: boolean;
  children?: React.ReactNode;
}

export const ThreeSceneStage: React.FC<ThreeSceneStageProps> = ({
  preset = "sacred-colonnade",
  gltfSrc,
  gltfScale = 1,
  waypoints,
  lookAtPoints,
  closedLoop = false,
  children,
}) => {
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill>
      <ThreeCanvas
        width={width}
        height={height}
        camera={{ fov: 42, near: 0.1, far: 60, position: [0, 1.8, 9.5] }}
      >
        <SplineCameraRig
          waypoints={waypoints}
          lookAtPoints={lookAtPoints}
          closedLoop={closedLoop}
        />
        <SacredSanctuary3DWorld preset={preset} />
        {gltfSrc && <DeterministicGltfActor src={gltfSrc} scale={gltfScale} />}
      </ThreeCanvas>
      {children}
    </AbsoluteFill>
  );
};
