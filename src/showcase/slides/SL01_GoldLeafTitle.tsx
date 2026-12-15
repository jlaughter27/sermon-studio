import React from "react";
import { AbsoluteFill, staticFile, useVideoConfig } from "remotion";
import { z } from "zod";
import { MeshGradient } from "@paper-design/shaders-react";
import { pr, TAU } from "../../core/constants";
import { FitBlock, type FitFont } from "../../core/FitText";
import { FONTS } from "../../core/fonts";
import { useMotion } from "../../core/motion";
import { PaperStage, usePaperTime } from "../../core/PaperShader";
import { SafeBox, useSafeBox } from "../../core/SafeBox";
import { useTypeMins, window01, WARM_WHITE_DIM } from "./shared";

/**
 * SL-01 · Sermon title — "Gold leaf & raking light".
 * The title is pressed into the wall as a faint impression, gold leaf is laid into it from the
 * bottom up, then one raking light sweeps across the letterforms. A warm shader drifts and rests.
 */
export const SL01Schema = z.object({
  kicker: z.string().default("A SERMON SERIES"),
  title: z.string().default("New Every Morning"),
  subtitle: z.string().default("Week One · Mercy That Does Not Run Out"),
});
type Props = z.infer<typeof SL01Schema>;

const BG_COLORS = ["#130904", "#3b1b0b", "#5c3013", "#22100a"];
const GOLD = "#d9ad55";
const TITLE_FONT: FitFont = { fontFamily: FONTS.DISPLAY, fontWeight: 400, letterSpacing: "-0.005em" };
const TEXTURE = staticFile("textures/cc0/marble-grey.jpg");

/** Gold leaf: a burnished gradient broken up by a stone texture, like real leaf over gesso. */
const LEAF_FILL: React.CSSProperties = {
  // A metal reads as metal when it reflects a horizon: bright sky above, a dark band, bright ground.
  backgroundImage: `url(${TEXTURE}), linear-gradient(180deg, #fff3c2 0%, #f3d27a 16%, #c99a45 33%, #6e4512 47%, #8a5a1c 52%, #f2d07c 60%, #fff0bd 66%, #d2a24b 80%, #8c5e1f 100%)`,
  backgroundSize: "560px auto, 100% 100%",
  backgroundBlendMode: "overlay, normal",
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
  // Grow the painted box past the tight line height so ascenders and descenders get leaf too.
  paddingBottom: "0.3em",
  marginBottom: "-0.3em",
};

/** The raking highlight: a bright narrow band and a broad soft one, centred at `c` (% of width). */
const sweepFill = (c: number): React.CSSProperties => ({
  backgroundImage: [
    `linear-gradient(102deg, rgba(255,250,230,0) ${c - 9}%, rgba(255,250,232,0.95) ${c}%, rgba(255,250,230,0) ${c + 9}%)`,
    `linear-gradient(102deg, rgba(255,236,190,0) ${c - 30}%, rgba(255,236,190,0.30) ${c}%, rgba(255,236,190,0) ${c + 30}%)`,
  ].join(", "),
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
  mixBlendMode: "screen",
});

