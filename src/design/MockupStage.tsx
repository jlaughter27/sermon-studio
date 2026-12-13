import React, { useEffect, useState } from "react";
import { AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { z } from "zod";
import { TAU, useTimeline } from "../core/constants";
import { TYPE_PROFILES } from "../core/TypeSystem";

export const MockupTypeSchema = z.enum([
  "hardcover-book",
  "gallery-frame",
  "macbook-display",
  "sanctuary-stage",
]);
export type MockupTypeId = z.infer<typeof MockupTypeSchema>;

export const MockupStageSchema = z.object({
  mockup: MockupTypeSchema.default("hardcover-book"),
  artSrc: z.string().default("plates/bethlehem-lantern.jpg"),
  spineColor: z.string().default("#8c3116"),
  studioBg: z.string().default("#161514"),
  captionKicker: z.string().optional(),
  captionTitle: z.string().optional(),
});

export type MockupStageProps = z.infer<typeof MockupStageSchema>;

const MockupCamera: React.FC<{ mockup: MockupTypeId }> = ({ mockup }) => {
  const { camera } = useThree();
  const { t } = useTimeline();

  const swayX = Math.sin(TAU * t) * 0.35;
  const swayY = Math.cos(TAU * t) * 0.14;

  if (mockup === "sanctuary-stage") {
    camera.position.set(swayX * 0.8, 1.35 + swayY * 0.25, 7.6);
    camera.lookAt(0, 1.45, 0);
  } else if (mockup === "hardcover-book") {
    camera.position.set(-1.15 + swayX, 0.65 + swayY, 5.75);
    camera.lookAt(-0.1, -0.04, 0);
  } else if (mockup === "gallery-frame") {
    camera.position.set(0.35 + swayX * 0.7, 0.15 + swayY * 0.5, 4.4);
    camera.lookAt(0, 0.05, 0);
  } else {
    camera.position.set(0.55 + swayX * 0.8, 0.65 + swayY * 0.4, 4.6);
    camera.lookAt(0, 0.1, 0);
  }
  camera.updateMatrixWorld();
  return null;
};

const MockupScene3D: React.FC<{
  mockup: MockupTypeId;
  artTex: THREE.Texture;
  spineColor: string;
  studioBg: string;
}> = ({ mockup, artTex, spineColor, studioBg }) => {
  const { t } = useTimeline();
  const gentleYaw = Math.sin(TAU * t) * 0.12;

  return (
    <>
      <color attach="background" args={[studioBg]} />
      <ambientLight intensity={0.72} color="#f6efe4" />
      <directionalLight position={[4.5, 6.5, 5.5]} intensity={1.85} color="#fff2db" />
      <directionalLight position={[-4.0, 2.5, 2.0]} intensity={0.55} color="#b8ceef" />

      {/* 1. 3D Cloth-Bound Hardcover Monograph / Study Journal */}
      {mockup === "hardcover-book" && (
        <group rotation={[0.08, 0.36 + gentleYaw, -0.03]} position={[0, 0.05, 0]}>
          {/* Studio Plinth Shadow Plane */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.1, -1.52, -0.1]}>
            <circleGeometry args={[1.65, 48]} />
            <meshBasicMaterial color="#090808" transparent opacity={0.48} />
          </mesh>
          {/* Ivory Paper Page Block */}
          <mesh position={[0.04, 0, 0]}>
            <boxGeometry args={[2.02, 2.78, 0.28]} />
            <meshStandardMaterial color="#efe8d8" roughness={0.85} />
          </mesh>
          {/* Back Hardcover Board */}
          <mesh position={[0, 0, -0.15]}>
            <boxGeometry args={[2.1, 2.88, 0.04]} />
            <meshStandardMaterial color={spineColor} roughness={0.68} />
          </mesh>
          {/* Cloth Spine Binding */}
          <mesh position={[-1.03, 0, 0]}>
            <boxGeometry args={[0.08, 2.88, 0.34]} />
            <meshStandardMaterial color={spineColor} roughness={0.72} />
          </mesh>
          {/* Front Hardcover Board + UV Artwork Plane */}
          <mesh position={[0.02, 0, 0.15]}>
            <boxGeometry args={[2.06, 2.88, 0.04]} />
            <meshStandardMaterial color={spineColor} roughness={0.62} />
          </mesh>
          <mesh position={[0.04, 0, 0.173]}>
            <planeGeometry args={[1.98, 2.82]} />
            <meshStandardMaterial map={artTex} roughness={0.44} metalness={0.04} />
          </mesh>
        </group>
      )}

      {/* 2. Brushed-Oak Framed Gallery Print with Recessed Matboard */}
      {mockup === "gallery-frame" && (
        <group rotation={[0, -0.12 + gentleYaw * 0.6, 0]}>
          {/* Plaster Gallery Wall */}
          <mesh position={[0, 0, -0.25]}>
            <planeGeometry args={[14, 9]} />
            <meshStandardMaterial color="#cfc8bc" roughness={0.92} />
          </mesh>
          {/* Outer Hardwood Frame */}
          <mesh position={[0, 0.05, -0.06]}>
            <boxGeometry args={[2.52, 3.28, 0.14]} />
            <meshStandardMaterial color="#2a211a" roughness={0.55} />
          </mesh>
          {/* Warm Museum Matboard */}
          <mesh position={[0, 0.05, 0.015]}>
            <planeGeometry args={[2.32, 3.08]} />
            <meshStandardMaterial color="#f5f0e5" roughness={0.88} />
          </mesh>
          {/* Mounted Poster Print */}
          <mesh position={[0, 0.05, 0.022]}>
            <planeGeometry args={[1.92, 2.58]} />
            <meshStandardMaterial map={artTex} roughness={0.38} />
          </mesh>
        </group>
      )}

      {/* 3. Studio Aluminum Laptop Display */}
      {mockup === "macbook-display" && (
        <group rotation={[0.05, -0.22 + gentleYaw * 0.7, 0]} position={[0, -0.28, 0]}>
          {/* Aluminum Base Deck */}
          <mesh position={[0, -0.68, 0.82]}>
            <boxGeometry args={[3.2, 0.08, 2.1]} />
            <meshStandardMaterial color="#8c9099" roughness={0.32} metalness={0.78} />
          </mesh>
          {/* Keyboard Well */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.635, 0.72]}>
            <planeGeometry args={[2.75, 1.15]} />
            <meshStandardMaterial color="#181a1f" roughness={0.7} />
          </mesh>
          {/* Tilted Display Lid + Illuminated Screen */}
          <group position={[0, -0.64, -0.22]} rotation={[-0.18, 0, 0]}>
            <mesh position={[0, 1.02, 0]}>
              <boxGeometry args={[3.2, 2.04, 0.06]} />
              <meshStandardMaterial color="#7a7e87" roughness={0.34} metalness={0.78} />
            </mesh>
            <mesh position={[0, 1.02, 0.032]}>
              <planeGeometry args={[3.04, 1.88]} />
              <meshBasicMaterial map={artTex} />
            </mesh>
          </group>
        </group>
      )}

      {/* 4. In-Room Architectural Ultra-Wide LED Wall Stage Preview */}
      {mockup === "sanctuary-stage" && (
        <group>
          <fog attach="fog" args={["#0b0a09", 6, 18]} />
          {/* Auditorium Stage Deck */}
          <mesh position={[0, 0.22, 0.5]}>
            <boxGeometry args={[9.2, 0.44, 3.8]} />
            <meshStandardMaterial color="#231a13" roughness={0.62} metalness={0.08} />
          </mesh>
          {/* Auditorium Floor */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 2]}>
            <planeGeometry args={[20, 16]} />
            <meshStandardMaterial color="#11100f" roughness={0.85} />
          </mesh>
          {/* Ultra-Wide Emissive LED Wall (19:7 Aspect Ratio) */}
          <mesh position={[0, 1.88, -0.9]}>
            <planeGeometry args={[6.46, 2.38]} />
            <meshBasicMaterial map={artTex} />
          </mesh>
          {/* Subtle LED Screen Glow Spill onto Stage */}
          <pointLight position={[0, 1.8, 0.4]} intensity={2.4} distance={8} color="#f5d393" />
          {/* Minimalist Pulpit / Lectern Silhouette for Human-Scale Reference */}
          <mesh position={[0, 0.82, 1.05]}>
            <cylinderGeometry args={[0.04, 0.05, 0.76, 12]} />
            <meshStandardMaterial color="#181615" roughness={0.5} metalness={0.5} />
          </mesh>
          <mesh position={[0, 1.22, 1.05]} rotation={[0.25, 0, 0]}>
            <boxGeometry args={[0.56, 0.03, 0.38]} />
            <meshStandardMaterial color="#2b2118" roughness={0.6} />
          </mesh>
        </group>
      )}
    </>
  );
};

