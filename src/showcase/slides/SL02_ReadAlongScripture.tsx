import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { z } from "zod";
import { Underline } from "@remotion/rough-notation";
import { pr } from "../../core/constants";
import { FitBlock, fitTextBlock, type FitFont } from "../../core/FitText";
import { FONTS } from "../../core/fonts";
import { useMotion } from "../../core/motion";
import { useSafeBox } from "../../core/SafeBox";
import { useTypeMins, window01 } from "./shared";

/**
 * SL-02 · Scripture — "Read-along illumination".
 * The whole verse is on the wall from the first frame, dim. Then it lights up clause by clause in
 * reading rhythm (pauses at the semicolons) while a dawn rises behind it, and a hand-drawn gold
 * underline lands on the phrase the sermon leans on. The words are shown exactly as given.
 */
export const SL02Schema = z.object({
  verse: z
    .string()
    .default("The steadfast love of the LORD never ceases; his mercies never come to an end; they are new every morning; great is your faithfulness."),
  reference: z.string().default("Lamentations 3:22–23 (ESV)"),
  /** Words of the verse to underline (must appear in it exactly). */
  keyPhrase: z.string().default("new every morning"),
});
type Props = z.infer<typeof SL02Schema>;

const VERSE_FONT: FitFont = { fontFamily: FONTS.EDITORIAL, fontWeight: 500 };
const LIT = "#fbf7ef";
const DIM = "rgba(176,184,210,0.34)";
const GOLD = "#e6b65c";
const START = 0.6; // first word lights
const LAST = 4.15; // last word lights (whatever the verse length): a reading pace, not a shimmer
const CLAUSE_PAUSE = 1.2; // extra beats after ; : .
const COMMA_PAUSE = 0.6;

const bare = (w: string) => w.replace(/[^\p{L}\p{N}'’-]/gu, "").toLowerCase();

/** When each word lights (seconds): one beat per word plus pauses after punctuation, spread from START to LAST. */
const wordTimes = (words: string[]): number[] => {
  const beats: number[] = [];
  let b = 0;
  words.forEach((w) => {
    beats.push(b);
    b += 1 + (/[;:.!?]$/.test(w) ? CLAUSE_PAUSE : /,$/.test(w) ? COMMA_PAUSE : 0);
  });
  const last = beats[beats.length - 1] || 1;
  return beats.map((x) => START + ((LAST - START) * x) / last);
};

/** Index range of the key phrase inside the verse words, or null. */
const findPhrase = (words: string[], phrase: string): [number, number] | null => {
  const target = phrase.split(/\s+/).map(bare).filter(Boolean);
  if (!target.length) return null;
  for (let i = 0; i + target.length <= words.length; i++) {
    if (target.every((t, k) => bare(words[i + k]) === t)) return [i, i + target.length];
  }
  return null;
};

/** "LORD" in the verse is set as small capitals, the way English Bibles print the divine name. */
const WordText: React.FC<{ word: string }> = ({ word }) => {
  const m = word.match(/^(.*?)\bLORD\b(.*)$/);
  if (!m) return <>{word}</>;
  return (
    <>
      {m[1]}L<span style={{ fontSize: "0.78em", letterSpacing: "0.05em" }}>ORD</span>
      {m[2]}
    </>
  );
};

const Dawn: React.FC<{ lit: number }> = ({ lit }) => {
  const { width, height } = useVideoConfig();
  const box = useSafeBox();
  const streaks = React.useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const left = i % 2 === 0;
        const w = 140 + pr(i * 3.3) * 260;
        const x = left ? 30 + pr(i * 1.7) * (box.left - w - 40) : box.rightX + 30 + pr(i * 1.7) * (width - box.rightX - w - 40);
        return { x, y: height * (0.3 + pr(i * 2.9) * 0.6), w, h: 3 + pr(i * 5.5) * 5, delay: pr(i * 4.1) * 0.5 };
      }),
    [box.left, box.rightX, width, height]
  );
  return (
    <>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, #080b1a 0%, #10142a 55%, #1a1a33 100%)" }} />
      <AbsoluteFill
        style={{
          background: [
            `radial-gradient(ellipse ${40 + 30 * lit}% ${62 + 40 * lit}% at 50% 122%, rgba(255,186,110,${0.7 * lit}) 0%, rgba(226,112,78,${0.36 * lit}) 34%, rgba(110,60,110,${0.18 * lit}) 60%, rgba(0,0,0,0) 82%)`,
            `linear-gradient(0deg, rgba(255,150,90,${0.16 * lit}) 0%, rgba(255,150,90,0) 30%)`,
          ].join(", "),
        }}
      />
      {streaks.map((s, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: s.x,
            top: s.y,
            width: s.w,
            height: s.h,
            borderRadius: s.h,
            // Thin cirrus lit from below: pinker high up, golder near the horizon.
            background: `linear-gradient(90deg, rgba(255,190,150,0), ${s.y / height > 0.6 ? "rgba(255,196,128,0.6)" : "rgba(236,150,160,0.5)"}, rgba(255,190,150,0))`,
            opacity: Math.max(0, Math.min(1, lit * 1.4 - s.delay)) * (0.3 + 0.7 * (s.y / height)),
          }}
        />
      ))}
    </>
  );
};

