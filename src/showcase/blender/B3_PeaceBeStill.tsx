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
 * B3 · Peace, Be Still — a storm sea under heavy cloud falls calm; the clouds part and a dawn sun
 * breaks through onto glassy water. The title arrives with the calm: its letters drift together.
 */
export const B3Schema = z.object({
  kicker: z.string().default("Mark 4:35–41"),
  title: z.string().default("Peace, Be Still"),
});
type Props = z.infer<typeof B3Schema>;

export const B3_PeaceBeStill: React.FC<Props> = ({ kicker, title }) => {
  const box = useSafeBox();
  const mins = useTypeMins();
  const m = useMotion();
  const kick = m.move("text", { delay: 118 });
  const letters = [...title];
  const mid = (letters.length - 1) / 2;
  return (
    <AbsoluteFill>
      <FilmPlate film="b3_still" />
      <Scrim side="top" strength={0.28} opacity={kick.clamped} />
      <div style={{ position: "absolute", left: box.left, top: box.top, width: box.width, height: box.height * 0.46, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", gap: 6 }}>
        <FitBlock
          text={title}
          label="B3 title"
          font={{ fontFamily: FONTS.EDITORIAL, fontWeight: 500, letterSpacing: "0.02em" }}
          maxWidth={box.width * 0.92}
          maxHeight={box.height * 0.32}
          minSize={mins.title}
          maxSize={132}
          maxLines={1}
          lineHeight={1.0}
          renderLine={(line) =>
            [...line].map((ch, i) => {
              // Calm arrives: the letters start a little apart and drift together, slow and heavy.
              const d = m.move("sheet", { delay: 100 + Math.abs(i - mid) * 1.5, heaviness: 1.4 });
              return (
                <span key={i} style={{ display: "inline-block", whiteSpace: "pre", color: WARM_WHITE, opacity: d.clamped, transform: `translateX(${(i - mid) * 9 * (1 - d.clamped)}px)`, textShadow: SOFT_SHADOW }}>
                  {ch}
                </span>
              );
            })
          }
        />
        <div style={{ opacity: kick.clamped, transform: `translateY(${(1 - kick.p) * 8}px)` }}>
          <FitBlock text={kicker} label="B3 kicker" font={{ fontFamily: FONTS.CINEMA, fontWeight: 600, letterSpacing: "0.26em", textTransform: "uppercase" }} maxWidth={box.width * 0.6} maxHeight={36} minSize={mins.reference} maxSize={26} maxLines={1} color="#f0cfa0" style={{ textShadow: SOFT_SHADOW }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
