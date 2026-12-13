import sharp from "sharp";

/**
 * Sermon Studio V5.1 — Shared Contact Sheet Builder.
 * Stitches rendered QA still PNGs into a single reviewable JPEG grid before full MP4 export.
 */
export async function buildContactSheet({
  stillPaths,
  outPath,
  cols = 3,
  tileWidth = 640,
  tileHeight = 360,
  background = { r: 16, g: 14, b: 12, alpha: 1 },
  quality = 88,
}) {
  if (!stillPaths || stillPaths.length === 0) return null;
  const rows = Math.ceil(stillPaths.length / cols);
  const tiles = [];
  for (let i = 0; i < stillPaths.length; i++) {
    const buf = await sharp(stillPaths[i])
      .resize(tileWidth, tileHeight, { fit: "contain", background })
      .png()
      .toBuffer();
    tiles.push({
      input: buf,
      left: (i % cols) * tileWidth,
      top: Math.floor(i / cols) * tileHeight,
    });
  }
  await sharp({
    create: {
      width: cols * tileWidth,
      height: rows * tileHeight,
      channels: 4,
      background,
    },
  })
    .composite(tiles)
    .jpeg({ quality })
    .toFile(outPath);
  return outPath;
}
