import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMagicWandMask,
  computeStrokeOpacity,
  computeStrokeWidth,
  computeSymmetryPoints,
  computeTaperMultiplier,
  extractDominantColors,
  floodFillPixels,
  generatePolygonVertices,
  getToolDefaultBrushPatch,
  hexToRgba,
  isPointInPolygon,
  rgbToHex,
  screenToCanvas,
  smoothPoint,
  snapPointToAngle,
  snapPointToVanishingPoint,
  stabilizeRopePoint,
} from './drawingMath';

test('screenToCanvas maps center to canvas center and handles horizontal flip', () => {
  const pt = screenToCanvas(
    600,
    400,
    { left: 0, top: 0, width: 1000, height: 800 },
    { width: 800, height: 600 },
    { panX: 0, panY: 0, zoom: 1, rotationDeg: 0, flippedH: true }
  );
  // dx = +100 -> flippedH -> -100 -> canvas x = 400 - 100 = 300
  assert.equal(Math.round(pt.x), 300);
  assert.equal(Math.round(pt.y), 300);
});

test('screenToCanvas handles zoom and 90-degree rotation accurately', () => {
  const pt = screenToCanvas(
    600,
    400,
    { left: 0, top: 0, width: 1000, height: 800 },
    { width: 800, height: 600 },
    { panX: 0, panY: 0, zoom: 2, rotationDeg: 90 }
  );
  assert.ok(Math.abs(pt.x - 400) < 1e-6);
  assert.ok(Math.abs(pt.y - 250) < 1e-6);
});

test('smoothPoint and stabilizeRopePoint stabilize pointer trajectories', () => {
  const prev = { x: 0, y: 0, pressure: 0.2 };
  const next = { x: 100, y: 100, pressure: 1.0 };

  const smoothed = smoothPoint(prev, next, 0.5);
  assert.ok(smoothed.x > 0 && smoothed.x < 100);
  assert.ok(smoothed.y > 0 && smoothed.y < 100);

  // Within rope radius: nib stays at anchor
  const held = stabilizeRopePoint({ x: 0, y: 0, pressure: 0.5 }, { x: 5, y: 0, pressure: 0.8 }, 10);
  assert.equal(held.x, 0);
  // Beyond rope radius: nib pulls smoothly behind cursor
  const pulled = stabilizeRopePoint({ x: 0, y: 0, pressure: 0.5 }, { x: 25, y: 0, pressure: 0.8 }, 10);
  assert.equal(pulled.x, 15);
});

test('computeStrokeWidth handles G-Pen dynamic range and calligraphy tilt', () => {
  const gLow = computeStrokeWidth('gpen', 10, 0.15, true);
  const gHigh = computeStrokeWidth('gpen', 10, 1.0, true);
  const kLow = computeStrokeWidth('kabura', 10, 0.15, true);
  const kHigh = computeStrokeWidth('kabura', 10, 1.0, true);
  assert.ok(gHigh / gLow > kHigh / kLow);

  const calFlat = computeStrokeWidth('calligraphy', 10, 0.8, true, 0, 0);
  const calTilt = computeStrokeWidth('calligraphy', 10, 0.8, true, 45, 0);
  assert.ok(calTilt > calFlat);

  assert.ok(computeStrokeOpacity('watercolor', 0.8, 0.5, true) < 0.8);

  // Stroke colitas (taper start & end)
  assert.ok(computeTaperMultiplier(0, 300, 30, 80) < 0.2);
  assert.equal(computeTaperMultiplier(150, 300, 30, 80), 1);
  assert.ok(computeTaperMultiplier(300, 300, 30, 80) < 0.2);
  assert.equal(computeTaperMultiplier(0, 300, 0, 0), 1);

  // Mangaka professional pens & pencils
  const fudeLow = computeStrokeWidth('fudepen', 10, 0.15, true);
  const fudeHigh = computeStrokeWidth('fudepen', 10, 1.0, true);
  assert.ok(fudeHigh / fudeLow > 10);

  const milliLow = computeStrokeWidth('millipen', 10, 0.1, true);
  const milliHigh = computeStrokeWidth('millipen', 10, 1.0, true);
  assert.equal(milliLow, milliHigh);

  assert.ok(computeStrokeWidth('schoolpen', 10, 0.8, true) > computeStrokeWidth('marupen', 10, 0.8, true));
  assert.ok(computeStrokeWidth('mechpencil', 10, 0.8, true) < computeStrokeWidth('pencil', 10, 0.8, true));
  assert.ok(computeStrokeOpacity('bluepencil', 1.0, 0.5, true) < computeStrokeOpacity('mechpencil', 1.0, 0.5, true));
  assert.equal(computeStrokeOpacity('whiteink', 0.9, 0.4, true), 0.9);
});

