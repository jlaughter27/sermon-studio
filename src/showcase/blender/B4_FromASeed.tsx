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
 * B4 · From a Seed — the camera starts on a glowing seed and pulls back as a tree grows out of it,
 * leaves springing open and golden blossoms lighting at the tips. The words rise like shoots.
 */
export const B4Schema = z.object({
  kicker: z.string().default("Matthew 13:31–32"),
  title: z.string().default("From a Seed"),
  line: z.string().default("The kingdom grows quietly."),
});
type Props = z.infer<typeof B4Schema>;

export const B4_FromASeed: React.FC<Props> = ({ kicker, title, line }) => {
  const box = useSafeBox();
  const mins = useTypeMins();
  const m = useMotion();
  const kick = m.move("text", { delay: 118 }); // after the camera has pulled back and the tree sits left
  const lineIn = m.move("text", { delay: 152 });
  const left = box.left + box.width * 0.47;
  const width = box.left + box.width - left;
  return (
    <AbsoluteFill>
      <FilmPlate film="b4_seed" />
      <Scrim side="right" strength={0.3} opacity={kick.clamped} />
      <div style={{ position: "absolute", left, top: box.top, width, height: box.height, display: "flex", flexDirection: "column", justifyContent: "center", gap: 14 }}>
        <div style={{ opacity: kick.clamped, transform: `translateY(${(1 - kick.p) * 10}px)` }}>
          <FitBlock text={kicker} label="B4 kicker" font={{ fontFamily: FONTS.CINEMA, fontWeight: 600, letterSpacing: "0.22em", textTransform: "uppercase" }} maxWidth={width} maxHeight={40} minSize={mins.reference} maxSize={28} maxLines={1} align="left" color="#e8c15e" style={{ textShadow: SOFT_SHADOW }} />
        </div>
        <FitBlock
          text={title}
          label="B4 title"
          font={{ fontFamily: FONTS.DISPLAY, fontWeight: 400 }}
          maxWidth={width}
          maxHeight={box.height * 0.46}
          minSize={mins.title}
          maxSize={120}
          maxLines={2}
          lineHeight={1.0}
          align="left"
          renderLine={(text, li) =>
            text.split(" ").map((word, wi) => {
              // Each word grows up out of the line like a shoot: revealed from its base, rising into place.
              const g = m.move("text", { delay: 126 + li * 12 + wi * 8 });
              return (
                <span key={wi} style={{ display: "inline-block", marginRight: "0.24em", clipPath: `inset(${(1 - g.clamped) * 100}% -10% -20% -10%)`, transform: `translateY(${(1 - g.p) * 22}px)`, color: WARM_WHITE, textShadow: SOFT_SHADOW }}>
                  {word}
                </span>
              );
            })
          }
        />
        <div style={{ opacity: lineIn.clamped, transform: `translateY(${(1 - lineIn.p) * 10}px)` }}>
          <FitBlock text={line} label="B4 line" font={{ fontFamily: FONTS.EDITORIAL_ITALIC, fontWeight: 500, fontStyle: "italic" }} maxWidth={width - 48} maxHeight={140} minSize={mins.statement} maxSize={56} maxLines={2} lineHeight={1.12} align="left" color={WARM_WHITE} style={{ textShadow: SOFT_SHADOW }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
