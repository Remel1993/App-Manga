import type { BrushSettings, GuideType, Point, ToolId } from '../types/studio';

/**
 * Converts a viewport client coordinate into canvas space, accounting for
 * pan offset, zoom scale, canvas rotation, and optional horizontal canvas flip.
 */
export function screenToCanvas(
  clientX: number,
  clientY: number,
  viewportRect: { left: number; top: number; width: number; height: number },
  canvasSize: { width: number; height: number },
  view: { panX: number; panY: number; zoom: number; rotationDeg: number; flippedH?: boolean }
): { x: number; y: number } {
  const cx = viewportRect.left + viewportRect.width / 2 + view.panX;
  const cy = viewportRect.top + viewportRect.height / 2 + view.panY;

  const dx = clientX - cx;
  const dy = clientY - cy;

  const rad = (-view.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const rx = dx * cos - dy * sin;
  const ry = dx * sin + dy * cos;

  const unflippedX = view.flippedH ? -rx : rx;
  const x = unflippedX / view.zoom + canvasSize.width / 2;
  const y = ry / view.zoom + canvasSize.height / 2;

  return { x, y };
}

/**
 * Smooths a new pointer sample against the previous point using exponential
 * moving average controlled by smoothing factor [0..1].
 */
export function smoothPoint(
  prev: Point | null,
  next: Point,
  smoothing: number
): Point {
  if (!prev || smoothing <= 0) {
    return next;
  }
  const clamped = Math.max(0, Math.min(1, smoothing));
  const alpha = 1 - clamped * 0.86;
  return {
    x: prev.x + (next.x - prev.x) * alpha,
    y: prev.y + (next.y - prev.y) * alpha,
    pressure: prev.pressure + (next.pressure - prev.pressure) * alpha,
    tiltX: next.tiltX,
    tiltY: next.tiltY,
  };
}

/**
 * Lazy-Nezumi style rope stabilizer: the brush nib only moves once the pointer
 * pulls beyond `ropeRadius` pixels from the current nib position.
 */
export function stabilizeRopePoint(
  anchor: Point | null,
  target: Point,
  ropeRadius: number
): Point {
  if (!anchor || ropeRadius <= 0) return target;
  const dx = target.x - anchor.x;
  const dy = target.y - anchor.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= ropeRadius) {
    return { ...anchor, pressure: target.pressure, tiltX: target.tiltX, tiltY: target.tiltY };
  }
  const pull = dist - ropeRadius;
  const ratio = pull / dist;
  return {
    x: anchor.x + dx * ratio,
    y: anchor.y + dy * ratio,
    pressure: target.pressure,
    tiltX: target.tiltX,
    tiltY: target.tiltY,
  };
}

/**
 * Computes effective stroke width based on tool type, base size, stylus pressure, and tilt.
 */
export function computeStrokeWidth(
  tool: ToolId,
  baseSize: number,
  pressure: number,
  pressureEnabled: boolean,
  tiltX = 0,
  tiltY = 0,
  pressureGamma = 1
): number {
  const rawP = pressureEnabled ? Math.max(0.08, Math.min(1, pressure)) : 0.65;
  const gamma = Math.max(0.4, Math.min(2.2, pressureGamma));
  const p = pressureEnabled ? Math.pow(rawP, gamma) : rawP;
  const tiltMag = Math.min(1, Math.hypot(tiltX, tiltY) / 60);

  switch (tool) {
    case 'gpen':
      return Math.max(0.75, baseSize * Math.pow(p, 1.55) * 1.35);
    case 'marupen':
      return Math.max(0.5, baseSize * 0.45 * (0.4 + p * 0.85));
    case 'kabura':
      return Math.max(1, baseSize * (0.75 + p * 0.35));
    case 'schoolpen':
      return Math.max(0.65, baseSize * 0.72 * (0.45 + Math.pow(p, 1.2) * 0.75));
    case 'fudepen':
      return Math.max(0.8, baseSize * Math.pow(p, 1.75) * 1.95);
    case 'millipen':
      return Math.max(0.8, baseSize * 0.68);
    case 'whiteink':
      return Math.max(0.8, baseSize * (0.45 + p * 0.85));
    case 'bluepencil':
      return Math.max(0.95, baseSize * (0.52 + p * 0.48) * (1 + tiltMag * 1.1));
    case 'mechpencil':
      // 0.5mm mechanical pencil keeps a narrow uniform polymer lead even with tilt or heavy pressure
      return Math.max(0.65, baseSize * 0.38 * (0.78 + p * 0.28));
    case 'calligraphy':
      return Math.max(1.2, baseSize * (0.5 + p * 0.8) * (1 + tiltMag * 0.45));
    case 'watercolor':
      return Math.max(2, baseSize * (0.65 + p * 0.75));
    case 'marker':
      return Math.max(2, baseSize * (0.85 + p * 0.3));
    case 'airbrush':
      return Math.max(4, baseSize * (0.8 + p * 0.9));
    case 'pencil':
      return Math.max(0.9, baseSize * (0.48 + p * 0.56) * (1 + tiltMag * 1.15));
    case 'smudge':
      return Math.max(4, baseSize * (0.65 + p * 0.65));
    case 'brush':
    case 'eraser':
      return Math.max(1, baseSize * (0.35 + p * 0.85));
    default:
      return Math.max(1, baseSize);
  }
}