const Background: React.FC<{ sweep: number }> = ({ sweep }) => {
  const time = usePaperTime(0.55, 3);
  const { width } = useVideoConfig();
  // The light comes from the upper left and brightens while it rakes across the title.
  const lamp = 0.5 + 0.35 * Math.sin(Math.PI * Math.min(1, Math.max(0, sweep)));
  return (
    <>
      <PaperStage>
        <MeshGradient {...time} colors={BG_COLORS} distortion={0.55} swirl={0.22} grainOverlay={0.06} style={{ width: "100%", height: "100%" }} />
      </PaperStage>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 60% 120% at 8% -20%, rgba(255,200,120,${0.32 * lamp}) 0%, rgba(255,170,90,0) 70%)` }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 70% 95% at 50% 50%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.6) 100%)" }} />
      {/* A faint stripe of the same light on the wall, travelling with the sweep. */}
      <AbsoluteFill
        style={{
          opacity: Math.sin(Math.PI * Math.min(1, Math.max(0, sweep))) * 0.55,
          background: `linear-gradient(102deg, rgba(255,214,150,0) ${(sweep * 140 - 40) - 18}%, rgba(255,214,150,0.07) ${sweep * 140 - 40}%, rgba(255,214,150,0) ${(sweep * 140 - 40) + 18}%)`,
          width,
        }}
      />
    </>
  );
};

/** Loose flakes of leaf drifting in the wings; each one glints as the raking light passes it. */
const Flakes: React.FC<{ sweepX: number }> = ({ sweepX }) => {
  const m = useMotion();
  const { width, height } = useVideoConfig();
  const box = useSafeBox();
  const t = m.frame / m.fps;
  const flakes = React.useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const left = pr(i * 7.13) < 0.5;
        const wing = left ? box.left : width - box.rightX;
        const x = left ? pr(i * 3.71) * (wing - 40) + 14 : box.rightX + 26 + pr(i * 3.71) * (wing - 40);
        return { x, y: 30 + pr(i * 5.37) * (height - 60), s: 4 + pr(i * 9.1) * 7, rot: pr(i * 2.3) * 360, spin: (pr(i * 4.4) - 0.5) * 50, drift: 6 + pr(i * 6.6) * 14, phase: pr(i * 8.8) * TAU };
      }),
    [box.left, box.rightX, width, height]
  );
  return (
    <AbsoluteFill>
      {flakes.map((f, i) => {
        // Drift slows to a stop with m.rest, so the held frame is still.
        const dy = Math.sin(t * 0.7 + f.phase) * f.drift * m.rest;
        const dx = Math.cos(t * 0.5 + f.phase) * f.drift * 0.5 * m.rest;
        const glint = Math.exp(-(((f.x / width) * 100 - sweepX) ** 2) / 60);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: f.x + dx,
              top: f.y + dy,
              width: f.s,
              height: f.s * 0.8,
              background: `linear-gradient(135deg, #fff1c0, ${GOLD} 55%, #7a5018)`,
              opacity: 0.35 + 0.6 * glint,
              transform: `rotate(${f.rot + f.spin * t * m.rest}deg)`,
              boxShadow: glint > 0.2 ? `0 0 ${10 * glint}px rgba(255,230,170,${0.7 * glint})` : undefined,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const Rule: React.FC<{ p: number; side: "left" | "right" }> = ({ p, side }) => (
  <div
    style={{
      width: 120,
      height: 2,
      background: `linear-gradient(${side === "left" ? "90deg" : "270deg"}, rgba(217,173,85,0), ${GOLD})`,
      transform: `scaleX(${p})`,
      transformOrigin: side === "left" ? "right center" : "left center",
    }}
  />
);

export const SL01_GoldLeafTitle: React.FC<Props> = (props) => {
  const { kicker, title, subtitle } = SL01Schema.parse(props);
  const m = useMotion();
  const box = useSafeBox();
  const mins = useTypeMins();
  const sec = m.frame / m.fps;

  // Beats: faint warm emboss (0.1–0.6 s) → leaf laid bottom-up, steadily (0.5–1.45 s) → raking light (1.45–3.05 s).
  const impression = m.hold ? 1 : window01(sec, 0.1, 0.6);
  const leafT = Math.min(1, Math.max(0, (sec - 0.5) / 0.95));
  const leaf = m.hold ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * leafT);
  const sweep = m.hold ? 2 : (sec - 1.45) / 1.6;
  const sweepC = -28 + 156 * (0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, sweep))));
  const rise = m.move("text", { delay: 3 });
  const kick = m.move("label", { delay: 30 });
  const sub = m.move("text", { delay: 40 });

  const titleBox = { maxWidth: box.width, maxHeight: box.height * 0.66, minSize: mins.title, maxSize: 210, maxLines: 2, lineHeight: 0.98 };
  const DESCENT = 90; // px below the block's box that descenders can reach
  const leafEdge = leaf * 140 - 20; // % from the bottom, with a soft feathered edge
  const leafMask = `linear-gradient(to top, #000 ${leafEdge - 12}%, transparent ${leafEdge + 12}%)`;
  const layer = (style: React.CSSProperties, extra?: React.CSSProperties, lineStyle?: () => React.CSSProperties) => (
    <div style={{ position: "absolute", inset: 0, display: "flex", justifyContent: "center", ...extra }}>
      <FitBlock text={title} label="SL-01 title" font={TITLE_FONT} {...titleBox} style={style} lineStyle={lineStyle} />
    </div>
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#0d0704" }}>
      <Background sweep={m.hold ? 1 : Math.max(0, sweep)} />
      {/* Warm glow behind the title so the gold has something to sit in. */}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 34% 46% at 50% 50%, rgba(160,90,30,${0.28 * leaf}) 0%, rgba(160,90,30,0) 100%)` }} />
      <Flakes sweepX={sweep > 0 && sweep < 1.02 ? sweepC * 0.55 + 22 : -99} />
      <SafeBox>
        <div style={{ display: "flex", alignItems: "center", gap: 26, opacity: kick.clamped, transform: `translateY(${(1 - kick.p) * 10}px)` }}>
          <Rule p={kick.clamped} side="left" />
          <FitBlock text={kicker} label="SL-01 kicker" font={{ fontFamily: FONTS.CINEMA, fontWeight: 600, letterSpacing: "0.34em" }} maxWidth={box.width - 340} maxHeight={44} minSize={mins.kicker} maxSize={28} maxLines={1} lineHeight={1.2} color={GOLD} style={{ width: "auto", paddingLeft: "0.34em" }} />
          <Rule p={kick.clamped} side="right" />
        </div>
        <div style={{ position: "relative", width: box.width, marginTop: 22 }}>
          <div style={{ visibility: "hidden" }}>
            <FitBlock text={title} label="SL-01 title (space)" font={TITLE_FONT} {...titleBox} />
          </div>
          <div style={{ position: "absolute", inset: 0, transform: `translateY(${(1 - rise.p) * 16}px)` }}>
            {/* 1 · the impression pressed into the wall */}
            {layer({ color: "rgba(255,206,140,0.07)", textShadow: "0 1px 0 rgba(255,222,170,0.16), 0 -1px 0 rgba(0,0,0,0.38)" }, { opacity: impression })}
            {/* 2 · the leaf: dark lower-right rim, bright upper-left rim, then the gold itself */}
            <div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: -DESCENT, WebkitMaskImage: leafMask, maskImage: leafMask }}>
              {layer({ color: "#2b1606", textShadow: "0 10px 26px rgba(0,0,0,0.62)" }, { transform: "translate(2px, 3px)" })}
              {layer({ color: "rgba(255,240,196,0.75)" }, { transform: "translate(-1px, -1px)" })}
              {/* each line reflects its own horizon */}
              {layer({ color: "transparent" }, undefined, () => LEAF_FILL)}
              {/* 3 · the raking light */}
              {sweep > 0 && sweep < 1.02 && layer(sweepFill(sweepC))}
            </div>
          </div>
        </div>
        <div style={{ opacity: sub.clamped, transform: `translateY(${(1 - sub.p) * 12}px)`, marginTop: 26 }}>
          <FitBlock text={subtitle} label="SL-01 subtitle" font={{ fontFamily: FONTS.EDITORIAL_ITALIC, fontWeight: 500, fontStyle: "italic" }} maxWidth={box.width * 0.9} maxHeight={60} minSize={mins.reference + 10} maxSize={44} maxLines={1} lineHeight={1.2} color={WARM_WHITE_DIM} style={{ width: "auto" }} />
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};
