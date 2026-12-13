import React, { useMemo } from "react";
import { encode } from "uqr";
import { CHURCH_CONFIG } from "./churchConfig";

/** Links that ship in the example config or old fallbacks — never valid on a real screen. */
const PLACEHOLDER_URL = /(?:^|\/\/|\.)(?:example\.(?:org|com|net)|yourchurch\.org)(?:[/?#:]|$)|\.example(?:[/?#:]|$)/i;

/**
 * Standards-compliant ISO/IEC 18004 deterministic SVG QR Code generator (`uqr`).
 * Includes a 4-module quiet zone, Error Correction Level `M`, and anti-halation
 * warm paper background (`#f8f6f0`) so congregation smartphones scan reliably from 60+ ft.
 */
export const QrCodeSvg: React.FC<{
  value: string;
  size?: number;
  fgColor?: string;
  bgColor?: string;
  borderModules?: number;
}> = ({
  value,
  size = 260,
  fgColor = "#111318",
  bgColor = "#f8f6f0",
  borderModules = 4,
}) => {
  const { pathD, matrixSize } = useMemo(() => {
    const payload = (value ?? "").trim();
    if (!payload) {
      throw new Error("QR CODE HAS NO WEB ADDRESS: a QR slide was asked to draw a code without a link.");
    }
    const qr = encode(payload, { ecc: "M", border: borderModules });
    const cmds: string[] = [];
    for (let y = 0; y < qr.size; y++) {
      const row = qr.data[y];
      for (let x = 0; x < qr.size; x++) {
        if (row[x]) {
          cmds.push(`M${x},${y}h1v1h-1z`);
        }
      }
    }
    return { pathD: cmds.join(""), matrixSize: qr.size };
  }, [value, borderModules]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${matrixSize} ${matrixSize}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={`QR Code for ${value}`}
      style={{ display: "block", width: "100%", height: "100%", borderRadius: 12 }}
    >
      <rect width={matrixSize} height={matrixSize} fill={bgColor} />
      <path d={pathD} fill={fgColor} />
    </svg>
  );
};

/**
 * Extracts a clean URL payload from `qrUrl`, `qrSrc` (if URL), or `ctaAction`,
 * avoiding any unowned third-party shortener clipart fallbacks.
 */
export function resolveQrUrl(opts: {
  qrUrl?: string;
  qrSrc?: string;
  ctaAction?: string;
}): string | null {
  if (opts.qrUrl && opts.qrUrl.trim()) return opts.qrUrl.trim();
  if (opts.qrSrc && /^https?:\/\//i.test(opts.qrSrc.trim())) return opts.qrSrc.trim();
  if (opts.ctaAction) {
    const urlMatch = opts.ctaAction.match(/https?:\/\/[^\s]+|(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?/i);
    if (urlMatch) {
      const raw = urlMatch[0];
      return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    }
  }
  return null;
}

/**
 * The link a QR slide must encode: the slide's own, otherwise the church's from church.config.json.
 * Throws instead of quietly encoding a placeholder, so a congregation is never sent to the wrong site.
 */
export function requireQrUrl(opts: { qrUrl?: string; qrSrc?: string; ctaAction?: string }): string {
  const url = resolveQrUrl(opts) ?? CHURCH_CONFIG.qrUrl?.trim();
  if (!url || PLACEHOLDER_URL.test(url)) {
    throw new Error(
      "QR SLIDE HAS NO WEB ADDRESS: set `qrUrl` on the slide, or put your church's link in church.config.json (`qrUrl`). A placeholder link is never put on screen."
    );
  }
  return url;
}