/**
 * Computes stroke opacity multiplier for pressure-sensitive tools.
 */
export function computeStrokeOpacity(
  tool: ToolId,
  baseOpacity: number,
  pressure: number,
  pressureEnabled: boolean
): number {
  const clampedBase = Math.max(0.02, Math.min(1, baseOpacity));
  if (!pressureEnabled) return clampedBase;
  const p = Math.max(0.1, Math.min(1, pressure));
  if (tool === 'pencil') return clampedBase * (0.38 + p * 0.62);
  if (tool === 'bluepencil') return clampedBase * (0.32 + p * 0.52);
  if (tool === 'mechpencil') return clampedBase * (0.58 + p * 0.42);
  if (tool === 'watercolor') return clampedBase * (0.28 + p * 0.45);
  if (tool === 'marker') return clampedBase * 0.68;
  if (tool === 'airbrush') return clampedBase * (0.18 + p * 0.42);
  if (tool === 'brush') return clampedBase * (0.65 + p * 0.35);
  return clampedBase;
}

/**
 * Computes start/end stroke taper ("colitas") width multiplier [0.06..1]
 * along a stroke of length `totalLengthPx` at arc distance `distPx`.
 */
export function computeTaperMultiplier(
  distPx: number,
  totalLengthPx: number,
  taperStartPct: number,
  taperEndPct: number
): number {
  if (totalLengthPx <= 2) return 1;
  const maxStartLen = Math.min(
    totalLengthPx * 0.45,
    (Math.max(0, Math.min(100, taperStartPct)) / 100) * 110
  );
  const maxEndLen = Math.min(
    totalLengthPx * 0.45,
    (Math.max(0, Math.min(100, taperEndPct)) / 100) * 140
  );

  let m = 1;
  if (maxStartLen > 1 && distPx < maxStartLen) {
    const t = Math.max(0, distPx / maxStartLen);
    m = Math.min(m, 0.08 + 0.92 * Math.sin((t * Math.PI) / 2));
  }
  const distFromEnd = totalLengthPx - distPx;
  if (maxEndLen > 1 && distFromEnd < maxEndLen) {
    const t = Math.max(0, distFromEnd / maxEndLen);
    m = Math.min(m, 0.06 + 0.94 * (t * t * (3 - 2 * t)));
  }
  return Math.max(0.06, Math.min(1, m));
}

/**
 * Computes mirrored/rotated stroke pairs for Symmetry Ruler modes.
 */