/**
 * 3D Physical & Environmental Mockup Stage (<MockupStage>).
 * Wraps any generated poster, book cover, UI deck, or LED slide onto a physical 3D object
 * (`hardcover-book`, `gallery-frame`, `macbook-display`, `sanctuary-stage`) with PBR lighting.
 */
export const MockupStage: React.FC<MockupStageProps> = (rawProps) => {
  const props = MockupStageSchema.parse(rawProps);
  const { width, height } = useVideoConfig();
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  const profile = TYPE_PROFILES["modern-swiss"];

  useEffect(() => {
    let cancelled = false;
    let createdTex: THREE.Texture | null = null;
    const handle = delayRender(`Loading MockupStage texture (${props.artSrc})`);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!cancelled) {
        const t = new THREE.Texture(img);
        t.colorSpace = THREE.SRGBColorSpace;
        t.needsUpdate = true;
        createdTex = t;
        setTex(t);
      }
      continueRender(handle);
    };
    img.onerror = (e) => {
      if (!cancelled) cancelRender(new Error(`MockupStage failed loading ${props.artSrc}: ${String(e)}`));
      continueRender(handle);
    };
    img.src =
      props.artSrc.startsWith("http") || props.artSrc.startsWith("/")
        ? props.artSrc
        : staticFile(props.artSrc);

    return () => {
      cancelled = true;
      createdTex?.dispose();
    };
  }, [props.artSrc]);

  return (
    <AbsoluteFill style={{ background: props.studioBg }}>
      {tex && (
        <ThreeCanvas width={width} height={height} camera={{ fov: 36, near: 0.1, far: 40 }}>
          <MockupCamera mockup={props.mockup} />
          <MockupScene3D
            mockup={props.mockup}
            artTex={tex}
            spineColor={props.spineColor}
            studioBg={props.studioBg}
          />
        </ThreeCanvas>
      )}

      {(props.captionKicker || props.captionTitle) && (
        <div
          data-design-role="text"
          style={{
            position: "absolute",
            left: 56,
            bottom: 44,
            pointerEvents: "none",
          }}
        >
          {props.captionKicker && (
            <div
              style={{
                font: `700 12px/1 ${profile.mono}`,
                letterSpacing: "0.22em",
                color: "#ecc978",
                textTransform: "uppercase",
                marginBottom: 8,
              }}
            >
              {props.captionKicker}
            </div>
          )}
          {props.captionTitle && (
            <div
              style={{
                font: `700 28px/1.15 ${profile.display}`,
                color: "#f5f1e8",
              }}
            >
              {props.captionTitle}
            </div>
          )}
        </div>
      )}
    </AbsoluteFill>
  );
};
