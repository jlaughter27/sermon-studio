import sharp from "sharp";

/**
 * Saliency & Edge-Energy Image Quadrant Analyzer (`analyzeQuietQuadrant`).
 *
 * Divides a photograph into 4 candidate typography docking zones (`top-left`, `bottom-left`,
 * `top-right`, `bottom-right`), computes Sobel edge density + local contrast saliency,
 * and returns the calmest low-clutter quadrant + its mean sRGB hex so OKLCH/APCA
 * auto-places legible headlines away from faces and focal subjects.
 */
export async function analyzeQuietQuadrant(imagePath) {
  const w = 96;
  const h = 96;
  const { data } = await sharp(imagePath)
    .resize(w, h, { fit: "cover" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const luma = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    luma[i] =
      (0.2126 * data[i * 3] + 0.7152 * data[i * 3 + 1] + 0.0722 * data[i * 3 + 2]) / 255;
  }

  const zones = [
    { id: "top-left", x0: 4, y0: 4, x1: 46, y1: 46, col: [1, 7], row: [1, 4] },
    { id: "bottom-left", x0: 4, y0: 50, x1: 46, y1: 92, col: [1, 7], row: [5, 8] },
    { id: "top-right", x0: 50, y0: 4, x1: 92, y1: 46, col: [6, 12], row: [1, 4] },
    { id: "bottom-right", x0: 50, y0: 50, x1: 92, y1: 92, col: [6, 12], row: [5, 8] },
  ];

  const scored = zones.map((z) => {
    let edgeSum = 0;
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let count = 0;
    for (let y = z.y0; y < z.y1; y++) {
      for (let x = z.x0; x < z.x1; x++) {
        const idx = y * w + x;
        const gx = luma[idx + 1] - luma[idx - 1];
        const gy = luma[idx + w] - luma[idx - w];
        edgeSum += Math.hypot(gx, gy);
        rSum += data[idx * 3];
        gSum += data[idx * 3 + 1];
        bSum += data[idx * 3 + 2];
        count++;
      }
    }
    const meanHex = `#${[rSum, gSum, bSum]
      .map((s) => Math.round(s / Math.max(1, count)).toString(16).padStart(2, "0"))
      .join("")}`;
    return {
      ...z,
      saliencyEnergy: Number((edgeSum / Math.max(1, count)).toFixed(4)),
      meanBgHex: meanHex,
    };
  });

  scored.sort((a, b) => a.saliencyEnergy - b.saliencyEnergy);
  return {
    quietest: scored[0],
    busiestSubjectZone: scored[scored.length - 1],
    allZones: scored,
  };
}
