import React from "react";
import { AbsoluteFill } from "remotion";
import { z } from "zod";
import { FitBlock } from "../../core/FitText";
import { FONTS } from "../../core/fonts";
import { useMotion } from "../../core/motion";
import { useSafeBox } from "../../core/SafeBox";
import { useTypeMins } from "../slides/shared";
import { FilmPlate, Scrim, SOFT_SHADOW, WARM_WHITE } from "./FilmPlate";

/**
 * B1 · The Light Shines — light rises behind a cross-shaped window in a dark stone chapel and
 * falls through haze as rays. The words sit in the dark half and warm up as the light reaches them.
 */
export const B1Schema = z.object({
  reference: z.string().default("John 1:5 · ESV"),
  title: z.string().default("The Light Shines"),
  verse: z.string().default("The light shines in the darkness, and the darkness has not overcome it."),
});
type Props = z.infer<typeof B1Schema>;

const GOLD = "#d8b679";
const DIM = [92, 86, 78];
const LIT = [248, 243, 232];

export const B1_LightShines: React.FC<Props> = ({ reference, title, verse }) => {
  const box = useSafeBox();
  const mins = useTypeMins();
  const m = useMotion();
  const ref = m.move("text", { delay: 92 }); // after the light has risen and the beam has landed
  const verseIn = m.move("text", { delay: 132 });
  const width = box.width * 0.44;
  const words = title.split(/\s+/);
  return (
    <AbsoluteFill>
      <FilmPlate film="b1_light" />
      <Scrim side="left" strength={0.38} opacity={ref.clamped} />
      <div style={{ position: "absolute", left: box.left + 40, top: box.top, width, height: box.height, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <div style={{ opacity: ref.clamped, transform: `translateY(${(1 - ref.p) * 10}px)` }}>
          <FitBlock text={reference} label="B1 reference" font={{ fontFamily: FONTS.CINEMA, fontWeight: 600, letterSpacing: "0.22em", textTransform: "uppercase" }} maxWidth={width} maxHeight={44} minSize={mins.reference} maxSize={30} maxLines={1} align="left" color={GOLD} style={{ textShadow: SOFT_SHADOW }} />
        </div>
        <FitBlock
          text={title}
          label="B1 title"
          font={{ fontFamily: FONTS.DISPLAY, fontWeight: 400, letterSpacing: "-0.01em" }}
          maxWidth={width}
          maxHeight={box.height * 0.5}
          minSize={mins.title}
          maxSize={118}
          maxLines={2}
          lineHeight={1.0}
          align="left"
          renderLine={(line, li) => {
            // Each word warms from dim stone-grey to lit white as the light arrives, one after another.
            const lineWords = line.split(" ");
            const before = words.slice(0, words.indexOf(lineWords[0]) >= 0 ? words.indexOf(lineWords[0]) : li).length;
            return lineWords.map((word, wi) => {
              const w = m.move("text", { delay: 100 + (before + wi) * 9 });
              const mix = (i: number) => Math.round(DIM[i] + (LIT[i] - DIM[i]) * w.clamped);
              return (
                <span key={wi} style={{ display: "inline-block", marginRight: wi < lineWords.length - 1 ? "0.24em" : 0, opacity: Math.min(1, w.clamped * 1.6), color: `rgb(${mix(0)},${mix(1)},${mix(2)})`, transform: `translateY(${(1 - w.p) * 14}px)`, textShadow: SOFT_SHADOW }}>
                  {word}
                </span>
              );
            });
          }}
        />
        <div style={{ opacity: verseIn.clamped, transform: `translateY(${(1 - verseIn.p) * 10}px)` }}>
          <FitBlock text={verse} label="B1 verse" font={{ fontFamily: FONTS.EDITORIAL_ITALIC, fontWeight: 500, fontStyle: "italic" }} maxWidth={width} maxHeight={box.height * 0.36} minSize={mins.scripture} maxSize={48} maxLines={4} lineHeight={1.22} align="left" color={WARM_WHITE} style={{ textShadow: SOFT_SHADOW }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
