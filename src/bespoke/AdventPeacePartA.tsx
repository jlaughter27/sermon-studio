import React from "react";
import { Img, interpolate, spring, staticFile, useVideoConfig } from "remotion";
import { staticFileMayExist } from "../core/staticFiles";
import { useHoldMode } from "../core/choreography";
import { TAU, clamp01, easeOutCubic, easeOutExpo, pr, useTimeline } from "../core/constants";
import { DrawPath } from "../core/Materials";
import { useMotion } from "../core/motion";
import { MotionBlur } from "../core/MotionBlur";
import { SafeBox, useSafeBox } from "../core/SafeBox";
import {
  ADVENT_HOPE,
  AdventHopeBG,
  buildLivingTornEdge,
  HopeBurst,
  HopeScript,
  HopeSparkle,
  TornRagSheet,
} from "../library/stages/AdventHopeTheme";

const { DISPLAY, BODY } = ADVENT_HOPE.FONTS;

// ═════════════════════════════════════════════════════════════════════════════
// PEACE-01: SERIES WEEK 2 TITLE PACK GRAPHIC ("PEACE on earth")
// Matches Week 1 `HOPE-01-Series-Hope` (`PackTitle` feathered onto living paper)
// ═════════════════════════════════════════════════════════════════════════════

export const PEACE01_SeriesPeace: React.FC<{ showGuides?: boolean }> = ({ showGuides = false }) => {
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();
  const enter = holdOnly ? 1 : easeOutCubic(clamp01(frame / 24));
  const zoom = 1 + 0.028 * (0.5 - 0.5 * Math.cos(TAU * t));
  const h = 1080 * 0.86 * 0.92;

  return (
    <AdventHopeBG tone="orange" lyrics={false} sparkles={16} seed={401}>
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: h * (1440 / 1080),
          height: h,
          transform: `translate(-50%, -50%) scale(${zoom.toFixed(4)})`,
          opacity: enter,
          WebkitMaskImage: "radial-gradient(ellipse 50% 50% at 50% 50%, #000 78%, transparent 100%)",
          maskImage: "radial-gradient(ellipse 50% 50% at 50% 50%, #000 78%, transparent 100%)",
        }}
      >
        {staticFileMayExist("local/advent-hope/peace-title-1.jpg") ? (
          <Img
            src={staticFile("local/advent-hope/peace-title-1.jpg")}
            style={{ width: "100%", height: "100%" }}
          />
        ) : (
          // A shared copy has no series key art: set the title in the series type instead.
          <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: ADVENT_HOPE.CREAM }}>
            <div style={{ fontFamily: DISPLAY, fontSize: h * 0.3, lineHeight: 1, letterSpacing: "-0.01em" }}>PEACE</div>
            <div style={{ fontFamily: ADVENT_HOPE.FONTS.SCRIPT, fontSize: h * 0.11, color: ADVENT_HOPE.GOLD, marginTop: h * 0.01 }}>on earth</div>
          </div>
        )}
      </div>
      {showGuides && <SafeBox showGuides>{null}</SafeBox>}
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// PEACE-02: 1914 CHRISTMAS TRUCE VS. REAL PEACE (FRAYING TRUCE WIRE)
// "Christmas got them a truce. It didn't get them peace..."
// ═════════════════════════════════════════════════════════════════════════════