test('computeSymmetryPoints generates mirrored and radial mandala coordinates', () => {
  const vMir = computeSymmetryPoints({ x: 100, y: 200, pressure: 0.5 }, 800, 600, 'symmetry-v');
  assert.equal(vMir.length, 2);
  assert.equal(vMir[1].x, 700);
  assert.equal(vMir[1].y, 200);

  const quad = computeSymmetryPoints({ x: 100, y: 150, pressure: 0.5 }, 800, 600, 'symmetry-quad');
  assert.equal(quad.length, 4);

  const radial = computeSymmetryPoints({ x: 500, y: 300, pressure: 0.5 }, 800, 600, 'symmetry-radial', 8);
  assert.equal(radial.length, 8);
  // Every point stays 100px from center (400, 300)
  for (const p of radial) {
    assert.ok(Math.abs(Math.hypot(p.x - 400, p.y - 300) - 100) < 1e-6);
  }

  // Custom movable symmetry center
  const customMir = computeSymmetryPoints({ x: 250, y: 120, pressure: 0.5 }, 800, 600, 'symmetry-quad', 6, {
    x: 200,
    y: 100,
  });
  assert.equal(customMir[1].x, 150);
  assert.equal(customMir[2].y, 80);
  assert.equal(customMir[3].x, 150);
  assert.equal(customMir[3].y, 80);
});

test('isPointInPolygon accurately classifies inside and outside lasso polygon points', () => {
  const square = [
    { x: 10, y: 10 },
    { x: 50, y: 10 },
    { x: 50, y: 50 },
    { x: 10, y: 50 },
  ];
  assert.equal(isPointInPolygon(30, 30, square), true);
  assert.equal(isPointInPolygon(5, 30, square), false);
});

test('generatePolygonVertices creates exact vertex count around center', () => {
  const hex = generatePolygonVertices(100, 100, 50, 6);
  assert.equal(hex.length, 6);
  for (const v of hex) {
    assert.ok(Math.abs(Math.hypot(v.x - 100, v.y - 100) - 50) < 1e-6);
  }
});

test('snapPointToAngle and snapPointToVanishingPoint project points onto guide line', () => {
  const snappedHorizontal = snapPointToAngle({ x: 10, y: 20 }, { x: 85, y: 42 }, 0);
  assert.ok(Math.abs(snappedHorizontal.x - 85) < 1e-6);
  assert.ok(Math.abs(snappedHorizontal.y - 20) < 1e-6);

  const vpSnapped = snapPointToVanishingPoint(
    { x: 100, y: 100 },
    { x: 200, y: 120 },
    { x: 0, y: 0 }
  );
  assert.ok(Math.abs(vpSnapped.x - vpSnapped.y) < 1e-6);
});

test('hexToRgba, rgbToHex, and extractDominantColors work deterministically', () => {
  const [r, g, b] = hexToRgba('#2563EB');
  assert.deepEqual([r, g, b], [37, 99, 235]);
  assert.equal(rgbToHex(r, g, b), '#2563EB');

  const buf = new Uint8ClampedArray([
    220, 20, 20, 255,
    220, 20, 20, 255,
    20, 90, 220, 255,
  ]);
  const palette = extractDominantColors(buf, 4);
  assert.ok(palette.length >= 2);
});