export function computeSymmetryPoints(
  pt: Point,
  canvasWidth: number,
  canvasHeight: number,
  guideType: GuideType,
  radialAxes = 6,
  center?: { x: number; y: number }
): Point[] {
  const cx = center?.x ?? canvasWidth / 2;
  const cy = center?.y ?? canvasHeight / 2;

  if (guideType === 'symmetry-v') {
    return [pt, { ...pt, x: 2 * cx - pt.x }];
  }
  if (guideType === 'symmetry-h') {
    return [pt, { ...pt, y: 2 * cy - pt.y }];
  }
  if (guideType === 'symmetry-quad') {
    return [
      pt,
      { ...pt, x: 2 * cx - pt.x },
      { ...pt, y: 2 * cy - pt.y },
      { ...pt, x: 2 * cx - pt.x, y: 2 * cy - pt.y },
    ];
  }
  if (guideType === 'symmetry-radial') {
    const axes = Math.max(3, Math.min(16, Math.round(radialAxes)));
    const dx = pt.x - cx;
    const dy = pt.y - cy;
    const out: Point[] = [];
    for (let i = 0; i < axes; i++) {
      const theta = (i * 2 * Math.PI) / axes;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      out.push({
        ...pt,
        x: cx + dx * cos - dy * sin,
        y: cy + dx * sin + dy * cos,
      });
    }
    return out;
  }
  return [pt];
}

/**
 * Generates regular polygon vertices centered at (cx, cy) with given radius and rotation offset.
 */
export function generatePolygonVertices(
  cx: number,
  cy: number,
  radius: number,
  sides: number,
  startAngleRad = -Math.PI / 2
): Array<{ x: number; y: number }> {
  const count = Math.max(3, Math.min(24, Math.round(sides)));
  const r = Math.max(0, radius);
  const vertices: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < count; i++) {
    const angle = startAngleRad + (i * 2 * Math.PI) / count;
    vertices.push({
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    });
  }
  return vertices;
}

/**
 * Ray-casting point-in-polygon check for Lasso selection operations.
 */
export function isPointInPolygon(
  x: number,
  y: number,
  polygon: Array<{ x: number; y: number }>
): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Snaps a point along a ruler angle passing through an anchor point.
 */
export function snapPointToAngle(
  anchor: { x: number; y: number },
  target: { x: number; y: number },
  angleDeg: number
): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  const ux = Math.cos(rad);
  const uy = Math.sin(rad);
  const dx = target.x - anchor.x;
  const dy = target.y - anchor.y;
  const proj = dx * ux + dy * uy;
  return {
    x: anchor.x + proj * ux,
    y: anchor.y + proj * uy,
  };
}

/**
 * Snaps a stroke point onto the ray connecting a vanishing point and stroke anchor.
 */
export function snapPointToVanishingPoint(
  anchor: { x: number; y: number },
  target: { x: number; y: number },
  vp: { x: number; y: number }
): { x: number; y: number } {
  const vx = anchor.x - vp.x;
  const vy = anchor.y - vp.y;
  const len = Math.hypot(vx, vy);
  if (len < 1e-3) return target;
  const ux = vx / len;
  const uy = vy / len;
  const dx = target.x - anchor.x;
  const dy = target.y - anchor.y;
  const proj = dx * ux + dy * uy;
  return {
    x: anchor.x + proj * ux,
    y: anchor.y + proj * uy,
  };
}

export function hexToRgba(hex: string, alpha = 255): [number, number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [r || 0, g || 0, b || 0, alpha];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return [r || 0, g || 0, b || 0, alpha];
  }
  return [0, 0, 0, alpha];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

/**
 * Composites a source RGBA pixel onto an ImageData buffer at byte offset `i`
 * using Porter-Duff source-over blending (respecting optional alphaLock).
 */
export function blendRgbaPixelSourceOver(
  data: Uint8ClampedArray,
  i: number,
  sr: number,
  sg: number,
  sb: number,
  saByte: number,
  alphaLock = false
): void {
  if (alphaLock && data[i + 3] === 0) return;
  const sa = Math.max(0, Math.min(1, saByte / 255));
  if (sa <= 0) return;
  if (sa >= 0.999 && !alphaLock) {
    data[i] = sr;
    data[i + 1] = sg;
    data[i + 2] = sb;
    data[i + 3] = 255;
    return;
  }
  const da = data[i + 3] / 255;
  const outA = sa + da * (1 - sa);
  if (outA <= 0) return;
  data[i] = Math.round((sr * sa + data[i] * da * (1 - sa)) / outA);
  data[i + 1] = Math.round((sg * sa + data[i + 1] * da * (1 - sa)) / outA);
  data[i + 2] = Math.round((sb * sa + data[i + 2] * da * (1 - sa)) / outA);
  if (!alphaLock) {
    data[i + 3] = Math.round(outA * 255);
  }
}

