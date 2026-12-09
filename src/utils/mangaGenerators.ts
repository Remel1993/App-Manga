import type { ColorFilterMode, PanelLayoutId, ScreentoneKind, SpeedLineMode } from '../types/studio';

export interface PanelRect {
  x: number;
  y: number;
  width: number;
  height: number;
  polygon?: Array<{ x: number; y: number }>;
}

/**
 * Generates manga page panel coordinates inside canvas dimensions with consistent margin & gutter.
 */
export function generateMangaPanels(
  layoutId: PanelLayoutId,
  canvasWidth: number,
  canvasHeight: number,
  margin = 28,
  gutter = 14
): PanelRect[] {
  const innerW = Math.max(40, canvasWidth - margin * 2);
  const innerH = Math.max(40, canvasHeight - margin * 2);
  const x0 = margin;
  const y0 = margin;

  switch (layoutId) {
    case 'single':
      return [{ x: x0, y: y0, width: innerW, height: innerH }];

    case '2h': {
      const h = (innerH - gutter) / 2;
      return [
        { x: x0, y: y0, width: innerW, height: h },
        { x: x0, y: y0 + h + gutter, width: innerW, height: h },
      ];
    }

    case '2v': {
      const w = (innerW - gutter) / 2;
      return [
        { x: x0, y: y0, width: w, height: innerH },
        { x: x0 + w + gutter, y: y0, width: w, height: innerH },
      ];
    }

    case '2x2': {
      const w = (innerW - gutter) / 2;
      const h = (innerH - gutter) / 2;
      return [
        { x: x0, y: y0, width: w, height: h },
        { x: x0 + w + gutter, y: y0, width: w, height: h },
        { x: x0, y: y0 + h + gutter, width: w, height: h },
        { x: x0 + w + gutter, y: y0 + h + gutter, width: w, height: h },
      ];
    }

    case '3dynamic': {
      const topH = innerH * 0.44;
      const botH = innerH - topH - gutter;
      const leftW = innerW * 0.56;
      const rightW = innerW - leftW - gutter;
      return [
        { x: x0, y: y0, width: innerW, height: topH },
        { x: x0, y: y0 + topH + gutter, width: leftW, height: botH },
        { x: x0 + leftW + gutter, y: y0 + topH + gutter, width: rightW, height: botH },
      ];
    }

    case '4koma': {
      const h = (innerH - gutter * 3) / 4;
      return [0, 1, 2, 3].map((idx) => ({
        x: x0,
        y: y0 + idx * (h + gutter),
        width: innerW,
        height: h,
      }));
    }

    case '5classic': {
      const r1H = innerH * 0.31;
      const r2H = innerH * 0.36;
      const r3H = innerH - r1H - r2H - gutter * 2;
      const wHalf = (innerW - gutter) / 2;
      const wLeft = innerW * 0.62;
      const wRight = innerW - wLeft - gutter;
      const r2Y = y0 + r1H + gutter;
      const r3Y = r2Y + r2H + gutter;
      return [
        { x: x0, y: y0, width: wHalf, height: r1H },
        { x: x0 + wHalf + gutter, y: y0, width: wHalf, height: r1H },
        { x: x0, y: r2Y, width: innerW, height: r2H },
        { x: x0, y: r3Y, width: wLeft, height: r3H },
        { x: x0 + wLeft + gutter, y: r3Y, width: wRight, height: r3H },
      ];
    }

    case '2x3': {
      const w = (innerW - gutter) / 2;
      const h = (innerH - gutter * 2) / 3;
      const rects: PanelRect[] = [];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 2; c++) {
          rects.push({
            x: x0 + c * (w + gutter),
            y: y0 + r * (h + gutter),
            width: w,
            height: h,
          });
        }
      }
      return rects;
    }

    case 'shonen': {
      const r1H = innerH * 0.3;
      const r2H = innerH * 0.36;
      const r3H = innerH - r1H - r2H - gutter * 2;
      const r1Y = y0;
      const r2Y = y0 + r1H + gutter;
      const r3Y = r2Y + r2H + gutter;
      const splitTop = x0 + innerW * 0.48;
      const slant = 28;
      const w3 = (innerW - gutter) / 2;

      return [
        {
          x: x0,
          y: r1Y,
          width: splitTop - x0,
          height: r1H,
          polygon: [
            { x: x0, y: r1Y },
            { x: splitTop + slant, y: r1Y },
            { x: splitTop - slant, y: r1Y + r1H },
            { x: x0, y: r1Y + r1H },
          ],
        },
        {
          x: splitTop + gutter,
          y: r1Y,
          width: x0 + innerW - splitTop,
          height: r1H,
          polygon: [
            { x: splitTop + slant + gutter, y: r1Y },
            { x: x0 + innerW, y: r1Y },
            { x: x0 + innerW, y: r1Y + r1H },
            { x: splitTop - slant + gutter, y: r1Y + r1H },
          ],
        },
        { x: x0, y: r2Y, width: innerW, height: r2H },
        { x: x0, y: r3Y, width: w3, height: r3H },
        { x: x0 + w3 + gutter, y: r3Y, width: w3, height: r3H },
      ];
    }

    case 'splash': {
      // Large dominant impact panel + 2 small reaction inset panels at bottom
      const mainH = innerH * 0.72;
      const botH = innerH - mainH - gutter;
      const wLeft = innerW * 0.52;
      const wRight = innerW - wLeft - gutter;
      return [
        { x: x0, y: y0, width: innerW, height: mainH },
        { x: x0, y: y0 + mainH + gutter, width: wLeft, height: botH },
        { x: x0 + wLeft + gutter, y: y0 + mainH + gutter, width: wRight, height: botH },
      ];
    }

    case 'webtoon': {
      const h1 = innerH * 0.28;
      const h2 = innerH * 0.36;
      const h3 = innerH - h1 - h2 - gutter * 4;
      const inset = innerW * 0.08;
      return [
        { x: x0, y: y0, width: innerW, height: h1 },
        { x: x0 + inset, y: y0 + h1 + gutter * 2, width: innerW - inset * 2, height: h2 },
        { x: x0, y: y0 + h1 + h2 + gutter * 4, width: innerW, height: h3 },
      ];
    }
  }
}

