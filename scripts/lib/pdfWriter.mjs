import fs from "node:fs";
import sharp from "sharp";

/**
 * Pure Zero-Dependency Prepress & Multi-Page PDF 1.4 Compiler (`writePrepressPdf`).
 *
 * Embeds 4:4:4 chroma-preserved high-density JPEGs into a standards-compliant PDF 1.4 file
 * with exact physical point dimensions (`72 pt = 1 inch`, so `dpi=300` maps `1 px -> 0.24 pt`)
 * AND explicit prepress `/MediaBox`, `/BleedBox`, and `/TrimBox` metadata for print shops!
 *
 * @param {object} opts
 * @param {string[]} opts.imagePaths - Ordered raster page paths (PNG/JPEG)
 * @param {string} opts.outPdfPath - Destination `.pdf` file path
 * @param {number} [opts.dpi=300] - Physical print resolution (e.g. 300 for print, 72 for digital decks/carousels)
 * @param {number} [opts.bleedInches=0] - Mechanical bleed per side in inches (e.g. 0.125 for 1/8" full bleed)
 */
export async function writePrepressPdf({
  imagePaths,
  outPdfPath,
  dpi = 300,
  bleedInches = 0,
}) {
  const pages = [];
  for (const imgPath of imagePaths) {
    const meta = await sharp(imgPath).metadata();
    const pxW = meta.width ?? 2550;
    const pxH = meta.height ?? 3300;
    const jpegBuf = await sharp(imgPath)
      .removeAlpha()
      .jpeg({ quality: 96, chromaSubsampling: "4:4:4" })
      .toBuffer();
    pages.push({ pxW, pxH, jpegBuf });
  }

  // PDF object builder: Obj 1 = Catalog, Obj 2 = Pages, then 3 objects per page (Page, ContentStream, ImageXObject)
  const chunks = [];
  const offsets = [0]; // 1-indexed object byte offsets
  let byteLen = 0;

  const pushStr = (s) => {
    const b = Buffer.from(s, "binary");
    chunks.push(b);
    byteLen += b.length;
  };
  const pushBuf = (b) => {
    chunks.push(b);
    byteLen += b.length;
  };

  pushStr("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");

  const pageObjIds = pages.map((_, i) => 3 + i * 3);

  // Obj 1: Catalog
  offsets[1] = byteLen;
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // Obj 2: Pages root
  offsets[2] = byteLen;
  pushStr(
    `2 0 obj\n<< /Type /Pages /Count ${pages.length} /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] >>\nendobj\n`
  );

  const ptPerPx = 72 / dpi;
  const bleedPt = Number((bleedInches * 72).toFixed(3));

  pages.forEach((pg, idx) => {
    const pageId = 3 + idx * 3;
    const contentId = pageId + 1;
    const imgId = pageId + 2;

    const mediaW = Number((pg.pxW * ptPerPx).toFixed(3));
    const mediaH = Number((pg.pxH * ptPerPx).toFixed(3));
    const trimBoxStr =
      bleedPt > 0 && mediaW > bleedPt * 2 && mediaH > bleedPt * 2
        ? ` /BleedBox [0 0 ${mediaW} ${mediaH}] /TrimBox [${bleedPt} ${bleedPt} ${(mediaW - bleedPt).toFixed(3)} ${(mediaH - bleedPt).toFixed(3)}]`
        : "";

    const drawCmd = `q\n${mediaW} 0 0 ${mediaH} 0 0 cm\n/Im0 Do\nQ\n`;

    // Page Object
    offsets[pageId] = byteLen;
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${mediaW} ${mediaH}]${trimBoxStr} /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );

    // Content Stream Object
    offsets[contentId] = byteLen;
    pushStr(
      `${contentId} 0 obj\n<< /Length ${Buffer.byteLength(drawCmd, "binary")} >>\nstream\n${drawCmd}endstream\nendobj\n`
    );

    // Image XObject (DCTDecode 4:4:4 JPEG)
    offsets[imgId] = byteLen;
    pushStr(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pg.pxW} /Height ${pg.pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpegBuf.length} >>\nstream\n`
    );
    pushBuf(pg.jpegBuf);
    pushStr("\nendstream\nendobj\n");
  });

  const totalObjs = 2 + pages.length * 3;
  const xrefOffset = byteLen;
  pushStr(`xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i <= totalObjs; i++) {
    pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  fs.writeFileSync(outPdfPath, Buffer.concat(chunks));
}