/**
 * Scanline flood fill operating directly on a flat RGBA Uint8ClampedArray pixel buffer.
 * Supports optional anti-halo mask expansion (`expandPx` = 0..3).
 */
export function floodFillPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  startX: number,
  startY: number,
  fillRgba: [number, number, number, number],
  tolerance = 24,
  expandPx = 0
): number {
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return 0;

  const startIdx = (sy * width + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  const [fr, fg, fb, fa] = fillRgba;
  if (sr === fr && sg === fg && sb === fb && sa === fa) {
    return 0;
  }

  const maxDist = Math.max(0, tolerance) * 4;
  const visited = new Uint8Array(width * height);
  const stack: number[] = [sx, sy];
  let filled = 0;

  const matches = (pixelOffset: number): boolean => {
    const idx = pixelOffset * 4;
    const dist =
      Math.abs(data[idx] - sr) +
      Math.abs(data[idx + 1] - sg) +
      Math.abs(data[idx + 2] - sb) +
      Math.abs(data[idx + 3] - sa);
    return dist <= maxDist;
  };

  while (stack.length > 0) {
    const y = stack.pop()!;
    const x = stack.pop()!;

    let lx = x;
    while (lx >= 0 && !visited[y * width + lx] && matches(y * width + lx)) {
      lx--;
    }
    lx++;

    let spanAbove = false;
    let spanBelow = false;

    while (lx < width && !visited[y * width + lx] && matches(y * width + lx)) {
      const pOffset = y * width + lx;
      visited[pOffset] = 1;
      const idx = pOffset * 4;
      data[idx] = fr;
      data[idx + 1] = fg;
      data[idx + 2] = fb;
      data[idx + 3] = fa;
      filled++;

      if (y > 0) {
        const upOffset = (y - 1) * width + lx;
        const upMatches = !visited[upOffset] && matches(upOffset);
        if (!spanAbove && upMatches) {
          stack.push(lx, y - 1);
          spanAbove = true;
        } else if (spanAbove && !upMatches) {
          spanAbove = false;
        }
      }

      if (y < height - 1) {
        const downOffset = (y + 1) * width + lx;
        const downMatches = !visited[downOffset] && matches(downOffset);
        if (!spanBelow && downMatches) {
          stack.push(lx, y + 1);
          spanBelow = true;
        } else if (spanBelow && !downMatches) {
          spanBelow = false;
        }
      }

      lx++;
    }
  }

  // Optional 1-3px anti-halo dilation into adjacent edges
  const rounds = Math.max(0, Math.min(3, Math.round(expandPx)));
  if (rounds > 0 && filled > 0) {
    let frontier = visited;
    for (let r = 0; r < rounds; r++) {
      const nextFrontier = new Uint8Array(frontier);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const p = y * width + x;
          if (!frontier[p]) continue;
          const neighbors = [
            x > 0 ? p - 1 : -1,
            x < width - 1 ? p + 1 : -1,
            y > 0 ? p - width : -1,
            y < height - 1 ? p + width : -1,
          ];
          for (const nb of neighbors) {
            if (nb >= 0 && !nextFrontier[nb]) {
              nextFrontier[nb] = 1;
              const idx = nb * 4;
              data[idx] = fr;
              data[idx + 1] = fg;
              data[idx + 2] = fb;
              data[idx + 3] = fa;
              filled++;
            }
          }
        }
      }
      frontier = nextFrontier;
    }
  }

  return filled;
}

/**
 * Quantizes an RGBA pixel buffer into top N distinct dominant hex colors.
 */