export interface RadialLineSegment {
  x1: number; // tip (or start)
  y1: number;
  x2: number; // wide base (or end)
  y2: number;
  thickness: number;
  tapered?: boolean;
}

/**
 * Generates deterministic radial focus lines (líneas de enfoque) converging toward (cx, cy).
 * By default produces tapered manga spikes (wide at the outer rim, sharp tip pointing inward).
 */
export function generateFocusLines(
  cx: number,
  cy: number,
  canvasWidth: number,
  canvasHeight: number,
  count: number,
  innerRadius: number,
  tapered = true
): RadialLineSegment[] {
  const safeCount = Math.max(12, Math.min(240, Math.round(count)));
  const maxR = Math.hypot(canvasWidth, canvasHeight) * 1.1;
  const lines: RadialLineSegment[] = [];

  for (let i = 0; i < safeCount; i++) {
    const baseAngle = (i * 2 * Math.PI) / safeCount;
    const hash = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    const frac = hash - Math.floor(hash);
    const jitterAngle = baseAngle + (frac - 0.5) * (Math.PI / safeCount);
    const rStart = innerRadius * (0.85 + frac * 0.45);
    const thickness = tapered ? 2.5 + frac * 7.5 : 1 + frac * 3.2;

    lines.push({
      x1: cx + Math.cos(jitterAngle) * rStart,
      y1: cy + Math.sin(jitterAngle) * rStart,
      x2: cx + Math.cos(jitterAngle) * maxR,
      y2: cy + Math.sin(jitterAngle) * maxR,
      thickness,
      tapered,
    });
  }

  return lines;
}

export interface SpeedLineOptions {
  mode?: SpeedLineMode;
  gapPercent?: number; // 10..75
  tapered?: boolean;
}

/**
 * Generates speed/motion lines (líneas de velocidad) supporting:
 * - 'both-sides': lines rushing inward from BOTH opposing sides framing an open center corridor
 * - 'one-side': directional burst rushing from one edge toward the opposite side
 * - 'radial-burst': 360-degree action lines framing the center of the target box
 * - 'full': full parallel lines across the box
 */
