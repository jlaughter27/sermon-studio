import React from "react";
import { AbsoluteFill } from "remotion";
import { z } from "zod";
import { FitBlock } from "../../core/FitText";
import { FONTS } from "../../core/fonts";
import { useMotion } from "../../core/motion";
import { useSafeBox } from "../../core/SafeBox";
import { useTypeMins } from "../slides/shared";
import { FilmPlate, SOFT_SHADOW, WARM_WHITE } from "./FilmPlate";

/**
 * B5 · Fan into Flame — thousands of embers swirl across the dark, then spiral in and settle into a
 * still flame of light mirrored in a glossy floor. The two halves of the title slide outward
 * from behind the flame as it completes, so the flame sits between them.
 */
export const B5Schema = z.object({
  left: z.string().default("Fan into"),
  right: z.string().default("Flame"),
  reference: z.string().default("2 Timothy 1:6"),
});
type Props = z.infer<typeof B5Schema>;

const FLAME_GAP = 0.36; // share of the safe box kept clear around the flame in the middle
const SIZE = 100; // both halves share one size; "Flame" sits on the same line as "into"
const INSET = 32; // keeps the right-hand words off the safe-box edge

export const B5_FanIntoFlame: React.FC<Props> = ({ left, right, reference }) => {
  const box = useSafeBox();
  const mins = useTypeMins();
  const m = useMotion();
  const side = box.width * (1 - FLAME_GAP) * 0.5;
  const outL = m.move("card", { delay: 104, travelPx: 120 });
  const outR = m.move("card", { delay: 110, travelPx: 120 });
  const refIn = m.move("text", { delay: 130 });
  const font = { fontFamily: FONTS.DISPLAY, fontWeight: 400 };
  const block = (text: string, label: string, align: "left" | "center") => (
    <FitBlock text={text} label={label} font={font} maxWidth={side - INSET} maxHeight={SIZE * 2.05} minSize={Math.min(mins.title, SIZE)} maxSize={SIZE} maxLines={2} lineHeight={1.0} align={align === "left" ? "left" : "center"} color={WARM_WHITE} style={{ textShadow: SOFT_SHADOW, width: "auto" }} />
  );
  return (
    <AbsoluteFill>
      <FilmPlate film="b5_gathered" />
      <div style={{ position: "absolute", left: box.left, top: box.top, width: side, height: box.height, display: "flex", alignItems: "center", justifyContent: "flex-end", textAlign: "right" }}>
        <div style={{ opacity: outL.clamped, transform: `translateX(${(1 - outL.p) * 120}px)` }}>{block(left, "B5 left", "center")}</div>
      </div>
      {/* top-anchored at the middle line, so "Flame" lines up with the second line on the left ("into") */}
      <div style={{ position: "absolute", left: box.left + box.width - side, top: box.top + box.height / 2, width: side - INSET, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 10 }}>
        <div style={{ opacity: outR.clamped, transform: `translateX(${(1 - outR.p) * -120}px)` }}>{block(right, "B5 right", "left")}</div>
        <div style={{ opacity: refIn.clamped, transform: `translateY(${(1 - refIn.p) * 8}px)` }}>
          <FitBlock text={reference} label="B5 reference" font={{ fontFamily: FONTS.CINEMA, fontWeight: 600, letterSpacing: "0.24em", textTransform: "uppercase" }} maxWidth={side} maxHeight={36} minSize={mins.reference} maxSize={26} maxLines={1} align="left" color="#f2b46a" style={{ textShadow: SOFT_SHADOW }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
