import React from "react";
import { AbsoluteFill } from "remotion";
import { z } from "zod";
import { FitBlock } from "../../core/FitText";
import { FONTS } from "../../core/fonts";
import { useMotion } from "../../core/motion";
import { useSafeBox } from "../../core/SafeBox";
import { useTypeMins } from "../slides/shared";
import { FilmPlate, filmFrames, Scrim, SOFT_SHADOW, WARM_WHITE } from "./FilmPlate";

/**
 * B6 · Creation (30 s) — one unbroken camera move through the days of creation: darkness over the deep,
 * the first light breaking on the horizon, the mist lifting into sky, land rising from the sea, grass and
 * trees and flowers spreading, moon and stars and then the sunrise, birds crossing it, and rest.
 * The verse is set word by word in the last few seconds, over the finished world, and holds.
 */
export const B6Schema = z.object({
  /** Shown in full, word for word. */
  verse: z.string().default("In the beginning, God created the heavens and the earth."),
  reference: z.string().default("Genesis 1:1 ESV"),
});
type Props = z.infer<typeof B6Schema>;

/** Frames before the film's end at which the verse begins (the world is finished and settling). */
const VERSE_LEAD = 122;
const GOLD = "#e7c48a";

export const B6_Creation: React.FC<Props> = ({ verse, reference }) => {
  const box = useSafeBox();
  const mins = useTypeMins();
  const m = useMotion();
  const start = filmFrames("b6_creation") - VERSE_LEAD;
  const words = verse.trim().split(/\s+/).length;
  const refMove = m.move("text", { delay: start + words * 4 + 10 });
  const bandTop = box.top + box.height * 0.6;
  const seen: string[] = [];
  return (
    <AbsoluteFill>
      <FilmPlate film="b6_creation" />
      <Scrim side="bottom" strength={0.55} opacity={m.move("text", { delay: start - 12 }).clamped} />
      <div style={{ position: "absolute", left: box.left, top: bandTop, width: box.width, height: box.top + box.height - bandTop, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", gap: 10 }}>
        <FitBlock
          text={verse}
          label="B6 verse"
          font={{ fontFamily: FONTS.EDITORIAL, fontWeight: 500 }}
          maxWidth={box.width * 0.92}
          maxHeight={box.height * 0.3}
          minSize={mins.scripture}
          maxSize={66}
          maxLines={2}
          lineHeight={1.12}
          renderLine={(line, index) => {
            seen[index] = line;
            const base = seen.slice(0, index).reduce((n, l) => n + l.trim().split(/\s+/).length, 0);
            return line.trim().split(/\s+/).map((word, i) => {
              // Each word arrives softly, like light coming up: a fade and a small rise, never an overshoot.
              const w = m.move("text", { delay: start + (base + i) * 4 });
              return (
                <span key={i} style={{ display: "inline-block", whiteSpace: "pre", color: WARM_WHITE, opacity: w.clamped, transform: `translateY(${(1 - w.p) * 10}px)`, textShadow: SOFT_SHADOW }}>
                  {word}
                  {i < line.trim().split(/\s+/).length - 1 ? " " : ""}
                </span>
              );
            });
          }}
        />
        <div style={{ opacity: refMove.clamped, transform: `translateY(${(1 - refMove.p) * 6}px)` }}>
          <FitBlock text={reference} label="B6 reference" font={{ fontFamily: FONTS.CINEMA, fontWeight: 600, letterSpacing: "0.16em" }} maxWidth={box.width * 0.6} maxHeight={40} minSize={mins.reference} maxSize={28} maxLines={1} lineHeight={1.2} color={GOLD} style={{ textShadow: SOFT_SHADOW, fontVariantNumeric: "lining-nums" }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