export function generateSpeedLines(
  x: number,
  y: number,
  width: number,
  height: number,
  angleDeg: number,
  density = 36,
  options: SpeedLineOptions = {}
): RadialLineSegment[] {
  const mode = options.mode ?? 'full';
  const gapRatio = Math.max(0.08, Math.min(0.75, (options.gapPercent ?? 34) / 100));
  const tapered = options.tapered ?? false;

  const cx = x + width / 2;
  const cy = y + height / 2;
  const count = Math.max(8, Math.min(180, Math.round(density)));

  if (mode === 'radial-burst') {
    const innerR = Math.min(width, height) * (gapRatio * 0.72);
    const outerR = Math.hypot(width, height) * 0.65;
    const lines: RadialLineSegment[] = [];
    for (let i = 0; i < count; i++) {
      const baseAngle = (i * 2 * Math.PI) / count;
      const hash = Math.sin(i * 19.37 + 43.11) * 32145.67;
      const frac = hash - Math.floor(hash);
      const theta = baseAngle + (frac - 0.5) * (Math.PI / count);
      const rTip = innerR * (0.82 + frac * 0.45);
      lines.push({
        x1: cx + Math.cos(theta) * rTip,
        y1: cy + Math.sin(theta) * rTip,
        x2: cx + Math.cos(theta) * outerR,
        y2: cy + Math.sin(theta) * outerR,
        thickness: tapered ? 2.2 + frac * 6.5 : 1 + frac * 2.8,
        tapered,
      });
    }
    return lines;
  }

  const rad = (angleDeg * Math.PI) / 180;
  const dirX = Math.cos(rad);
  const dirY = Math.sin(rad);
  const perpX = -dirY;
  const perpY = dirX;

  // Compute tight projection bounds of the rectangle along dir and perp
  const halfAlong = (Math.abs(width * dirX) + Math.abs(height * dirY)) / 2;
  const spanPerp = Math.abs(width * perpX) + Math.abs(height * perpY);
  const spanFull = Math.hypot(width, height);
  const lines: RadialLineSegment[] = [];

  if (mode === 'both-sides') {
    const halfCount = Math.max(4, Math.round(count / 2));
    for (let i = 0; i < halfCount; i++) {
      const t = (i / (halfCount - 1 || 1)) - 0.5;
      const offset = t * spanPerp;
      const hashA = Math.sin(i * 41.23 + 19.7) * 12345.67;
      const fracA = hashA - Math.floor(hashA);
      const hashB = Math.sin(i * 73.91 + 51.3) * 54321.19;
      const fracB = hashB - Math.floor(hashB);

      // Side A: from -halfAlong inward toward -gap
      const outerA = halfAlong * 1.05;
      const tipA = halfAlong * gapRatio * (0.65 + fracA * 0.6);
      const pxA = cx + perpX * offset;
      const pyA = cy + perpY * offset;
      lines.push({
        x1: pxA - dirX * tipA,
        y1: pyA - dirY * tipA,
        x2: pxA - dirX * outerA,
        y2: pyA - dirY * outerA,
        thickness: tapered ? 2.2 + fracA * 6.5 : 1 + fracA * 2.8,
        tapered,
      });

      // Side B: from +halfAlong inward toward +gap
      const outerB = halfAlong * 1.05;
      const tipB = halfAlong * gapRatio * (0.65 + fracB * 0.6);
      lines.push({
        x1: pxA + dirX * tipB,
        y1: pyA + dirY * tipB,
        x2: pxA + dirX * outerB,
        y2: pyA + dirY * outerB,
        thickness: tapered ? 2.2 + fracB * 6.5 : 1 + fracB * 2.8,
        tapered,
      });
    }
    return lines;
  }

  if (mode === 'one-side') {
    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1 || 1)) - 0.5;
      const offset = t * spanPerp;
      const hash = Math.sin(i * 41.23 + 19.7) * 12345.67;
      const frac = hash - Math.floor(hash);

      const startEdge = -halfAlong * 1.05;
      const reach = halfAlong * (0.25 + frac * 1.45);
      const px = cx + perpX * offset;
      const py = cy + perpY * offset;
      lines.push({
        // Tip points along +dirX/+dirY from the starting edge
        x1: px + dirX * reach,
        y1: py + dirY * reach,
        x2: px + dirX * startEdge,
        y2: py + dirY * startEdge,
        thickness: tapered ? 2 + frac * 6 : 1 + frac * 2.6,
        tapered,
      });
    }
    return lines;
  }

  // 'full' parallel coverage
  for (let i = 0; i < count; i++) {
    const t = (i / (count - 1 || 1)) - 0.5;
    const offset = t * spanFull;
    const hash = Math.sin(i * 41.23 + 19.7) * 12345.67;
    const frac = hash - Math.floor(hash);

    const len = spanFull * (0.45 + frac * 0.55);
    const shift = (frac - 0.5) * spanFull * 0.35;
    const px = cx + perpX * offset + dirX * shift;
    const py = cy + perpY * offset + dirY * shift;

    lines.push({
      x1: px - dirX * (len / 2),
      y1: py - dirY * (len / 2),
      x2: px + dirX * (len / 2),
      y2: py + dirY * (len / 2),
      thickness: tapered ? 1.8 + frac * 4.5 : 0.8 + frac * 2.4,
      tapered,
    });
  }

  return lines;
}

