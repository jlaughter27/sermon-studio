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
 * B2 · Restored — scattered stones rise from bare earth and fly back into an arch that frames the
 * sunrise (a real rigid-body collapse played in reverse) while a meadow grows out from it and wildflowers
 * spring up in a gentle breeze. The title's letters drop in like stones the moment the keystone locks.
 */
export const B2Schema = z.object({
  /** Optional small line above the title (empty = none; the arch leaves little room). */
  kicker: z.string().default(""),
  title: z.string().default("Restored"),
});
type Props = z.infer<typeof B2Schema>;

/** Frames after the arch locks (flowers spring up, breeze settles): POST_LOCK in blender-showcase/b2_restored.py. */
const POST_LOCK = 96;

export const B2_Restored: React.FC<Props> = ({ kicker, title }) => {
  const box = useSafeBox();
  const mins = useTypeMins();
  const m = useMotion();
  const lock = filmFrames("b2_restored") - POST_LOCK; // the keystone settles here; flowers and breeze follow
  const kick = m.move("text", { delay: lock + 14 });
  const bandTop = box.top + box.height * 0.8;
  return (
    <AbsoluteFill>
      <FilmPlate film="b2_restored" />
      <Scrim side="bottom" strength={0.5} opacity={m.move("text", { delay: lock - 6 }).clamped} />
      <div style={{ position: "absolute", left: box.left, top: bandTop - 40, width: box.width, height: box.top + box.height - bandTop + 40, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", gap: 4 }}>
        {kicker.trim() !== "" && <div style={{ opacity: kick.clamped, transform: `translateY(${(1 - kick.p) * 8}px)` }}>
          <FitBlock text={kicker} label="B2 kicker" font={{ fontFamily: FONTS.CINEMA, fontWeight: 600, letterSpacing: "0.26em", textTransform: "uppercase" }} maxWidth={box.width * 0.8} maxHeight={36} minSize={mins.kicker} maxSize={24} maxLines={1} color="#e7c48a" style={{ textShadow: SOFT_SHADOW }} />
        </div>}
        <FitBlock
          text={title}
          label="B2 title"
          font={{ fontFamily: FONTS.CINEMA, fontWeight: 600, letterSpacing: "0.2em", textTransform: "uppercase" }}
          maxWidth={box.width * 0.9}
          maxHeight={112}
          minSize={mins.title}
          maxSize={100}
          maxLines={1}
          lineHeight={1.05}
          renderLine={(line) =>
            [...line].map((ch, i) => {
              // Each letter is a stone set into the course: it drops in, lands with one small bounce.
              const d = m.move("label", { delay: lock - 4 + i * 2.2 });
              return (
                <span key={i} style={{ display: "inline-block", whiteSpace: "pre", color: WARM_WHITE, opacity: Math.min(1, d.clamped * 2.2), transform: `translateY(${(1 - d.p) * -46}px)`, textShadow: SOFT_SHADOW }}>
                  {ch}
                </span>
              );
            })
          }
        />
      </div>
    </AbsoluteFill>
  );
};