test('floodFillPixels fills contiguous region and supports 1px anti-halo expansion', () => {
  const w = 5;
  const h = 5;
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const isBorder = x === 0 || x === 4 || y === 0 || y === 4;
      const c = isBorder ? 0 : 255;
      buf[idx] = c;
      buf[idx + 1] = c;
      buf[idx + 2] = c;
      buf[idx + 3] = 255;
    }
  }

  const count = floodFillPixels(buf, w, h, 2, 2, [255, 0, 0, 255], 10, 0);
  assert.equal(count, 9);
  assert.equal(buf[0], 0);

  // With expandPx=1, border pixels adjacent to 3x3 interior also receive fill
  const bufExp = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < bufExp.length; i += 4) {
    const p = i / 4;
    const x = p % w;
    const y = Math.floor(p / w);
    const isBorder = x === 0 || x === 4 || y === 0 || y === 4;
    const c = isBorder ? 0 : 255;
    bufExp[i] = c;
    bufExp[i + 1] = c;
    bufExp[i + 2] = c;
    bufExp[i + 3] = 255;
  }
  const expandedCount = floodFillPixels(bufExp, w, h, 2, 2, [0, 0, 255, 255], 10, 1);
  assert.ok(expandedCount > 9);
});

test('computeStrokeWidth respects pressureGamma curve and smudge width', () => {
  const soft = computeStrokeWidth('gpen', 10, 0.5, true, 0, 0, 0.5);
  const linear = computeStrokeWidth('gpen', 10, 0.5, true, 0, 0, 1.0);
  const hard = computeStrokeWidth('gpen', 10, 0.5, true, 0, 0, 2.0);
  assert.ok(soft > linear && linear > hard);

  const smudgeW = computeStrokeWidth('smudge', 10, 0.5, false);
  assert.ok(smudgeW > 10);
});

test('computeMagicWandMask selects contiguous matching area and respects dilation', () => {
  const w = 5;
  const h = 5;
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const isBorder = x === 0 || x === 4 || y === 0 || y === 4;
      const c = isBorder ? 0 : 255;
      buf[idx] = c;
      buf[idx + 1] = c;
      buf[idx + 2] = c;
      buf[idx + 3] = 255;
    }
  }

  const mask = computeMagicWandMask(buf, w, h, 2, 2, 10, 0);
  assert.ok(mask !== null);
  let count = 0;
  for (let i = 0; i < mask.length; i++) count += mask[i];
  assert.equal(count, 9);
  assert.equal(mask[0], 0);
  assert.equal(mask[2 * w + 2], 1);

  const expandedMask = computeMagicWandMask(buf, w, h, 2, 2, 10, 1);
  assert.ok(expandedMask !== null);
  let expandedCount = 0;
  for (let i = 0; i < expandedMask.length; i++) expandedCount += expandedMask[i];
  assert.ok(expandedCount > 9);
});

test('getToolDefaultBrushPatch returns calibrated defaults per tool and null for non-stroke tools', () => {
  const mech = getToolDefaultBrushPatch('mechpencil');
  const pencil = getToolDefaultBrushPatch('pencil');
  const gpen = getToolDefaultBrushPatch('gpen');
  const eraser = getToolDefaultBrushPatch('eraser');
  const millipen = getToolDefaultBrushPatch('millipen');
  const pan = getToolDefaultBrushPatch('pan');

  assert.ok(mech && pencil && gpen && eraser && millipen);
  assert.ok((mech.size ?? 0) < (gpen.size ?? 0));
  assert.ok((eraser.size ?? 0) > (pencil.size ?? 0));
  assert.equal(gpen.taperEnabled, true);
  assert.equal(millipen.pressureEnabled, false);
  assert.equal(eraser.opacity, 1);
  assert.equal(pan, null);
});