/**
 * Creates a tileable CanvasPattern for manga screentones.
 */
export function createScreentoneCanvasPattern(
  ctx: CanvasRenderingContext2D,
  color: string,
  kind: ScreentoneKind,
  densityRaw: number,
  angleDeg: number
): CanvasPattern | string {
  const density = Math.max(4, Math.round(densityRaw));
  const patCanvas = document.createElement('canvas');

  if (kind === 'dots') {
    patCanvas.width = density;
    patCanvas.height = density;
    const pctx = patCanvas.getContext('2d')!;
    pctx.fillStyle = color;
    pctx.beginPath();
    pctx.arc(density / 2, density / 2, Math.max(1.1, density * 0.26), 0, Math.PI * 2);
    pctx.fill();
  } else if (kind === 'lines') {
    patCanvas.width = density;
    patCanvas.height = density;
    const pctx = patCanvas.getContext('2d')!;
    pctx.strokeStyle = color;
    pctx.lineWidth = Math.max(1, density * 0.24);
    pctx.beginPath();
    pctx.moveTo(0, density / 2);
    pctx.lineTo(density, density / 2);
    pctx.stroke();
  } else if (kind === 'crosshatch') {
    const sz = Math.max(8, density * 1.4);
    patCanvas.width = sz;
    patCanvas.height = sz;
    const pctx = patCanvas.getContext('2d')!;
    pctx.strokeStyle = color;
    pctx.lineWidth = Math.max(1, sz * 0.14);
    pctx.beginPath();
    pctx.moveTo(0, 0);
    pctx.lineTo(sz, sz);
    pctx.moveTo(sz, 0);
    pctx.lineTo(0, sz);
    pctx.stroke();
  } else if (kind === 'noise') {
    const sz = Math.max(24, density * 3);
    patCanvas.width = sz;
    patCanvas.height = sz;
    const pctx = patCanvas.getContext('2d')!;
    pctx.fillStyle = color;
    const count = Math.max(18, Math.round((sz * sz) / (density * density * 0.6)));
    for (let i = 0; i < count; i++) {
      const hx = Math.sin(i * 17.13 + 3.7) * 43758.5453;
      const hy = Math.sin(i * 91.7 + 11.3) * 24634.6345;
      const fx = hx - Math.floor(hx);
      const fy = hy - Math.floor(hy);
      pctx.fillRect(fx * sz, fy * sz, Math.max(1.2, density * 0.18), Math.max(1.2, density * 0.18));
    }
  } else {
    const gradHeight = 140;
    patCanvas.width = density;
    patCanvas.height = gradHeight;
    const pctx = patCanvas.getContext('2d')!;
    pctx.fillStyle = color;
    for (let y = density / 2; y < gradHeight; y += density) {
      const t = 1 - y / gradHeight;
      const r = Math.max(0.4, density * 0.42 * t);
      pctx.beginPath();
      pctx.arc(density / 2, y, r, 0, Math.PI * 2);
      pctx.fill();
    }
  }

  const pattern = ctx.createPattern(patCanvas, 'repeat');
  if (pattern && angleDeg !== 0 && typeof DOMMatrix !== 'undefined') {
    pattern.setTransform(new DOMMatrix().rotate(angleDeg));
  }
  return pattern ?? color;
}

/**
 * Applies grayscale or strict B&W manga thresholding to an RGBA pixel buffer in place.
 */
export function applyColorFilterToPixels(
  data: Uint8ClampedArray,
  mode: ColorFilterMode,
  bwThreshold = 138
): void {
  if (mode === 'color') return;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const val = mode === 'bw' ? (lum >= bwThreshold ? 255 : 0) : Math.round(lum);
    data[i] = val;
    data[i + 1] = val;
    data[i + 2] = val;
  }
}
