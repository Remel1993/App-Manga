import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyColorFilterToPixels,
  generateFocusLines,
  generateMangaPanels,
  generateSpeedLines,
} from './mangaGenerators';
import { buildMultiPagePdfFromJpegs, buildSinglePagePdfFromJpeg } from './pdfExport';

test('generateMangaPanels creates expected panel counts and fits inside margins', () => {
  const panels4 = generateMangaPanels('4koma', 800, 1000, 20, 10);
  assert.equal(panels4.length, 4);
  for (const p of panels4) {
    assert.ok(p.x >= 20 && p.x + p.width <= 780);
    assert.ok(p.y >= 20 && p.y + p.height <= 980);
  }

  const panels2x3 = generateMangaPanels('2x3', 800, 1000, 20, 10);
  assert.equal(panels2x3.length, 6);

  const panelsShonen = generateMangaPanels('shonen', 800, 1000);
  assert.equal(panelsShonen.length, 5);
  assert.ok(panelsShonen[0].polygon && panelsShonen[0].polygon.length === 4);

  assert.equal(generateMangaPanels('2x2', 800, 1000).length, 4);
  assert.equal(generateMangaPanels('5classic', 800, 1000).length, 5);
  assert.equal(generateMangaPanels('splash', 800, 1000).length, 3);
  assert.equal(generateMangaPanels('webtoon', 800, 1000).length, 3);
});

test('generateFocusLines produces deterministic rays outside inner radius', () => {
  const lines = generateFocusLines(400, 300, 800, 600, 48, 120);
  assert.equal(lines.length, 48);
  for (const seg of lines) {
    const d1 = Math.hypot(seg.x1 - 400, seg.y1 - 300);
    const d2 = Math.hypot(seg.x2 - 400, seg.y2 - 300);
    assert.ok(d1 >= 100);
    assert.ok(d2 > d1);
  }
});

test('generateSpeedLines creates parallel, bilateral both-sides, and radial-burst lines', () => {
  const lines = generateSpeedLines(0, 0, 500, 400, 0, 24);
  assert.equal(lines.length, 24);
  for (const seg of lines) {
    assert.ok(Math.abs(seg.y1 - seg.y2) < 1e-6);
  }

  const bilateral = generateSpeedLines(0, 0, 500, 400, 0, 24, {
    mode: 'both-sides',
    gapPercent: 30,
    tapered: true,
  });
  assert.equal(bilateral.length, 24);
  const leftSide = bilateral.filter((s) => s.x2 < 250);
  const rightSide = bilateral.filter((s) => s.x2 > 250);
  assert.equal(leftSide.length, 12);
  assert.equal(rightSide.length, 12);
  assert.ok(bilateral.every((s) => s.tapered));

  const burst = generateSpeedLines(0, 0, 500, 400, 0, 20, {
    mode: 'radial-burst',
    gapPercent: 30,
    tapered: true,
  });
  assert.equal(burst.length, 20);
});

test('applyColorFilterToPixels converts RGB to grayscale and binary black/white', () => {
  const pxGray = new Uint8ClampedArray([200, 100, 50, 255, 20, 20, 20, 255]);
  applyColorFilterToPixels(pxGray, 'grayscale');
  assert.equal(pxGray[0], pxGray[1]);
  assert.equal(pxGray[1], pxGray[2]);

  const pxBw = new Uint8ClampedArray([240, 240, 240, 255, 40, 40, 40, 255]);
  applyColorFilterToPixels(pxBw, 'bw', 128);
  assert.equal(pxBw[0], 255);
  assert.equal(pxBw[4], 0);
});

test('buildSinglePagePdfFromJpeg and buildMultiPagePdfFromJpegs generate valid PDF 1.4 binary structures', () => {
  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
  const pdf1 = buildSinglePagePdfFromJpeg(fakeJpeg, 800, 600);
  const text1 = new TextDecoder().decode(pdf1);

  assert.ok(text1.startsWith('%PDF-1.4\n'));
  assert.ok(text1.includes('/Count 1'));
  assert.ok(text1.includes('/Width 800 /Height 600'));
  assert.ok(text1.trimEnd().endsWith('%%EOF'));

  const pdf2 = buildMultiPagePdfFromJpegs([
    { jpegBytes: fakeJpeg, widthPx: 900, heightPx: 1200 },
    { jpegBytes: fakeJpeg, widthPx: 900, heightPx: 1200 },
  ]);
  const text2 = new TextDecoder().decode(pdf2);
  assert.ok(text2.includes('/Count 2'));
  assert.ok(text2.includes('/Kids [3 0 R 6 0 R]'));
  assert.ok(text2.trimEnd().endsWith('%%EOF'));
});