export function extractDominantColors(data: Uint8ClampedArray, maxColors = 6): string[] {
  const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
  const step = Math.max(4, Math.floor(data.length / 4 / 2000) * 4);

  for (let i = 0; i < data.length; i += step) {
    if (data[i + 3] < 128) continue;
    const qr = Math.round(data[i] / 32) * 32;
    const qg = Math.round(data[i + 1] / 32) * 32;
    const qb = Math.round(data[i + 2] / 32) * 32;
    const key = `${qr},${qg},${qb}`;
    const entry = buckets.get(key);
    if (entry) {
      entry.r += data[i];
      entry.g += data[i + 1];
      entry.b += data[i + 2];
      entry.count += 1;
    } else {
      buckets.set(key, { r: data[i], g: data[i + 1], b: data[i + 2], count: 1 });
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, maxColors)
    .map((b) => rgbToHex(b.r / b.count, b.g / b.count, b.b / b.count));
}

/**
 * Computes a binary Uint8Array selection mask (1 = selected) for a contiguous
 * color-similar region starting at (startX, startY), with optional dilation.
 */
export function computeMagicWandMask(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  startX: number,
  startY: number,
  tolerance = 28,
  expandPx = 0
): Uint8Array | null {
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return null;

  const startIdx = (sy * width + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  const maxDist = Math.max(0, tolerance) * 4;
  const visited = new Uint8Array(width * height);
  const stack: number[] = [sx, sy];
  let count = 0;

  const matches = (pixelOffset: number): boolean => {
    const idx = pixelOffset * 4;
    const dist =
      Math.abs(data[idx] - sr) +
      Math.abs(data[idx + 1] - sg) +
      Math.abs(data[idx + 2] - sb) +
      Math.abs(data[idx + 3] - sa);
    return dist <= maxDist;
  };

  while (stack.length > 0) {
    const y = stack.pop()!;
    const x = stack.pop()!;
    let lx = x;
    while (lx >= 0 && !visited[y * width + lx] && matches(y * width + lx)) {
      lx--;
    }
    lx++;

    let spanAbove = false;
    let spanBelow = false;
    while (lx < width && !visited[y * width + lx] && matches(y * width + lx)) {
      const pOffset = y * width + lx;
      visited[pOffset] = 1;
      count++;

      if (y > 0) {
        const upOffset = (y - 1) * width + lx;
        const upMatches = !visited[upOffset] && matches(upOffset);
        if (!spanAbove && upMatches) {
          stack.push(lx, y - 1);
          spanAbove = true;
        } else if (spanAbove && !upMatches) {
          spanAbove = false;
        }
      }
      if (y < height - 1) {
        const downOffset = (y + 1) * width + lx;
        const downMatches = !visited[downOffset] && matches(downOffset);
        if (!spanBelow && downMatches) {
          stack.push(lx, y + 1);
          spanBelow = true;
        } else if (spanBelow && !downMatches) {
          spanBelow = false;
        }
      }
      lx++;
    }
  }

  if (count === 0) return null;

  const rounds = Math.max(0, Math.min(3, Math.round(expandPx)));
  if (rounds === 0) return visited;

  let frontier = visited;
  for (let r = 0; r < rounds; r++) {
    const nextFrontier = new Uint8Array(frontier);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        if (!frontier[p]) continue;
        if (x > 0) nextFrontier[p - 1] = 1;
        if (x < width - 1) nextFrontier[p + 1] = 1;
        if (y > 0) nextFrontier[p - width] = 1;
        if (y < height - 1) nextFrontier[p + width] = 1;
      }
    }
    frontier = nextFrontier;
  }
  return frontier;
}