export const PEACE02_TruceVsPeace: React.FC<{ showGuides?: boolean }> = ({ showGuides = false }) => {
  const { width, height, fps } = useVideoConfig();
  const safe = useSafeBox();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const press = holdOnly
    ? 1
    : spring({ frame: frame - 4, fps, config: { damping: 14, stiffness: 85 } });
  const snapP = holdOnly ? 1 : easeOutExpo(clamp01((frame - 30) / 26));

  // Two opposing Burnt-Orange trench fronts pressing inward on the outer wings!
  const leftFrontX = interpolate(press, [0, 1], [80, safe.left - 58]);
  const rightFrontX = interpolate(press, [0, 1], [width - 80, safe.left + safe.width + 58]);
  const leftEdge = buildLivingTornEdge(leftFrontX, -14, leftFrontX + 16, height + 14, t, 402, 42, 15);
  const rightEdge = buildLivingTornEdge(rightFrontX, height + 14, rightFrontX - 16, -14, t, 403, 42, 15);

  const wireY = safe.top + 48;
  const cx = width * 0.5;
  const gapHalf = snapP * 76;
  const jitter = (1 - snapP) * Math.sin(frame * 1.4) * 4;

  const p1 = holdOnly ? 1 : easeOutCubic(clamp01((frame - 8) / 22));
  const p2 = holdOnly ? 1 : easeOutCubic(clamp01((frame - 26) / 26));

  return (
    <AdventHopeBG tone="cream" lyrics={false} sparkles={10} seed={402}>
      {/* Opposing Left & Right Burnt-Orange Fronts Framing No-Man's-Land */}
      <TornRagSheet
        tone="orange"
        poly={[[-20, -20], ...leftEdge, [-20, height + 20]]}
        tornEdges={[leftEdge]}
      />
      <TornRagSheet
        tone="orange"
        poly={[...rightEdge, [width + 20, -20], [width + 20, height + 20]]}
        tornEdges={[rightEdge]}
      />

      {/* Thin Trembling Gold "TRUCE" Wire that Snaps Apart at Center */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <line
          x1={leftFrontX}
          y1={wireY + jitter}
          x2={cx - gapHalf}
          y2={wireY - snapP * 10 + jitter}
          stroke={ADVENT_HOPE.ORANGE}
          strokeWidth={2.2}
          strokeDasharray="6 5"
          opacity={0.7}
        />
        <line
          x1={cx + gapHalf}
          y1={wireY + snapP * 10 - jitter}
          x2={rightFrontX}
          y2={wireY - jitter}
          stroke={ADVENT_HOPE.ORANGE}
          strokeWidth={2.2}
          strokeDasharray="6 5"
          opacity={0.7}
        />
        <HopeBurst x={cx} y={wireY} at={30} n={12} spread={150} color={ADVENT_HOPE.ORANGE} />
      </svg>

      <SafeBox showGuides={showGuides} style={{ justifyContent: "center", gap: 18, paddingTop: 28 }}>
        <HopeScript size={64} onCream delay={4}>
          {"A truce isn't peace"}
        </HopeScript>

        <div
          style={{
            font: `400 50px/1.18 ${DISPLAY}`,
            color: ADVENT_HOPE.ORANGE,
            opacity: p1,
            transform: `translateY(${((1 - p1) * 16).toFixed(1)}px)`,
          }}
        >
          Christmas got them a truce. It didn’t get them peace.
        </div>

        <div
          style={{
            font: `400 41px/1.24 ${DISPLAY}`,
            color: ADVENT_HOPE.TERRACOTTA,
            maxWidth: 970,
            opacity: p2,
            transform: `translateY(${((1 - p2) * 18).toFixed(1)}px)`,
          }}
        >
          Some of us get a truce at Christmas dinner — everybody on their best behavior for three hours, and January the drama starts again.
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// PEACE-03: EPHESIANS 2:12 — TORN EXILE FAULT-LINE (SEPARATED & ALIENATED)
// ═════════════════════════════════════════════════════════════════════════════

export const PEACE03_Eph212Separated: React.FC<{ showGuides?: boolean }> = ({ showGuides = false }) => {
  const { width, height } = useVideoConfig();
  const safe = useSafeBox();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const words =
    "“Remember that you were at that time separated from Christ, alienated from the commonwealth of Israel and strangers to the covenants of promise, having no hope and without God in the world.”".split(
      " "
    );
  const per = Math.min(3.2, 180 / words.length);

  // Diagonal torn Burnt-Orange exile chasm isolating a single distant star in the far left wing
  const riftEdge = buildLivingTornEdge(safe.left - 62, -14, safe.left - 135, height + 14, t, 404, 46, 18);
  const lonePulse = 0.4 + 0.45 * Math.sin(TAU * t * 2);

  return (
    <AdventHopeBG tone="cream" lyrics={false} sparkles={8} seed={403}>
      <TornRagSheet
        tone="orange"
        poly={[[-20, -20], ...riftEdge, [-20, height + 20]]}
        tornEdges={[riftEdge]}
      />
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <HopeSparkle x={175} y={height * 0.5} r={26} o={lonePulse} color={ADVENT_HOPE.GOLD_BRIGHT} />
        <circle cx={175} cy={height * 0.5} r={54} fill="none" stroke={ADVENT_HOPE.GOLD} strokeWidth={1.3} strokeDasharray="3 6" opacity={0.45} />
      </svg>

      <SafeBox showGuides={showGuides} style={{ alignItems: "flex-start", textAlign: "left" }}>
        <div style={{ font: `500 47px/1.32 ${BODY}`, color: ADVENT_HOPE.TERRACOTTA, maxWidth: 980 }}>
          {words.map((w, i) => {
            const op = holdOnly ? 1 : clamp01((frame - 6 - i * per) / 14);
            const isKey = /^(separated|alienated|strangers|without)$/.test(w.replace(/[^a-zA-Z]/g, ""));
            return (
              <span
                key={i}
                style={{
                  opacity: op,
                  color: isKey ? ADVENT_HOPE.ORANGE : ADVENT_HOPE.TERRACOTTA,
                  fontWeight: isKey ? 600 : 500,
                }}
              >
                {w}{" "}
              </span>
            );
          })}
        </div>

        <div
          style={{
            marginTop: 26,
            font: `600 26px/1 ${BODY}`,
            letterSpacing: 8,
            color: ADVENT_HOPE.ORANGE,
            opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 48) / 22)),
          }}
        >
          EPHESIANS 2:12
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// PEACE-04: JERUSALEM TEMPLE STONE BARRIER — "What walls are still blocking your peace?"
// ═════════════════════════════════════════════════════════════════════════════

export const PEACE04_WhatWallsBlocking: React.FC<{ showGuides?: boolean }> = ({ showGuides = false }) => {
  const { width, height } = useVideoConfig();
  const { frame } = useTimeline();
  const holdOnly = useHoldMode();

  const stoneDraw = holdOnly ? 1 : easeOutCubic(clamp01((frame - 4) / 38));
  const textP = holdOnly ? 1 : easeOutCubic(clamp01((frame - 14) / 26));

  // Coursed 5-foot Jerusalem Temple stone barrier (`Soreg`) engraved across the lower band & outer wings
  const courses = [
    { y: height - 126, joints: [190, 460, 760, 1080, 1390, 1690] },
    { y: height - 74, joints: [95, 340, 620, 930, 1240, 1540, 1810] },
  ];

  return (
    <AdventHopeBG tone="orange" lyrics={false} sparkles={12} seed={404}>
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {/* Top Stone Coping Lip */}
        <DrawPath
          d={`M 0 ${height - 130} H ${width}`}
          progress={stoneDraw}
          stroke={ADVENT_HOPE.GOLD_BRIGHT}
          strokeWidth={3}
          opacity={0.75}
        />
        <DrawPath
          d={`M 0 ${height - 126} H ${width}`}
          progress={stoneDraw}
          stroke="rgba(90, 20, 0, 0.45)"
          strokeWidth={2}
        />
        {courses.map((c, ci) => (
          <g key={ci} opacity={stoneDraw * 0.62}>
            <line x1={0} y1={c.y + 52} x2={width} y2={c.y + 52} stroke={ADVENT_HOPE.GOLD} strokeWidth={1.8} />
            {c.joints.map((jx, ji) => (
              <line key={ji} x1={jx} y1={c.y} x2={jx} y2={c.y + 52} stroke={ADVENT_HOPE.GOLD} strokeWidth={1.6} />
            ))}
          </g>
        ))}
      </svg>

      <SafeBox showGuides={showGuides} style={{ paddingBottom: 78 }}>
        <HopeScript size={74} delay={4} style={{ marginBottom: 8 }}>
          The dividing wall
        </HopeScript>
        <div
          style={{
            font: `400 68px/1.15 ${DISPLAY}`,
            color: ADVENT_HOPE.CREAM,
            maxWidth: 960,
            opacity: textP,
            transform: `translateY(${((1 - textP) * 20).toFixed(1)}px)`,
          }}
        >
          What walls are still blocking your peace?
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// SHARED PROGRESSIVE 4-WALL MASONRY STACK ENGINE (PEACE-05 -> PEACE-08)
// Stacks 1 -> 2 -> 3 -> 4 heavy Burnt-Orange torn-stone courses across the wall!
// ═════════════════════════════════════════════════════════════════════════════

const FOUR_WALL_LABELS = [
  "The wall of sin that blocks you and God.",
  "The past hurt that blocks you and family.",
  "The resentment that blocks you and a spouse.",
  "The shame that blocks you from growth.",
];

const ProgressiveWallBuild: React.FC<{
  activeCount: 1 | 2 | 3 | 4;
  showGuides?: boolean;
}> = ({ activeCount, showGuides = false }) => {
  const { width, fps } = useVideoConfig();
  const safe = useSafeBox();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  // Course 0 sits at bottom, Course 3 seals the top!
  const courseH = 114;
  const gap = 12;
  const baseBottomY = safe.top + safe.height - 14;

  return (
    <AdventHopeBG tone="cream" lyrics={false} sparkles={10} seed={404 + activeCount}>
      {/* Full-Width Stacked Torn Burnt-Orange Stone Courses (extending into wings like an actual barrier!) */}
      {FOUR_WALL_LABELS.map((_, idx) => {
        if (idx >= activeCount) {
          // Subtle architectural ghost outline for unbuilt upper courses
          const topY = baseBottomY - (idx + 1) * courseH - idx * gap;
          return (
            <div
              key={`ghost-${idx}`}
              style={{
                position: "absolute",
                left: safe.left,
                width: safe.width,
                top: topY,
                height: courseH,
                border: "1.5px dashed rgba(217, 70, 26, 0.20)",
                borderRadius: 4,
                pointerEvents: "none",
              }}
            />
          );
        }

        const isNewest = idx === activeCount - 1;
        const slam =
          holdOnly || !isNewest
            ? 1
            : spring({ frame: frame - 4, fps, config: { damping: 13, stiffness: 120, mass: 0.9 } });

        const topY = baseBottomY - (idx + 1) * courseH - idx * gap;
        const botY = topY + courseH;
        const slideX = isNewest ? (1 - slam) * (idx % 2 === 0 ? -1200 : 1200) : 0;

        // Staggered stone-course horizontal span so mortar joints look architectural
        const insetL = (idx % 2) * 38;
        const insetR = ((idx + 1) % 2) * 38;
        const x0 = 56 + insetL + slideX;
        const x1 = width - 56 - insetR + slideX;

        const topEdge = buildLivingTornEdge(x0, topY, x1, topY, t, 410 + idx * 7, 52, 7);
        const botEdge = buildLivingTornEdge(x1, botY, x0, botY, t, 413 + idx * 7, 52, 7);

        return (
          <React.Fragment key={`course-${idx}`}>
            <TornRagSheet
              tone="orange"
              poly={[...topEdge, ...botEdge]}
              tornEdges={[topEdge]}
              shadowOpacity={isNewest ? 0.42 : 0.24}
            />
            {/* Engraved Gold Mortar Joint Ticks in the Outer Wings */}
            <svg width={width} height={700} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
              <line
                x1={safe.left - 44 + slideX}
                y1={topY + 14}
                x2={safe.left - 44 + slideX}
                y2={botY - 14}
                stroke={ADVENT_HOPE.GOLD}
                strokeWidth={2}
                opacity={isNewest ? 0.75 : 0.35}
              />
              <line
                x1={safe.left + safe.width + 44 + slideX}
                y1={topY + 14}
                x2={safe.left + safe.width + 44 + slideX}
                y2={botY - 14}
                stroke={ADVENT_HOPE.GOLD}
                strokeWidth={2}
                opacity={isNewest ? 0.75 : 0.35}
              />
              {isNewest && (
                <HopeBurst
                  x={idx % 2 === 0 ? safe.left + 40 : safe.left + safe.width - 40}
                  y={(topY + botY) * 0.5}
                  at={14}
                  n={10}
                  spread={150}
                />
              )}
            </svg>
          </React.Fragment>
        );
      })}

      {/* SafeBox Course Typography */}
      <SafeBox showGuides={showGuides} style={{ position: "relative" }}>
        {FOUR_WALL_LABELS.slice(0, activeCount).map((line, idx) => {
          const isNewest = idx === activeCount - 1;
          const p = holdOnly || !isNewest ? 1 : easeOutCubic(clamp01((frame - 10) / 20));
          const topInSafe = safe.height - 14 - (idx + 1) * courseH - idx * gap;

          return (
            <div
              key={idx}
              style={{
                position: "absolute",
                left: 24,
                right: 24,
                top: topInSafe,
                height: courseH,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                opacity: p * (isNewest ? 1 : 0.62),
                transform: `translateY(${((1 - p) * 12).toFixed(1)}px)`,
              }}
            >
              <span
                style={{
                  font: `600 22px/1 ${BODY}`,
                  letterSpacing: 4,
                  color: ADVENT_HOPE.GOLD_BRIGHT,
                  marginRight: 20,
                  flexShrink: 0,
                }}
              >
                0{idx + 1}
              </span>
              <div
                style={{
                  flex: 1,
                  textAlign: "left",
                  font: `400 ${isNewest ? 44 : 38}px/1.15 ${DISPLAY}`,
                  color: ADVENT_HOPE.CREAM,
                }}
              >
                {line}
              </div>
            </div>
          );
        })}
      </SafeBox>
    </AdventHopeBG>
  );
};

export const PEACE05_Wall1Sin: React.FC<{ showGuides?: boolean }> = (p) => (
  <ProgressiveWallBuild activeCount={1} {...p} />
);
export const PEACE06_Wall2PastHurt: React.FC<{ showGuides?: boolean }> = (p) => (
  <ProgressiveWallBuild activeCount={2} {...p} />
);
export const PEACE07_Wall3Resentment: React.FC<{ showGuides?: boolean }> = (p) => (
  <ProgressiveWallBuild activeCount={3} {...p} />
);
export const PEACE08_Wall4Shame: React.FC<{ showGuides?: boolean }> = (p) => (
  <ProgressiveWallBuild activeCount={4} {...p} />
);

// ═════════════════════════════════════════════════════════════════════════════
// PEACE-09: EPHESIANS 2:13–14 (NIV) — THE BREACHED BARRIER ("But now in Christ Jesus...")
// Rips a wide sunlit Warm-Cream breach straight down the Burnt-Orange wall!
// ═════════════════════════════════════════════════════════════════════════════

/**
 * PEACE-09 breach: the wall rips open from the centre. Each half is a whole-frame "wall" in
 * the motion library (`src/core/motion.ts`): heavy, no overshoot, and speed-limited for the
 * distance it travels, so it no longer jumps across the screen in a few frames.
 */
const usePeace09Breach = () => {
  const safe = useSafeBox();
  const travel = safe.width * 0.54 + 44;
  const move = useMotion().move("wall", { delay: 6, travelPx: travel });
  return { halfOpen: move.p * travel, speedPx: move.speedPx };
};

/** The two wall remnants. They read the frame themselves so `<MotionBlur>` can sample them while they move. */
const Peace09Walls: React.FC = () => {
  const { width, height } = useVideoConfig();
  const { t } = useTimeline();
  const { halfOpen } = usePeace09Breach();
  const leftWallX = width * 0.5 - halfOpen;
  const rightWallX = width * 0.5 + halfOpen;
  const leftTear = buildLivingTornEdge(leftWallX, -14, leftWallX - 18, height + 14, t, 451, 48, 18);
  const rightTear = buildLivingTornEdge(rightWallX, height + 14, rightWallX + 18, -14, t, 452, 48, 18);
  return (
    <>
      <TornRagSheet tone="orange" poly={[[-20, -20], ...leftTear, [-20, height + 20]]} tornEdges={[leftTear]} />
      <TornRagSheet tone="orange" poly={[...rightTear, [width + 20, -20], [width + 20, height + 20]]} tornEdges={[rightTear]} />
    </>
  );
};

export const PEACE09_Eph21314Breach: React.FC<{ showGuides?: boolean }> = ({ showGuides = false }) => {
  const { width, height } = useVideoConfig();
  const { frame } = useTimeline();
  const holdOnly = useHoldMode();

  // Starts walled in Burnt-Orange; rips wide open from center outward to frame SafeBox in sunlit Warm Cream!
  const { speedPx } = usePeace09Breach();
  const cx = width * 0.5;

  const textP = holdOnly ? 1 : easeOutCubic(clamp01((frame - 18) / 26));

  return (
    <AdventHopeBG tone="cream" lyrics={false} sparkles={14} seed={409}>
      {/* Left & Right Breached Burnt-Orange Wall Remnants Pushed Out into the Wings! */}
      <MotionBlur speedPx={speedPx}>
        <Peace09Walls />
      </MotionBlur>

      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <HopeBurst x={cx - 320} y={height * 0.5} at={14} n={16} spread={240} color={ADVENT_HOPE.ORANGE} />
        <HopeBurst x={cx + 320} y={height * 0.5} at={16} n={16} spread={240} color={ADVENT_HOPE.ORANGE} />
      </svg>

      <SafeBox showGuides={showGuides}>
        <HopeScript size={64} onCream delay={12} style={{ marginBottom: 8 }}>
          But now in Christ Jesus
        </HopeScript>

        <div
          style={{
            font: `500 44px/1.3 ${BODY}`,
            color: ADVENT_HOPE.TERRACOTTA,
            maxWidth: 960,
            opacity: textP,
            transform: `translateY(${((1 - textP) * 18).toFixed(1)}px)`,
          }}
        >
          “But now in Christ Jesus you who once were far away have been brought near by the blood of Christ. For he himself is our peace, who has made the two groups one and has{" "}
          <span style={{ color: ADVENT_HOPE.ORANGE, fontWeight: 600 }}>
            destroyed the barrier, the dividing wall of hostility,
          </span>
          ”
        </div>

        <div
          style={{
            marginTop: 22,
            font: `600 25px/1 ${BODY}`,
            letterSpacing: 8,
            color: ADVENT_HOPE.ORANGE,
            opacity: textP,
          }}
        >
          EPHESIANS 2:13–14 · NIV
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// PEACE-10: EPHESIANS 2:15 (NIV) — TWO HALVES STITCHED WITH GOLD INTO ONE NEW HUMANITY
// ═════════════════════════════════════════════════════════════════════════════

export const PEACE10_Eph215OneNewHumanity: React.FC<{ showGuides?: boolean }> = ({ showGuides = false }) => {
  const { width, height, fps } = useVideoConfig();
  const { frame, t } = useTimeline();
  const holdOnly = useHoldMode();

  const join = holdOnly
    ? 1
    : spring({ frame: frame - 4, fps, config: { damping: 14, stiffness: 90 } });
  const stitchP = holdOnly ? 1 : easeOutCubic(clamp01((frame - 22) / 34));

  const cx = width * 0.5;
  const seamX = interpolate(join, [0, 1], [cx + 220, cx]);
  const centerSeam = buildLivingTornEdge(seamX, -14, seamX, height + 14, t, 460, 48, 12);

  return (
    <AdventHopeBG tone="orange" lyrics={false} sparkles={14} seed={410}>
      {/* Right Half Warm-Cream Sheet Meeting Left Burnt-Orange Sheet at Center */}
      <TornRagSheet
        tone="cream"
        poly={[...centerSeam, [width + 20, height + 20], [width + 20, -20]]}
        tornEdges={[centerSeam]}
      />

      {/* Golden Suture Threads Sewing the Two Halves Together Down the Seam! */}
      <svg width={width} height={height} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {Array.from({ length: 8 }, (_, i) => {
          const sy = 64 + i * 82;
          return (
            <g key={i} opacity={stitchP}>
              <DrawPath
                d={`M ${cx - 44} ${sy - 10} Q ${cx} ${sy + 8} ${cx + 44} ${sy - 10}`}
                progress={stitchP}
                stroke={ADVENT_HOPE.GOLD}
                strokeWidth={3}
              />
              <circle cx={cx - 44} cy={sy - 10} r={3.5} fill={ADVENT_HOPE.GOLD_BRIGHT} />
              <circle cx={cx + 44} cy={sy - 10} r={3.5} fill={ADVENT_HOPE.ORANGE} />
            </g>
          );
        })}
      </svg>

      {/* Unified Warm-Cream Rag Card Spanning Across the Stitched Seam ("one new humanity out of the two") */}
      <SafeBox showGuides={showGuides}>
        <div
          style={{
            background: "rgba(251, 247, 226, 0.96)",
            border: `2px solid ${ADVENT_HOPE.GOLD}`,
            boxShadow: "0 18px 42px rgba(90, 20, 0, 0.28)",
            padding: "42px 54px",
            maxWidth: 940,
            opacity: holdOnly ? 1 : easeOutCubic(clamp01((frame - 14) / 24)),
          }}
        >
          <div style={{ font: `500 45px/1.3 ${BODY}`, color: ADVENT_HOPE.TERRACOTTA }}>
            “by setting aside in his flesh the law with its commands and regulations. His purpose was to create in himself{" "}
            <span style={{ color: ADVENT_HOPE.ORANGE, fontWeight: 600 }}>
              one new humanity out of the two,
            </span>{" "}
            thus making peace,”
          </div>
          <div
            style={{
              marginTop: 22,
              font: `600 24px/1 ${BODY}`,
              letterSpacing: 8,
              color: ADVENT_HOPE.ORANGE,
            }}
          >
            EPHESIANS 2:15 · NIV
          </div>
        </div>
      </SafeBox>
    </AdventHopeBG>
  );
};