export const SL02_ReadAlongScripture: React.FC<Props> = (props) => {
  const { verse, reference, keyPhrase } = SL02Schema.parse(props);
  const m = useMotion();
  const box = useSafeBox();
  const mins = useTypeMins();
  const sec = m.hold ? 99 : m.frame / m.fps;

  const words = React.useMemo(() => verse.replace(/\s+/g, " ").trim().split(" "), [verse]);
  const times = React.useMemo(() => wordTimes(words), [words]);
  const phrase = React.useMemo(() => findPhrase(words, keyPhrase), [words, keyPhrase]);

  const indent = 40;
  const textBox = { maxWidth: box.width - indent, maxHeight: box.height - 120, minSize: mins.scripture, maxSize: 74, lineHeight: 1.42, maxLines: 5 };
  const fit = React.useMemo(() => fitTextBlock({ text: verse, font: VERSE_FONT, ...textBox }), [verse, textBox.maxWidth, textBox.maxHeight, textBox.minSize]);
  const offsets = React.useMemo(() => fit.lines.reduce<number[]>((acc, line, i) => [...acc, i === 0 ? 0 : acc[i - 1] + fit.lines[i - 1].split(" ").length], []), [fit]);

  const lastLit = times[times.length - 1] + 0.3;
  const lit = window01(sec, START - 0.2, lastLit + 0.4);
  const markStart = lastLit + 0.05; // its own beat, once the whole verse is lit
  const mark = window01(sec, markStart, markStart + 0.55);
  const intro = m.move("text", { delay: 0 });
  const rule = m.move("sheet", { delay: 4 });
  const ref = m.move("text", { delay: Math.round((times[0] + 0.3) * m.fps) });

  const wordStyle = (i: number): React.CSSProperties => {
    const k = window01(sec, times[i], times[i] + 0.35);
    const flare = Math.max(0, Math.sin(Math.PI * window01(sec, times[i], times[i] + 0.7)));
    const inPhrase = phrase && i >= phrase[0] && i < phrase[1];
    return {
      color: k >= 1 ? (inPhrase ? `color-mix(in srgb, ${LIT} ${100 - 45 * mark}%, #ffd98e)` : LIT) : `color-mix(in srgb, ${LIT} ${k * 100}%, ${DIM})`,
      textShadow: `0 0 ${18 + 10 * flare}px rgba(255,190,120,${0.12 * k + 0.3 * flare})`,
    };
  };

  const renderLine = (line: string, li: number) => {
    const ws = line.split(" ");
    const out: React.ReactNode[] = [];
    let k = 0;
    while (k < ws.length) {
      const gi = offsets[li] + k;
      const inPhrase = phrase && gi >= phrase[0] && gi < phrase[1];
      if (inPhrase) {
        // Gather the run of key-phrase words on this line under one hand-drawn line.
        const run: React.ReactNode[] = [];
        let trailing = "";
        while (k < ws.length && phrase && offsets[li] + k < phrase[1]) {
          const g = offsets[li] + k;
          let w = ws[k];
          if (offsets[li] + k === phrase[1] - 1) {
            trailing = w.replace(/^.*?([^\p{L}\p{N}'’-]*)$/u, "$1");
            w = w.slice(0, w.length - trailing.length);
          }
          run.push(
            <span key={g} style={wordStyle(g)}>
              {run.length ? " " : ""}
              <WordText word={w} />
            </span>
          );
          k++;
        }
        out.push(
          <React.Fragment key={`u${gi}`}>
            {out.length ? " " : ""}
            <Underline progress={mark} seed={li + 3} color={GOLD} strokeWidth={4.5} padding={{ top: 8 }}>
              {run}
            </Underline>
            {trailing && <span style={wordStyle(offsets[li] + k - 1)}>{trailing}</span>}
          </React.Fragment>
        );
        continue;
      }
      out.push(
        <span key={gi} style={wordStyle(gi)}>
          {out.length ? " " : ""}
          <WordText word={ws[k]} />
        </span>
      );
      k++;
    }
    return out;
  };

  return (
    <AbsoluteFill>
      <Dawn lit={lit} />
      <div style={{ position: "absolute", left: box.left, top: box.top, width: box.width, height: box.height, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div style={{ position: "relative", paddingLeft: indent, opacity: intro.clamped }}>
          <div style={{ position: "absolute", left: 0, top: 10, bottom: 10, width: 3, borderRadius: 2, background: `linear-gradient(180deg, ${GOLD}, rgba(230,182,92,0.15))`, transform: `scaleY(${rule.clamped})`, transformOrigin: "top" }} />
          <FitBlock text={verse} label="SL-02 verse" font={VERSE_FONT} {...textBox} align="left" renderLine={renderLine} />
          <div style={{ marginTop: 26, opacity: ref.clamped, transform: `translateY(${(1 - ref.p) * 10}px)`, display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ width: 54, height: 2, background: GOLD, opacity: 0.8 }} />
            <FitBlock text={reference} label="SL-02 reference" font={{ fontFamily: FONTS.CINEMA, fontWeight: 600, letterSpacing: "0.14em" }} maxWidth={box.width - indent - 80} maxHeight={44} minSize={mins.reference + 4} maxSize={30} maxLines={1} lineHeight={1.2} align="left" color={GOLD} style={{ width: "auto", fontVariantNumeric: "lining-nums" }} />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