export const TOOL_DEFAULT_BRUSH_PRESETS: Partial<Record<ToolId, Partial<BrushSettings>>> = {
  pencil: {
    size: 6,
    opacity: 0.92,
    pressureEnabled: true,
    pressureGamma: 1.0,
    taperEnabled: false,
    strokePattern: 'solid',
  },
  bluepencil: {
    size: 7,
    opacity: 0.85,
    pressureEnabled: true,
    pressureGamma: 1.0,
    taperEnabled: false,
    strokePattern: 'solid',
  },
  mechpencil: {
    size: 5,
    opacity: 0.95,
    pressureEnabled: true,
    pressureGamma: 0.95,
    taperEnabled: false,
    strokePattern: 'solid',
  },
  gpen: {
    size: 8,
    opacity: 1,
    pressureEnabled: true,
    pressureGamma: 1.0,
    taperEnabled: true,
    taperStart: 20,
    taperEnd: 72,
    strokePattern: 'solid',
  },
  marupen: {
    size: 6,
    opacity: 1,
    pressureEnabled: true,
    pressureGamma: 1.05,
    taperEnabled: true,
    taperStart: 20,
    taperEnd: 75,
    strokePattern: 'solid',
  },
  kabura: {
    size: 7,
    opacity: 1,
    pressureEnabled: true,
    pressureGamma: 1.0,
    taperEnabled: true,
    taperStart: 12,
    taperEnd: 50,
    strokePattern: 'solid',
  },
  schoolpen: {
    size: 7,
    opacity: 1,
    pressureEnabled: true,
    pressureGamma: 1.0,
    taperEnabled: true,
    taperStart: 15,
    taperEnd: 60,
    strokePattern: 'solid',
  },
  fudepen: {
    size: 14,
    opacity: 1,
    pressureEnabled: true,
    pressureGamma: 1.1,
    taperEnabled: true,
    taperStart: 24,
    taperEnd: 85,
    strokePattern: 'solid',
  },
  millipen: {
    size: 5,
    opacity: 1,
    pressureEnabled: false,
    pressureGamma: 1.0,
    taperEnabled: false,
    strokePattern: 'solid',
  },
  whiteink: {
    size: 10,
    opacity: 1,
    pressureEnabled: true,
    pressureGamma: 1.0,
    taperEnabled: true,
    taperStart: 15,
    taperEnd: 60,
    strokePattern: 'solid',
  },
  brush: {
    size: 14,
    opacity: 1,
    pressureEnabled: true,
    pressureGamma: 1.0,
    taperEnabled: true,
    taperStart: 18,
    taperEnd: 68,
    strokePattern: 'solid',
  },
  watercolor: {
    size: 28,
    opacity: 0.72,
    pressureEnabled: true,
    pressureGamma: 0.9,
    taperEnabled: false,
    strokePattern: 'solid',
  },
  marker: {
    size: 22,
    opacity: 0.85,
    pressureEnabled: true,
    pressureGamma: 1.0,
    taperEnabled: false,
    strokePattern: 'solid',
  },
  airbrush: {
    size: 36,
    opacity: 0.55,
    pressureEnabled: true,
    pressureGamma: 0.95,
    taperEnabled: false,
    strokePattern: 'solid',
  },
  calligraphy: {
    size: 14,
    opacity: 1,
    pressureEnabled: true,
    pressureGamma: 1.0,
    taperEnabled: true,
    taperStart: 18,
    taperEnd: 72,
    strokePattern: 'solid',
  },
  smudge: {
    size: 24,
    opacity: 0.85,
    pressureEnabled: true,
    pressureGamma: 1.0,
    taperEnabled: false,
    strokePattern: 'solid',
  },
  eraser: {
    size: 28,
    opacity: 1,
    pressureEnabled: false,
    pressureGamma: 1.0,
    taperEnabled: false,
    strokePattern: 'solid',
  },
  screentone: {
    size: 22,
    opacity: 1,
    strokePattern: 'solid',
  },
  line: { size: 4, opacity: 1, strokePattern: 'solid' },
  rect: { size: 4, opacity: 1, strokePattern: 'solid' },
  circle: { size: 4, opacity: 1, strokePattern: 'solid' },
  polygon: { size: 4, opacity: 1, strokePattern: 'solid' },
  curve: { size: 4, opacity: 1, strokePattern: 'solid' },
  focusLines: { size: 3, opacity: 1, strokePattern: 'solid' },
  speedLines: { size: 3, opacity: 1, strokePattern: 'solid' },
};

export function getToolDefaultBrushPatch(tool: ToolId): Partial<BrushSettings> | null {
  const preset = TOOL_DEFAULT_BRUSH_PRESETS[tool];
  return preset ? { ...preset } : null;
}

