export interface PdfPageInput {
  jpegBytes: Uint8Array;
  widthPx: number;
  heightPx: number;
}

/**
 * Builds a valid multi-page PDF 1.4 binary document embedding raw JPEG image bytes
 * using /DCTDecode without any external library dependencies.
 */
export function buildMultiPagePdfFromJpegs(pages: PdfPageInput[]): Uint8Array {
  const safePages = pages.length > 0 ? pages : [];
  if (safePages.length === 0) {
    return new Uint8Array(0);
  }

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let byteLength = 0;

  const pushStr = (s: string) => {
    const bytes = encoder.encode(s);
    chunks.push(bytes);
    byteLength += bytes.length;
  };

  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    byteLength += b.length;
  };

  const startObj = (id: number) => {
    offsets[id] = byteLength;
    pushStr(`${id} 0 obj\n`);
  };

  const endObj = () => {
    pushStr(`\nendobj\n`);
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // Object numbering:
  // 1: Catalog
  // 2: Pages
  // Per page i (0-based):
  //   pageObj = 3 + i * 3
  //   imgObj  = 4 + i * 3
  //   cntObj  = 5 + i * 3
  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>');
  endObj();

  const kidRefs = safePages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  startObj(2);
  pushStr(`<< /Type /Pages /Kids [${kidRefs}] /Count ${safePages.length} >>`);
  endObj();

  for (let i = 0; i < safePages.length; i++) {
    const p = safePages[i];
    const safeW = Math.max(1, Math.round(p.widthPx));
    const safeH = Math.max(1, Math.round(p.heightPx));
    const scale = Math.min(1, 792 / Math.max(safeW, safeH));
    const pageW = Math.max(1, Math.round(safeW * scale));
    const pageH = Math.max(1, Math.round(safeH * scale));

    const pageId = 3 + i * 3;
    const imgId = 4 + i * 3;
    const cntId = 5 + i * 3;

    startObj(pageId);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${cntId} 0 R >>`
    );
    endObj();

    startObj(imgId);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${safeW} /Height ${safeH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(p.jpegBytes);
    pushStr('\nendstream');
    endObj();

    const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
    startObj(cntId);
    pushStr(`<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream`);
    endObj();
  }

  const totalObjs = 2 + safePages.length * 3 + 1;
  const xrefOffset = byteLength;
  pushStr(`xref\n0 ${totalObjs}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id < totalObjs; id++) {
    const off = String(offsets[id]).padStart(10, '0');
    pushStr(`${off} 00000 n \n`);
  }

  pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const out = new Uint8Array(byteLength);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

/**
 * Convenience wrapper for a single-page PDF document.
 */
export function buildSinglePagePdfFromJpeg(
  jpegBytes: Uint8Array,
  widthPx: number,
  heightPx: number
): Uint8Array {
  return buildMultiPagePdfFromJpegs([{ jpegBytes, widthPx, heightPx }]);
}

/**
 * Decodes a JPEG data URL ("data:image/jpeg;base64,...") into raw bytes.
 */
export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}
