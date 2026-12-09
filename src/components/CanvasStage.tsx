import React, { useEffect, useRef, useState } from 'react';
import type {
  BrushSettings,
  ColorFilterMode,
  ExerciseId,
  GuideType,
  LayerMeta,
  MannequinJoints,
  PerspectiveState,
  Point,
  ProportionGuideType,
  SpeechItem,
  ToolId,
  TracingConfig,
} from '../types/studio';
import {
  computeStrokeOpacity,
  computeStrokeWidth,
  computeSymmetryPoints,
  computeTaperMultiplier,
  floodFillPixels,
  generatePolygonVertices,
  hexToRgba,
  isPointInPolygon,
  rgbToHex,
  screenToCanvas,
  smoothPoint,
  snapPointToAngle,
  snapPointToVanishingPoint,
  stabilizeRopePoint,
} from '../utils/drawingMath';
import { generateFocusLines, generateSpeedLines } from '../utils/mangaGenerators';
import {
  createTouchGestureState,
  handleTouchPointerDown,
  handleTouchPointerMove,
  handleTouchPointerUpOrCancel,
  type TouchGestureState,
} from '../utils/touchGesture';
import { CanvasOverlays } from './CanvasOverlays';

interface CanvasStageProps {
  width: number;
  height: number;
  layers: LayerMeta[];
  activeLayerId: string;
  layerCanvasesRef: React.MutableRefObject<Map<string, HTMLCanvasElement>>;
  renderTick: number;
  tool: ToolId;
  color: string;
  brush: BrushSettings;
  colorFilter: ColorFilterMode;
  zoom: number;
  pan: { x: number; y: number };
  rotationDeg: number;
  flippedH: boolean;
  onChangeZoom: (z: number) => void;
  onChangePan: (p: { x: number; y: number }) => void;
  onPickColor: (hex: string) => void;
  onCommitHistory: (label: string) => void;
  onUndoGesture?: () => void;
  onRedoGesture?: () => void;
  guideType: GuideType;
  perspective: PerspectiveState;
  onUpdatePerspective: (next: PerspectiveState) => void;
  showPrintGuides: boolean;
  proportionGuide: ProportionGuideType;
  proportionOpacity: number;
  exerciseId: ExerciseId;
  tracing: TracingConfig;
  showMannequin: boolean;
  mannequin: MannequinJoints;
  mannequinOpacity: number;
  onUpdateMannequin: (next: MannequinJoints) => void;
  speechItems: SpeechItem[];
  selectedSpeechId: string | null;
  onSelectSpeech: (id: string | null) => void;
  onAddSpeechItem: (x: number, y: number, kind: 'bubble' | 'onomatopoeia') => void;
  onUpdateSpeech: (id: string, patch: Partial<SpeechItem>) => void;
  lassoPolygon: Array<{ x: number; y: number }>;
  onChangeLassoPolygon: (poly: Array<{ x: number; y: number }>) => void;
  onNotifyBlocked?: (msg: string) => void;
}

export const CanvasStage: React.FC<CanvasStageProps> = ({
  width,
  height,
  layers,
  activeLayerId,
  layerCanvasesRef,
  renderTick,
  tool,
  color,
  brush,
  colorFilter,
  zoom,
  pan,
  rotationDeg,
  flippedH,
  onChangeZoom,
  onChangePan,
  onPickColor,
  onCommitHistory,
  onUndoGesture,
  onRedoGesture,
  guideType,
  perspective,
  onUpdatePerspective,
  showPrintGuides,
  proportionGuide,
  proportionOpacity,
  exerciseId,
  tracing,
  showMannequin,
  mannequin,
  mannequinOpacity,
  onUpdateMannequin,
  speechItems,
  selectedSpeechId,
  onSelectSpeech,
  onAddSpeechItem,
  onUpdateSpeech,
  lassoPolygon,
  onChangeLassoPolygon,
  onNotifyBlocked,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const clipScratchRef = useRef<HTMLCanvasElement | null>(null);

  const [isDrawing, setIsDrawing] = useState(false);
  const [spacePanning, setSpacePanning] = useState(false);
  const [curveStep, setCurveStep] = useState<{
    start: { x: number; y: number };
    end: { x: number; y: number };
  } | null>(null);

  const strokeStateRef = useRef<{
    active: boolean;
    lastPoint: Point | null;
    ropePoint: Point | null;
    anchorPoint: { x: number; y: number } | null;
    startPoint: Point | null;
    lassoPoints: Array<{ x: number; y: number }>;
    strokePoints: Point[];
    distAccum: number;
    lastTimestamp: number;
    pointerId: number | null;
    pointerType: string;
    sawButtonsNonZero: boolean;
    panning: boolean;
    panStart: { x: number; y: number };
    panOrigin: { x: number; y: number };
  }>({
    active: false,
    lastPoint: null,
    ropePoint: null,
    anchorPoint: null,
    startPoint: null,
    lassoPoints: [],
    strokePoints: [],
    distAccum: 0,
    lastTimestamp: 0,
    pointerId: null,
    pointerType: '',
    sawButtonsNonZero: false,
    panning: false,
    panStart: { x: 0, y: 0 },
    panOrigin: { x: 0, y: 0 },
  });

  const touchGestureRef = useRef<TouchGestureState>(createTouchGestureState());
  const preStrokeSnapshotRef = useRef<{
    layerId: string;
    imageData: ImageData | null;
    prevLasso: Array<{ x: number; y: number }>;
  } | null>(null);
  const pendingTouchTapRef = useRef<{ tool: ToolId; pt: Point } | null>(null);
  const handledNativeEventsRef = useRef<WeakSet<Event>>(new WeakSet());
  const wheelViewRef = useRef({ zoom, pan, onChangeZoom, onChangePan });
  wheelViewRef.current = { zoom, pan, onChangeZoom, onChangePan };
  const previewRafRef = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        setSpacePanning(true);
      }
      if (e.key === 'Escape') {
        if (curveStep) {
          setCurveStep(null);
          clearPreview();
        }
        if (lassoPolygon.length > 0) {
          onChangeLassoPolygon([]);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePanning(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [curveStep, lassoPolygon.length]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onNativeWheel = (e: WheelEvent) => {
      const { zoom: curZoom, pan: curPan, onChangeZoom: setZ, onChangePan: setP } = wheelViewRef.current;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        setZ(Math.max(0.25, Math.min(4, Number((curZoom + delta).toFixed(2)))));
      } else {
        setP({
          x: curPan.x - e.deltaX * 0.6,
          y: curPan.y - e.deltaY * 0.6,
        });
      }
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onNativeWheel);
  }, []);

  const rollbackRef = useRef<() => void>(() => {});
  const windowPointerHandlersRef = useRef<{
    move: (ev: PointerEvent) => void;
    up: (ev: PointerEvent) => void;
    cancel: (ev: PointerEvent) => void;
  }>({
    move: () => {},
    up: () => {},
    cancel: () => {},
  });

  useEffect(() => {
    const onBlur = () => {
      touchGestureRef.current = createTouchGestureState();
      if (strokeStateRef.current.active || strokeStateRef.current.panning) {
        rollbackRef.current();
      }
    };
    const onWinPointerMove = (ev: PointerEvent) => {
      if (handledNativeEventsRef.current.has(ev)) return;
      const isTracking =
        strokeStateRef.current.active ||
        strokeStateRef.current.panning ||
        touchGestureRef.current.pointers.has(ev.pointerId);
      if (!isTracking) return;
      windowPointerHandlersRef.current.move(ev);
    };
    const onWinPointerUp = (ev: PointerEvent) => {
      if (handledNativeEventsRef.current.has(ev)) return;
      const isTracking =
        strokeStateRef.current.active ||
        strokeStateRef.current.panning ||
        pendingTouchTapRef.current !== null ||
        touchGestureRef.current.pointers.has(ev.pointerId);
      if (!isTracking) return;
      windowPointerHandlersRef.current.up(ev);
    };
    const onWinPointerCancel = (ev: PointerEvent) => {
      if (handledNativeEventsRef.current.has(ev)) return;
      const isTracking =
        strokeStateRef.current.active ||
        strokeStateRef.current.panning ||
        pendingTouchTapRef.current !== null ||
        touchGestureRef.current.pointers.has(ev.pointerId);
      if (!isTracking) return;
      windowPointerHandlersRef.current.cancel(ev);
    };

    window.addEventListener('blur', onBlur);
    window.addEventListener('pointermove', onWinPointerMove);
    window.addEventListener('pointerup', onWinPointerUp);
    window.addEventListener('pointercancel', onWinPointerCancel);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pointermove', onWinPointerMove);
      window.removeEventListener('pointerup', onWinPointerUp);
      window.removeEventListener('pointercancel', onWinPointerCancel);
      cancelScheduledPreview();
    };
  }, []);

  useEffect(() => {
    if (strokeStateRef.current.active || strokeStateRef.current.panning) {
      rollbackInProgressStroke();
    }
  }, [tool, activeLayerId]);

  const cancelScheduledPreview = () => {
    if (previewRafRef.current !== null) {
      cancelAnimationFrame(previewRafRef.current);
      previewRafRef.current = null;
    }
  };

  const clearPreview = () => {
    cancelScheduledPreview();
    const pCanvas = previewCanvasRef.current;
    if (!pCanvas) return;
    pCanvas.getContext('2d')?.clearRect(0, 0, width, height);
  };

  // Composite all visible layers, supporting clipping masks onto base layer below
  const compositeLayers = () => {
    const display = displayCanvasRef.current;
    if (!display) return;
    const ctx = display.getContext('2d');
    if (!ctx) return;

    if (!clipScratchRef.current || clipScratchRef.current.width !== width || clipScratchRef.current.height !== height) {
      clipScratchRef.current = document.createElement('canvas');
      clipScratchRef.current.width = width;
      clipScratchRef.current.height = height;
    }

    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    let lastBaseCanvas: HTMLCanvasElement | null = null;

    for (const layer of layers) {
      if (!layer.visible) continue;
      const layerCanvas = layerCanvasesRef.current.get(layer.id);
      if (!layerCanvas) continue;

      if (layer.clipped && lastBaseCanvas) {
        const scratch = clipScratchRef.current!;
        const sCtx = scratch.getContext('2d')!;
        sCtx.clearRect(0, 0, width, height);
        sCtx.globalCompositeOperation = 'source-over';
        sCtx.drawImage(lastBaseCanvas, 0, 0);
        sCtx.globalCompositeOperation = 'source-in';
        sCtx.drawImage(layerCanvas, 0, 0);
        sCtx.globalCompositeOperation = 'source-over';

        ctx.globalAlpha = layer.opacity;
        ctx.globalCompositeOperation = layer.blendMode;
        ctx.drawImage(scratch, 0, 0);
      } else {
        lastBaseCanvas = layerCanvas;
        ctx.globalAlpha = layer.opacity;
        ctx.globalCompositeOperation = layer.blendMode;
        ctx.drawImage(layerCanvas, 0, 0);
      }
    }
    ctx.restore();
  };

  useEffect(() => {
    compositeLayers();
  }, [layers, width, height, renderTick]);

  const createScreentonePattern = (ctx: CanvasRenderingContext2D): CanvasPattern | string => {
    const density = Math.max(4, Math.round(brush.screentoneDensity));
    const patCanvas = document.createElement('canvas');

    if (brush.screentoneKind === 'dots') {
      patCanvas.width = density;
      patCanvas.height = density;
      const pctx = patCanvas.getContext('2d')!;
      pctx.fillStyle = color;
      pctx.beginPath();
      pctx.arc(density / 2, density / 2, Math.max(1.1, density * 0.26), 0, Math.PI * 2);
      pctx.fill();
    } else if (brush.screentoneKind === 'lines') {
      patCanvas.width = density;
      patCanvas.height = density;
      const pctx = patCanvas.getContext('2d')!;
      pctx.strokeStyle = color;
      pctx.lineWidth = Math.max(1, density * 0.24);
      pctx.beginPath();
      pctx.moveTo(0, density / 2);
      pctx.lineTo(density, density / 2);
      pctx.stroke();
    } else if (brush.screentoneKind === 'crosshatch') {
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
    } else if (brush.screentoneKind === 'noise') {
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
    if (pattern && brush.screentoneAngle !== 0 && typeof DOMMatrix !== 'undefined') {
      pattern.setTransform(new DOMMatrix().rotate(brush.screentoneAngle));
    }
    return pattern ?? color;
  };

  const getActiveLayerContext = (): { layer: LayerMeta; ctx: CanvasRenderingContext2D } | null => {
    const layer = layers.find((l) => l.id === activeLayerId);
    if (!layer) return null;
    if (layer.locked) {
      onNotifyBlocked?.('La capa actual está bloqueada.');
      return null;
    }
    if (!layer.visible) {
      onNotifyBlocked?.('La capa actual está oculta.');
      return null;
    }
    const c = layerCanvasesRef.current.get(layer.id);
    if (!c) return null;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    return { layer, ctx };
  };

  const mapPointer = (
    clientX: number,
    clientY: number,
    pressureRaw: number,
    pointerType: string,
    tiltX = 0,
    tiltY = 0
  ): Point => {
    const rect = viewportRef.current?.getBoundingClientRect() ?? {
      left: 0,
      top: 0,
      width: window.innerWidth,
      height: window.innerHeight,
    };
    const coords = screenToCanvas(clientX, clientY, rect, { width, height }, {
      panX: pan.x,
      panY: pan.y,
      zoom,
      rotationDeg,
      flippedH,
    });
    let pressure = pressureRaw;
    if (pointerType === 'mouse' || pressureRaw === 0) {
      pressure = 0.65;
    }
    return { x: coords.x, y: coords.y, pressure, tiltX, tiltY };
  };

  const applyGuideSnap = (anchor: { x: number; y: number } | null, pt: Point): Point => {
    if (!anchor || !perspective.snapToGuide) return pt;
    if (guideType === 'ruler') {
      const snapped = snapPointToAngle(anchor, pt, perspective.rulerAngle);
      return { ...pt, x: snapped.x, y: snapped.y };
    }
    if (guideType === 'perspective1') {
      const snapped = snapPointToVanishingPoint(anchor, pt, perspective.vp1);
      return { ...pt, x: snapped.x, y: snapped.y };
    }
    if (guideType === 'perspective2' || guideType === 'perspective3') {
      const candidates = [
        snapPointToVanishingPoint(anchor, pt, perspective.vp1),
        snapPointToVanishingPoint(anchor, pt, perspective.vp2),
      ];
      if (guideType === 'perspective3') {
        candidates.push(snapPointToVanishingPoint(anchor, pt, perspective.vp3));
      }
      let best = candidates[0];
      let bestDist = Math.hypot(best.x - pt.x, best.y - pt.y);
      for (let i = 1; i < candidates.length; i++) {
        const d = Math.hypot(candidates[i].x - pt.x, candidates[i].y - pt.y);
        if (d < bestDist) {
          best = candidates[i];
          bestDist = d;
        }
      }
      return { ...pt, x: best.x, y: best.y };
    }
    return pt;
  };

  const drawSingleSegment = (
    ctx: CanvasRenderingContext2D,
    from: Point,
    to: Point,
    activeTool: ToolId,
    alphaLock?: boolean
  ) => {
    const midP = (from.pressure + to.pressure) / 2;
    const strokeW = computeStrokeWidth(
      activeTool,
      brush.size,
      midP,
      brush.pressureEnabled,
      to.tiltX ?? 0,
      to.tiltY ?? 0
    );
    const strokeAlpha = computeStrokeOpacity(
      activeTool,
      brush.opacity,
      midP,
      brush.pressureEnabled
    );

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (activeTool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = brush.opacity;
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (alphaLock) {
      ctx.globalCompositeOperation = 'source-atop';
    }

    if (activeTool === 'screentone') {
      ctx.globalAlpha = brush.opacity;
      ctx.strokeStyle = createScreentonePattern(ctx);
      ctx.lineWidth = Math.max(8, brush.size * 1.8);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (activeTool === 'airbrush') {
      const r = strokeW * 1.4;
      const grad = ctx.createRadialGradient(to.x, to.y, 0, to.x, to.y, r);
      const [cr, cg, cb] = hexToRgba(color);
      grad.addColorStop(0, `rgba(${cr},${cg},${cb},${strokeAlpha})`);
      grad.addColorStop(0.55, `rgba(${cr},${cg},${cb},${strokeAlpha * 0.4})`);
      grad.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(to.x, to.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (activeTool === 'calligraphy') {
      const dist = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
      const steps = Math.ceil(dist / 1.5);
      const angle = Math.PI / 5 + ((to.tiltX ?? 0) * Math.PI) / 180;
      ctx.fillStyle = color;
      ctx.globalAlpha = strokeAlpha;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const px = from.x + (to.x - from.x) * t;
        const py = from.y + (to.y - from.y) * t;
        ctx.beginPath();
        ctx.ellipse(px, py, strokeW * 0.75, Math.max(1.2, strokeW * 0.22), angle, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (activeTool === 'watercolor') {
      ctx.globalAlpha = strokeAlpha * 0.45;
      ctx.strokeStyle = color;
      ctx.lineWidth = strokeW * 1.25;
      ctx.shadowColor = color;
      ctx.shadowBlur = Math.max(3, strokeW * 0.55);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (activeTool === 'marker') {
      ctx.globalAlpha = strokeAlpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = strokeW * 1.15;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.globalAlpha = strokeAlpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = strokeW;

    if (brush.strokePattern !== 'solid') {
      const segLen = Math.hypot(to.x - from.x, to.y - from.y);
      const prevD = strokeStateRef.current.distAccum;
      const nextD = prevD + segLen;
      strokeStateRef.current.distAccum = nextD;
      const period = brush.strokePattern === 'dashed' ? Math.max(12, strokeW * 4.5) : Math.max(8, strokeW * 2.8);
      const duty = brush.strokePattern === 'dashed' ? 0.58 : 0.28;
      if ((nextD % period) / period > duty && segLen > 0) {
        ctx.restore();
        return;
      }
    }

    if (activeTool === 'brush') {
      ctx.shadowColor = color;
      ctx.shadowBlur = Math.max(1, strokeW * 0.25);
    } else if (activeTool === 'pencil') {
      ctx.globalAlpha = strokeAlpha * 0.85;
      const dist = Math.hypot(to.x - from.x, to.y - from.y);
      const steps = Math.max(1, Math.ceil(dist / 2));
      ctx.fillStyle = color;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const gx = from.x + (to.x - from.x) * t;
        const gy = from.y + (to.y - from.y) * t;
        const jitter = Math.sin(gx * 1.7 + gy * 3.1) * 0.5 * Math.min(2, strokeW * 0.3);
        ctx.beginPath();
        ctx.arc(gx + jitter, gy - jitter, strokeW * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
  };

  const drawSegment = (
    ctx: CanvasRenderingContext2D,
    from: Point,
    to: Point,
    activeTool: ToolId,
    alphaLock?: boolean
  ) => {
    const isSym =
      guideType === 'symmetry-v' ||
      guideType === 'symmetry-h' ||
      guideType === 'symmetry-quad' ||
      guideType === 'symmetry-radial';

    if (!isSym) {
      drawSingleSegment(ctx, from, to, activeTool, alphaLock);
      return;
    }

    const fromPts = computeSymmetryPoints(from, width, height, guideType, perspective.radialAxes);
    const toPts = computeSymmetryPoints(to, width, height, guideType, perspective.radialAxes);
    for (let i = 0; i < fromPts.length; i++) {
      drawSingleSegment(ctx, fromPts[i], toPts[i], activeTool, alphaLock);
    }
  };

  const TAPERABLE_TOOLS: ToolId[] = [
    'pencil',
    'brush',
    'marker',
    'calligraphy',
    'gpen',
    'marupen',
    'kabura',
  ];

  const renderTaperedBranch = (
    ctx: CanvasRenderingContext2D,
    points: Point[],
    activeTool: ToolId,
    alphaLock?: boolean,
    isPreview?: boolean
  ) => {
    if (points.length === 0) return;
    ctx.save();
    if (alphaLock) {
      ctx.globalCompositeOperation = 'source-atop';
    }
    ctx.fillStyle = color;
    ctx.strokeStyle = color;

    if (points.length === 1) {
      const p0 = points[0];
      const w0 = computeStrokeWidth(activeTool, brush.size, p0.pressure, brush.pressureEnabled, p0.tiltX, p0.tiltY);
      const a0 = computeStrokeOpacity(activeTool, brush.opacity, p0.pressure, brush.pressureEnabled);
      ctx.globalAlpha = a0;
      ctx.beginPath();
      ctx.arc(p0.x, p0.y, Math.max(0.5, w0 * 0.45), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const cumDist: number[] = [0];
    let totalLen = 0;
    for (let i = 1; i < points.length; i++) {
      totalLen += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
      cumDist.push(totalLen);
    }

    const baseStep = Math.max(0.95, Math.min(2.4, brush.size * 0.22));
    const stepPx = isPreview ? Math.max(baseStep, totalLen / 280) : baseStep;

    // Batch shapes into minimal beginPath()+fill() passes for 60fps performance
    if (activeTool === 'pencil') {
      const buckets: Array<{ alpha: number; circles: Array<{ x: number; y: number; r: number }> }> = [
        { alpha: brush.opacity * 0.48, circles: [] },
        { alpha: brush.opacity * 0.74, circles: [] },
        { alpha: brush.opacity * 0.92, circles: [] },
      ];

      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1];
        const b = points[i];
        const segLen = cumDist[i] - cumDist[i - 1];
        const steps = Math.max(1, Math.ceil(segLen / stepPx));

        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const x = a.x + (b.x - a.x) * t;
          const y = a.y + (b.y - a.y) * t;
          const d = cumDist[i - 1] + segLen * t;

          if (brush.strokePattern !== 'solid') {
            const baseW = Math.max(1, brush.size);
            const period =
              brush.strokePattern === 'dashed' ? Math.max(12, baseW * 4.5) : Math.max(8, baseW * 2.8);
            const duty = brush.strokePattern === 'dashed' ? 0.58 : 0.28;
            if ((d % period) / period > duty) continue;
          }

          const p = a.pressure + (b.pressure - a.pressure) * t;
          const taper = computeTaperMultiplier(d, totalLen, brush.taperStart, brush.taperEnd);
          const w =
            computeStrokeWidth(
              activeTool,
              brush.size,
              p,
              brush.pressureEnabled,
              b.tiltX ?? 0,
              b.tiltY ?? 0
            ) * taper;
          const jitter = Math.sin(x * 1.7 + y * 3.1) * 0.45 * Math.min(1.6, w * 0.28);
          const r = Math.max(0.4, w * 0.48);
          const bucketIdx = taper < 0.38 ? 0 : taper < 0.72 ? 1 : 2;
          buckets[bucketIdx].circles.push({ x: x + jitter, y: y - jitter, r });
        }
      }

      for (const b of buckets) {
        if (b.circles.length === 0) continue;
        ctx.globalAlpha = b.alpha;
        ctx.beginPath();
        for (const c of b.circles) {
          ctx.moveTo(c.x + c.r, c.y);
          ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (activeTool === 'calligraphy') {
      ctx.globalAlpha = brush.opacity;
      ctx.beginPath();
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1];
        const b = points[i];
        const segLen = cumDist[i] - cumDist[i - 1];
        const steps = Math.max(1, Math.ceil(segLen / stepPx));
        const angle = Math.PI / 5 + ((b.tiltX ?? 0) * Math.PI) / 180;

        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const x = a.x + (b.x - a.x) * t;
          const y = a.y + (b.y - a.y) * t;
          const d = cumDist[i - 1] + segLen * t;

          if (brush.strokePattern !== 'solid') {
            const baseW = Math.max(1, brush.size);
            const period =
              brush.strokePattern === 'dashed' ? Math.max(12, baseW * 4.5) : Math.max(8, baseW * 2.8);
            const duty = brush.strokePattern === 'dashed' ? 0.58 : 0.28;
            if ((d % period) / period > duty) continue;
          }

          const p = a.pressure + (b.pressure - a.pressure) * t;
          const taper = computeTaperMultiplier(d, totalLen, brush.taperStart, brush.taperEnd);
          const w =
            computeStrokeWidth(
              activeTool,
              brush.size,
              p,
              brush.pressureEnabled,
              b.tiltX ?? 0,
              b.tiltY ?? 0
            ) * taper;
          const rx = Math.max(0.5, w * 0.72);
          const ry = Math.max(0.45, w * 0.22);
          ctx.moveTo(x + Math.cos(angle) * rx, y + Math.sin(angle) * rx);
          ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
        }
      }
      ctx.fill();
      ctx.restore();
      return;
    }

    // Solid / ink brushes: single batched path fill (smooth opacity & blazingly fast)
    ctx.globalAlpha = brush.opacity;
    ctx.beginPath();
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const segLen = cumDist[i] - cumDist[i - 1];
      const steps = Math.max(1, Math.ceil(segLen / stepPx));

      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const d = cumDist[i - 1] + segLen * t;

        if (brush.strokePattern !== 'solid') {
          const baseW = Math.max(1, brush.size);
          const period =
            brush.strokePattern === 'dashed' ? Math.max(12, baseW * 4.5) : Math.max(8, baseW * 2.8);
          const duty = brush.strokePattern === 'dashed' ? 0.58 : 0.28;
          if ((d % period) / period > duty) continue;
        }

        const p = a.pressure + (b.pressure - a.pressure) * t;
        const taper = computeTaperMultiplier(d, totalLen, brush.taperStart, brush.taperEnd);
        const w =
          computeStrokeWidth(
            activeTool,
            brush.size,
            p,
            brush.pressureEnabled,
            b.tiltX ?? 0,
            b.tiltY ?? 0
          ) * taper;
        const r = Math.max(0.35, w * 0.5);
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
    }
    ctx.fill();
    ctx.restore();
  };

  const renderTaperedStroke = (
    ctx: CanvasRenderingContext2D,
    points: Point[],
    activeTool: ToolId,
    alphaLock?: boolean,
    isPreview?: boolean
  ) => {
    const isSym =
      guideType === 'symmetry-v' ||
      guideType === 'symmetry-h' ||
      guideType === 'symmetry-quad' ||
      guideType === 'symmetry-radial';

    if (!isSym) {
      renderTaperedBranch(ctx, points, activeTool, alphaLock, isPreview);
      return;
    }

    const perPointSym = points.map((p) =>
      computeSymmetryPoints(p, width, height, guideType, perspective.radialAxes)
    );
    const branchCount = perPointSym[0]?.length ?? 1;
    for (let b = 0; b < branchCount; b++) {
      const branchPts = perPointSym.map((arr) => arr[b]);
      renderTaperedBranch(ctx, branchPts, activeTool, alphaLock, isPreview);
    }
  };

  const scheduleTaperPreview = (activeTool: ToolId) => {
    if (previewRafRef.current !== null) return;
    previewRafRef.current = requestAnimationFrame(() => {
      previewRafRef.current = null;
      if (!strokeStateRef.current.active) return;
      const pCtx = previewCanvasRef.current?.getContext('2d');
      if (!pCtx) return;
      pCtx.clearRect(0, 0, width, height);
      renderTaperedStroke(pCtx, strokeStateRef.current.strokePoints, activeTool, false, true);
    });
  };

  const drawMangaSegments = (
    ctx: CanvasRenderingContext2D,
    segments: Array<{ x1: number; y1: number; x2: number; y2: number; thickness: number; tapered?: boolean }>
  ) => {
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    for (const seg of segments) {
      if (seg.tapered) {
        const dx = seg.x2 - seg.x1;
        const dy = seg.y2 - seg.y1;
        const len = Math.max(1, Math.hypot(dx, dy));
        const px = (-dy / len) * (seg.thickness * 0.5);
        const py = (dx / len) * (seg.thickness * 0.5);
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2 + px, seg.y2 + py);
        ctx.lineTo(seg.x2 - px, seg.y2 - py);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.lineWidth = seg.thickness;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
      }
    }
  };

  const drawShapeToCtx = (
    ctx: CanvasRenderingContext2D,
    shapeTool: ToolId,
    start: { x: number; y: number },
    end: { x: number; y: number }
  ) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(1, brush.size);
    ctx.globalAlpha = brush.opacity;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (brush.strokePattern === 'dashed') {
      ctx.setLineDash([Math.max(8, brush.size * 2.5), Math.max(6, brush.size * 1.6)]);
    } else if (brush.strokePattern === 'dotted') {
      ctx.setLineDash([1.5, Math.max(6, brush.size * 2)]);
    }

    const applyShapePaint = () => {
      if (brush.shapeFillMode === 'fill') {
        ctx.fill();
      } else if (brush.shapeFillMode === 'both') {
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.stroke();
      }
    };

    if (shapeTool === 'line') {
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
    } else if (shapeTool === 'rect') {
      ctx.beginPath();
      ctx.rect(start.x, start.y, end.x - start.x, end.y - start.y);
      applyShapePaint();
    } else if (shapeTool === 'circle') {
      const rx = Math.abs(end.x - start.x) / 2;
      const ry = Math.abs(end.y - start.y) / 2;
      const cx = (start.x + end.x) / 2;
      const cy = (start.y + end.y) / 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
      applyShapePaint();
    } else if (shapeTool === 'polygon') {
      const radius = Math.hypot(end.x - start.x, end.y - start.y);
      const angle = Math.atan2(end.y - start.y, end.x - start.x);
      if (brush.polygonStar) {
        const outer = generatePolygonVertices(start.x, start.y, radius, brush.polygonSides, angle);
        const inner = generatePolygonVertices(
          start.x,
          start.y,
          radius * 0.45,
          brush.polygonSides,
          angle + Math.PI / brush.polygonSides
        );
        ctx.beginPath();
        for (let i = 0; i < outer.length; i++) {
          if (i === 0) ctx.moveTo(outer[i].x, outer[i].y);
          else ctx.lineTo(outer[i].x, outer[i].y);
          ctx.lineTo(inner[i].x, inner[i].y);
        }
        ctx.closePath();
        applyShapePaint();
      } else {
        const verts = generatePolygonVertices(start.x, start.y, radius, brush.polygonSides, angle);
        if (verts.length > 0) {
          ctx.beginPath();
          ctx.moveTo(verts[0].x, verts[0].y);
          for (let i = 1; i < verts.length; i++) {
            ctx.lineTo(verts[i].x, verts[i].y);
          }
          ctx.closePath();
          applyShapePaint();
        }
      }
    } else if (shapeTool === 'focusLines') {
      const dragDist = Math.hypot(end.x - start.x, end.y - start.y);
      const innerR = dragDist < 24 ? brush.focusInnerRadius : Math.max(30, dragDist);
      const rays = generateFocusLines(
        start.x,
        start.y,
        width,
        height,
        brush.focusLineDensity,
        innerR,
        brush.focusLineTaper
      );
      drawMangaSegments(ctx, rays);
    } else if (shapeTool === 'speedLines') {
      const dragW = Math.abs(end.x - start.x);
      const dragH = Math.abs(end.y - start.y);
      const isQuickClick = dragW < 24 && dragH < 24;
      const rx = isQuickClick ? 0 : Math.min(start.x, end.x);
      const ry = isQuickClick ? 0 : Math.min(start.y, end.y);
      const rw = isQuickClick ? width : Math.max(40, dragW);
      const rh = isQuickClick ? height : Math.max(40, dragH);
      const lines = generateSpeedLines(rx, ry, rw, rh, brush.speedLineAngle, brush.focusLineDensity * 0.75, {
        mode: brush.speedLineMode,
        gapPercent: brush.speedLineGap,
        tapered: brush.speedLineTaper,
      });
      drawMangaSegments(ctx, lines);
    }

    ctx.restore();
  };

  const rollbackInProgressStroke = () => {
    strokeStateRef.current.active = false;
    strokeStateRef.current.pointerId = null;
    strokeStateRef.current.pointerType = '';
    strokeStateRef.current.sawButtonsNonZero = false;
    strokeStateRef.current.strokePoints = [];
    strokeStateRef.current.lassoPoints = [];
    strokeStateRef.current.panning = false;
    strokeStateRef.current.lastPoint = null;
    pendingTouchTapRef.current = null;
    setIsDrawing(false);
    clearPreview();

    const snap = preStrokeSnapshotRef.current;
    if (snap) {
      if (snap.imageData) {
        const c = layerCanvasesRef.current.get(snap.layerId);
        const ctx = c?.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.putImageData(snap.imageData, 0, 0);
        }
      }
      if (tool === 'lasso') {
        onChangeLassoPolygon(snap.prevLasso);
      }
      preStrokeSnapshotRef.current = null;
      compositeLayers();
    }
  };

  const executeTapTool = (tapTool: ToolId, pt: Point) => {
    if (tapTool === 'speechBubble' || tapTool === 'onomatopoeia') {
      onAddSpeechItem(
        Math.max(60, Math.min(width - 60, pt.x)),
        Math.max(40, Math.min(height - 40, pt.y)),
        tapTool === 'speechBubble' ? 'bubble' : 'onomatopoeia'
      );
      return;
    }

    if (tapTool === 'eyedropper') {
      const display = displayCanvasRef.current;
      if (!display) return;
      const dCtx = display.getContext('2d', { willReadFrequently: true });
      if (!dCtx) return;
      const px = Math.max(0, Math.min(width - 1, Math.floor(pt.x)));
      const py = Math.max(0, Math.min(height - 1, Math.floor(pt.y)));
      const data = dCtx.getImageData(px, py, 1, 1).data;
      onPickColor(rgbToHex(data[0], data[1], data[2]));
      return;
    }

    if (tapTool === 'curve' && curveStep) {
      const target = getActiveLayerContext();
      if (!target) return;
      target.ctx.save();
      target.ctx.strokeStyle = color;
      target.ctx.lineWidth = Math.max(1, brush.size);
      target.ctx.globalAlpha = brush.opacity;
      target.ctx.lineCap = 'round';
      target.ctx.beginPath();
      target.ctx.moveTo(curveStep.start.x, curveStep.start.y);
      target.ctx.quadraticCurveTo(pt.x, pt.y, curveStep.end.x, curveStep.end.y);
      target.ctx.stroke();
      target.ctx.restore();
      setCurveStep(null);
      clearPreview();
      compositeLayers();
      onCommitHistory('Curva');
      return;
    }

    if (tapTool === 'fill') {
      const target = getActiveLayerContext();
      if (!target) return;
      const display = displayCanvasRef.current;
      if (!display) return;
      const dCtx = display.getContext('2d', { willReadFrequently: true });
      if (!dCtx) return;

      const compositeImg = dCtx.getImageData(0, 0, width, height);
      const layerImg = target.ctx.getImageData(0, 0, width, height);
      const fillRgba = hexToRgba(color, Math.round(brush.opacity * 255));

      const copyBuf = new Uint8ClampedArray(compositeImg.data);
      const sentinel: [number, number, number, number] = [254, 1, 253, 254];
      const count = floodFillPixels(
        copyBuf,
        width,
        height,
        pt.x,
        pt.y,
        sentinel,
        brush.fillTolerance,
        brush.fillExpand
      );

      if (count > 0) {
        const [fr, fg, fb, fa] = fillRgba;
        for (let i = 0; i < copyBuf.length; i += 4) {
          if (
            copyBuf[i] === sentinel[0] &&
            copyBuf[i + 1] === sentinel[1] &&
            copyBuf[i + 2] === sentinel[2] &&
            copyBuf[i + 3] === sentinel[3]
          ) {
            if (lassoPolygon.length > 2) {
              const pIdx = i / 4;
              const px = pIdx % width;
              const py = Math.floor(pIdx / width);
              if (!isPointInPolygon(px, py, lassoPolygon)) continue;
            }
            layerImg.data[i] = fr;
            layerImg.data[i + 1] = fg;
            layerImg.data[i + 2] = fb;
            layerImg.data[i + 3] = fa;
          }
        }
        target.ctx.putImageData(layerImg, 0, 0);
        compositeLayers();
        onCommitHistory('Relleno');
      }
    }
  };

  const safeSetPointerCapture = (el: HTMLElement, pointerId: number) => {
    try {
      el.setPointerCapture?.(pointerId);
    } catch {
      // Ignore synthetic/expired pointer capture errors
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    handledNativeEventsRef.current.add(e.nativeEvent);

    // Palm rejection: ignore touch events while an active stylus/pen stroke is in progress
    if (
      e.pointerType === 'touch' &&
      strokeStateRef.current.active &&
      strokeStateRef.current.pointerType === 'pen'
    ) {
      return;
    }

    if (e.pointerType === 'touch') {
      const touchRes = handleTouchPointerDown(
        touchGestureRef.current,
        e.pointerId,
        e.clientX,
        e.clientY,
        zoom,
        pan,
        performance.now()
      );
      if (touchRes.shouldRollbackStroke) {
        rollbackInProgressStroke();
        return;
      }
      if (!touchRes.allowDraw) {
        return;
      }
    } else if (
      e.pointerType !== 'pen' &&
      (touchGestureRef.current.pinchActive ||
        touchGestureRef.current.suppressDrawingUntilAllUp ||
        touchGestureRef.current.pointers.size >= 2)
    ) {
      return;
    }

    if (e.button === 1 || spacePanning || tool === 'pan') {
      safeSetPointerCapture(e.currentTarget, e.pointerId);
      strokeStateRef.current.pointerId = e.pointerId;
      strokeStateRef.current.pointerType = e.pointerType;
      strokeStateRef.current.sawButtonsNonZero = (e.buttons & 1) !== 0 || (e.buttons & 4) !== 0;
      strokeStateRef.current.panning = true;
      strokeStateRef.current.panStart = { x: e.clientX, y: e.clientY };
      strokeStateRef.current.panOrigin = { ...pan };
      return;
    }

    if (e.button !== 0) return;

    const pt = mapPointer(e.clientX, e.clientY, e.pressure, e.pointerType, e.tiltX, e.tiltY);

    if (selectedSpeechId) {
      onSelectSpeech(null);
    }

    const isInstantTapTool =
      tool === 'speechBubble' ||
      tool === 'onomatopoeia' ||
      tool === 'eyedropper' ||
      tool === 'fill' ||
      (tool === 'curve' && Boolean(curveStep));

    if (isInstantTapTool) {
      if (e.pointerType === 'touch') {
        pendingTouchTapRef.current = { tool, pt };
      } else {
        executeTapTool(tool, pt);
      }
      return;
    }

    if (tool === 'lasso') {
      safeSetPointerCapture(e.currentTarget, e.pointerId);
      if (e.pointerType === 'touch') {
        preStrokeSnapshotRef.current = {
          layerId: activeLayerId,
          imageData: null,
          prevLasso: [...lassoPolygon],
        };
      }
      setIsDrawing(true);
      strokeStateRef.current = {
        active: true,
        lastPoint: pt,
        ropePoint: pt,
        anchorPoint: { x: pt.x, y: pt.y },
        startPoint: pt,
        lassoPoints: [{ x: pt.x, y: pt.y }],
        strokePoints: [],
        distAccum: 0,
        lastTimestamp: performance.now(),
        pointerId: e.pointerId,
        pointerType: e.pointerType,
        sawButtonsNonZero: (e.buttons & 1) !== 0,
        panning: false,
        panStart: { x: 0, y: 0 },
        panOrigin: { x: 0, y: 0 },
      };
      onChangeLassoPolygon([{ x: pt.x, y: pt.y }]);
      return;
    }

    const target = getActiveLayerContext();
    if (!target) return;

    const isFreehand = [
      'pencil',
      'brush',
      'watercolor',
      'marker',
      'airbrush',
      'calligraphy',
      'eraser',
      'gpen',
      'marupen',
      'kabura',
      'screentone',
    ].includes(tool);

    const useTaper = brush.taperEnabled && TAPERABLE_TOOLS.includes(tool);

    if (e.pointerType === 'touch') {
      preStrokeSnapshotRef.current = {
        layerId: target.layer.id,
        imageData:
          isFreehand && !useTaper
            ? target.ctx.getImageData(0, 0, width, height)
            : null,
        prevLasso: lassoPolygon,
      };
    } else {
      preStrokeSnapshotRef.current = null;
    }

    safeSetPointerCapture(e.currentTarget, e.pointerId);
    setIsDrawing(true);

    strokeStateRef.current = {
      active: true,
      lastPoint: pt,
      ropePoint: pt,
      anchorPoint: { x: pt.x, y: pt.y },
      startPoint: pt,
      lassoPoints: [],
      strokePoints: useTaper ? [pt] : [],
      distAccum: 0,
      lastTimestamp: performance.now(),
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      sawButtonsNonZero: (e.buttons & 1) !== 0,
      panning: false,
      panStart: { x: 0, y: 0 },
      panOrigin: { x: 0, y: 0 },
    };

    if (isFreehand) {
      if (useTaper) {
        const pCtx = previewCanvasRef.current?.getContext('2d');
        if (pCtx) {
          pCtx.clearRect(0, 0, width, height);
          renderTaperedStroke(pCtx, strokeStateRef.current.strokePoints, tool, false, true);
        }
      } else {
        drawSegment(target.ctx, pt, pt, tool, target.layer.alphaLock);
        compositeLayers();
      }
    }
  };

  const processPointerMove = (nativeEv: PointerEvent) => {
    if (
      nativeEv.pointerType === 'touch' &&
      strokeStateRef.current.active &&
      strokeStateRef.current.pointerType === 'pen'
    ) {
      return;
    }

    if (nativeEv.pointerType === 'touch') {
      const moveRes = handleTouchPointerMove(
        touchGestureRef.current,
        nativeEv.pointerId,
        nativeEv.clientX,
        nativeEv.clientY
      );
      if (moveRes.handledPinch) {
        if (moveRes.nextZoom !== undefined) onChangeZoom(moveRes.nextZoom);
        if (moveRes.nextPan !== undefined) onChangePan(moveRes.nextPan);
        return;
      }
      if (!moveRes.allowDraw) {
        return;
      }
      if (touchGestureRef.current.moved) {
        pendingTouchTapRef.current = null;
      }
    } else if (
      nativeEv.pointerType !== 'pen' &&
      (touchGestureRef.current.pinchActive ||
        touchGestureRef.current.suppressDrawingUntilAllUp ||
        touchGestureRef.current.pointers.size >= 2)
    ) {
      return;
    }

    if (strokeStateRef.current.panning) {
      if (
        nativeEv.pointerType === 'mouse' &&
        strokeStateRef.current.sawButtonsNonZero &&
        (nativeEv.buttons & 1) === 0 &&
        (nativeEv.buttons & 4) === 0
      ) {
        strokeStateRef.current.panning = false;
        return;
      }
      onChangePan({
        x: strokeStateRef.current.panOrigin.x + (nativeEv.clientX - strokeStateRef.current.panStart.x),
        y: strokeStateRef.current.panOrigin.y + (nativeEv.clientY - strokeStateRef.current.panStart.y),
      });
      return;
    }

    // Auto-release if mouse button was released outside iframe/browser tab so stroke never sticks
    if (
      nativeEv.pointerType === 'mouse' &&
      strokeStateRef.current.sawButtonsNonZero &&
      (nativeEv.buttons & 1) === 0 &&
      strokeStateRef.current.active
    ) {
      processPointerUp(nativeEv);
      return;
    }

    const ptRaw = mapPointer(
      nativeEv.clientX,
      nativeEv.clientY,
      nativeEv.pressure,
      nativeEv.pointerType,
      nativeEv.tiltX,
      nativeEv.tiltY
    );

    if (tool === 'curve' && curveStep) {
      const pCanvas = previewCanvasRef.current;
      const pCtx = pCanvas?.getContext('2d');
      if (pCtx) {
        pCtx.clearRect(0, 0, width, height);
        pCtx.save();
        pCtx.strokeStyle = color;
        pCtx.lineWidth = Math.max(1, brush.size);
        pCtx.globalAlpha = brush.opacity;
        pCtx.lineCap = 'round';
        pCtx.beginPath();
        pCtx.moveTo(curveStep.start.x, curveStep.start.y);
        pCtx.quadraticCurveTo(ptRaw.x, ptRaw.y, curveStep.end.x, curveStep.end.y);
        pCtx.stroke();
        pCtx.restore();
      }
      return;
    }

    if (!strokeStateRef.current.active) return;

    if (
      strokeStateRef.current.pointerId !== null &&
      nativeEv.pointerId !== strokeStateRef.current.pointerId
    ) {
      return;
    }

    if (tool === 'lasso') {
      strokeStateRef.current.lassoPoints.push({ x: ptRaw.x, y: ptRaw.y });
      onChangeLassoPolygon([...strokeStateRef.current.lassoPoints]);
      return;
    }

    const isShapeOrEffect = [
      'line',
      'rect',
      'circle',
      'polygon',
      'curve',
      'focusLines',
      'speedLines',
    ].includes(tool);

    if (isShapeOrEffect && strokeStateRef.current.startPoint) {
      const pCanvas = previewCanvasRef.current;
      const pCtx = pCanvas?.getContext('2d');
      if (pCtx) {
        pCtx.clearRect(0, 0, width, height);
        const targetTool = tool === 'curve' ? 'line' : tool;
        drawShapeToCtx(pCtx, targetTool, strokeStateRef.current.startPoint, ptRaw);
      }
      return;
    }

    const target = getActiveLayerContext();
    if (!target) {
      rollbackInProgressStroke();
      return;
    }

    // Use high-frequency coalesced stylus events if available, guarding against malformed samples
    const coalescedRaw =
      typeof nativeEv.getCoalescedEvents === 'function' ? nativeEv.getCoalescedEvents() : [];
    const validCoalesced = coalescedRaw.filter(
      (s) =>
        (s.pointerId === undefined || s.pointerId === nativeEv.pointerId) &&
        !(s.clientX === 0 && s.clientY === 0 && (nativeEv.clientX !== 0 || nativeEv.clientY !== 0))
    );
    const samples = validCoalesced.length > 0 ? validCoalesced : [nativeEv];

    const useTaper = brush.taperEnabled && TAPERABLE_TOOLS.includes(tool);

    for (const sample of samples) {
      const sRaw = mapPointer(
        sample.clientX,
        sample.clientY,
        sample.pressure,
        sample.pointerType || nativeEv.pointerType,
        sample.tiltX ?? nativeEv.tiltX,
        sample.tiltY ?? nativeEv.tiltY
      );
      const guided = applyGuideSnap(strokeStateRef.current.anchorPoint, sRaw);
      const roped = stabilizeRopePoint(
        strokeStateRef.current.ropePoint,
        guided,
        brush.stabilizerRope
      );
      strokeStateRef.current.ropePoint = roped;

      let effectivePt = roped;
      if (
        (sample.pointerType || nativeEv.pointerType) === 'mouse' &&
        (tool === 'gpen' || tool === 'marupen' || tool === 'pencil')
      ) {
        const now = performance.now();
        const dt = Math.max(1, now - strokeStateRef.current.lastTimestamp);
        const prev = strokeStateRef.current.lastPoint ?? roped;
        const dist = Math.hypot(roped.x - prev.x, roped.y - prev.y);
        const speed = dist / dt;
        const dynamicP = Math.max(0.22, Math.min(0.95, 0.85 - speed * 0.2));
        effectivePt = { ...roped, pressure: dynamicP };
        strokeStateRef.current.lastTimestamp = now;
      }

      const smoothed = smoothPoint(strokeStateRef.current.lastPoint, effectivePt, brush.smoothing);
      if (useTaper) {
        // Measure distance from the last STORED point so slow/high-Hz smoothed strokes never drop points
        const stored = strokeStateRef.current.strokePoints;
        const lastStored = stored[stored.length - 1];
        if (!lastStored || Math.hypot(smoothed.x - lastStored.x, smoothed.y - lastStored.y) >= 1.2) {
          stored.push(smoothed);
        }
      } else if (strokeStateRef.current.lastPoint) {
        drawSegment(target.ctx, strokeStateRef.current.lastPoint, smoothed, tool, target.layer.alphaLock);
      }
      strokeStateRef.current.lastPoint = smoothed;
    }

    if (useTaper) {
      scheduleTaperPreview(tool);
    } else {
      compositeLayers();
    }
  };

  const processPointerCancel = (nativeEv: PointerEvent) => {
    if (
      nativeEv.pointerType === 'touch' &&
      strokeStateRef.current.active &&
      strokeStateRef.current.pointerType === 'pen'
    ) {
      return;
    }
    if (nativeEv.pointerType === 'touch') {
      handleTouchPointerUpOrCancel(
        touchGestureRef.current,
        nativeEv.pointerId,
        performance.now(),
        true
      );
    }
    if (
      !strokeStateRef.current.active ||
      strokeStateRef.current.pointerId === null ||
      nativeEv.pointerId === strokeStateRef.current.pointerId
    ) {
      rollbackInProgressStroke();
    }
  };

  const processPointerUp = (nativeEv: PointerEvent) => {
    if (
      nativeEv.pointerType === 'touch' &&
      strokeStateRef.current.active &&
      strokeStateRef.current.pointerType === 'pen'
    ) {
      return;
    }

    if (nativeEv.pointerType === 'touch') {
      const upRes = handleTouchPointerUpOrCancel(
        touchGestureRef.current,
        nativeEv.pointerId,
        performance.now(),
        false
      );

      if (upRes.gestureAction === 'undo') {
        rollbackInProgressStroke();
        onUndoGesture?.();
        return;
      }
      if (upRes.gestureAction === 'redo') {
        rollbackInProgressStroke();
        onRedoGesture?.();
        return;
      }
      if (!upRes.allowCommitStrokeOrTap) {
        rollbackInProgressStroke();
        return;
      }
      if (pendingTouchTapRef.current) {
        const tap = pendingTouchTapRef.current;
        pendingTouchTapRef.current = null;
        executeTapTool(tap.tool, tap.pt);
        return;
      }
    }

    if (strokeStateRef.current.panning) {
      strokeStateRef.current.panning = false;
      strokeStateRef.current.pointerId = null;
      strokeStateRef.current.pointerType = '';
      strokeStateRef.current.sawButtonsNonZero = false;
      preStrokeSnapshotRef.current = null;
      return;
    }

    if (!strokeStateRef.current.active) {
      preStrokeSnapshotRef.current = null;
      return;
    }

    if (
      strokeStateRef.current.pointerId !== null &&
      nativeEv.pointerId !== strokeStateRef.current.pointerId
    ) {
      return;
    }

    const pt = mapPointer(
      nativeEv.clientX,
      nativeEv.clientY,
      nativeEv.pressure,
      nativeEv.pointerType,
      nativeEv.tiltX,
      nativeEv.tiltY
    );
    const startPt = strokeStateRef.current.startPoint;
    const anchorPt = strokeStateRef.current.anchorPoint;
    const ropePt = strokeStateRef.current.ropePoint;
    const lastPt = strokeStateRef.current.lastPoint;
    const capturedPoints = strokeStateRef.current.strokePoints;

    strokeStateRef.current.active = false;
    strokeStateRef.current.pointerId = null;
    strokeStateRef.current.pointerType = '';
    strokeStateRef.current.sawButtonsNonZero = false;
    strokeStateRef.current.strokePoints = [];
    preStrokeSnapshotRef.current = null;
    setIsDrawing(false);

    if (tool === 'lasso') {
      if (strokeStateRef.current.lassoPoints.length < 3) {
        onChangeLassoPolygon([]);
      }
      return;
    }

    if (tool === 'curve' && startPt) {
      setCurveStep({
        start: { x: startPt.x, y: startPt.y },
        end: { x: pt.x, y: pt.y },
      });
      return;
    }

    const isShapeOrEffect = [
      'line',
      'rect',
      'circle',
      'polygon',
      'focusLines',
      'speedLines',
    ].includes(tool);

    const isFreehand = [
      'pencil',
      'brush',
      'watercolor',
      'marker',
      'airbrush',
      'calligraphy',
      'eraser',
      'gpen',
      'marupen',
      'kabura',
      'screentone',
    ].includes(tool);

    if (isShapeOrEffect && startPt) {
      clearPreview();
      const target = getActiveLayerContext();
      if (target) {
        drawShapeToCtx(target.ctx, tool, startPt, pt);
        compositeLayers();
      }
    } else if (brush.taperEnabled && TAPERABLE_TOOLS.includes(tool)) {
      clearPreview();
      const target = getActiveLayerContext();
      if (target) {
        const guided = applyGuideSnap(anchorPt, pt);
        const roped = stabilizeRopePoint(ropePt, guided, brush.stabilizerRope);
        const tailEnd = lastPt
          ? smoothPoint(lastPt, roped, Math.min(brush.smoothing, 0.25))
          : roped;
        const lastStored = capturedPoints[capturedPoints.length - 1];
        if (!lastStored || Math.hypot(tailEnd.x - lastStored.x, tailEnd.y - lastStored.y) >= 0.4) {
          capturedPoints.push(tailEnd);
        }
        const finalPts = capturedPoints.length > 0 ? capturedPoints : [tailEnd];
        renderTaperedStroke(target.ctx, finalPts, tool, target.layer.alphaLock);
        compositeLayers();
      }
    } else if (isFreehand && lastPt) {
      const target = getActiveLayerContext();
      if (target) {
        const guided = applyGuideSnap(anchorPt, pt);
        const roped = stabilizeRopePoint(ropePt, guided, brush.stabilizerRope);
        const tailEnd = smoothPoint(lastPt, roped, Math.min(brush.smoothing, 0.25));
        if (Math.hypot(tailEnd.x - lastPt.x, tailEnd.y - lastPt.y) >= 0.5) {
          drawSegment(target.ctx, lastPt, tailEnd, tool, target.layer.alphaLock);
          compositeLayers();
        }
      }
    }

    const toolLabels: Partial<Record<ToolId, string>> = {
      pencil: 'Trazo con lápiz',
      brush: 'Trazo con pincel',
      watercolor: 'Acuarela',
      marker: 'Marcador',
      airbrush: 'Aerógrafo',
      calligraphy: 'Caligrafía',
      eraser: 'Borrador',
      gpen: 'Plumilla G-Pen',
      marupen: 'Plumilla Maru-Pen',
      kabura: 'Plumilla Kabura',
      screentone: 'Trama manga',
      line: 'Línea',
      rect: 'Rectángulo',
      circle: 'Círculo',
      polygon: 'Polígono',
      focusLines: 'Líneas de enfoque',
      speedLines: 'Líneas de velocidad',
    };
    onCommitHistory(toolLabels[tool] ?? 'Dibujo');
  };

  rollbackRef.current = rollbackInProgressStroke;
  windowPointerHandlersRef.current = {
    move: processPointerMove,
    up: processPointerUp,
    cancel: processPointerCancel,
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    handledNativeEventsRef.current.add(e.nativeEvent);
    processPointerMove(e.nativeEvent as PointerEvent);
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    handledNativeEventsRef.current.add(e.nativeEvent);
    processPointerCancel(e.nativeEvent as PointerEvent);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    handledNativeEventsRef.current.add(e.nativeEvent);
    processPointerUp(e.nativeEvent as PointerEvent);
  };

  const filterStyle =
    colorFilter === 'grayscale'
      ? 'grayscale(100%)'
      : colorFilter === 'bw'
      ? 'url(#manga-bw-threshold)'
      : undefined;

  return (
    <div
      ref={viewportRef}
      data-testid="canvas-viewport"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      className={`relative flex-1 h-full overflow-hidden touch-none select-none flex items-center justify-center bg-neutral-200/75 dark:bg-neutral-900 ${
        spacePanning || tool === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
      }`}
    >
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <filter id="manga-bw-threshold">
            <feColorMatrix
              type="matrix"
              values="0.3333 0.3333 0.3333 0 0  0.3333 0.3333 0.3333 0 0  0.3333 0.3333 0.3333 0 0  0 0 0 1 0"
            />
            <feComponentTransfer>
              <feFuncR type="discrete" tableValues="0 1" />
              <feFuncG type="discrete" tableValues="0 1" />
              <feFuncB type="discrete" tableValues="0 1" />
            </feComponentTransfer>
          </filter>
        </defs>
      </svg>

      <div
        style={{
          width,
          height,
          transform: `translate(${pan.x}px, ${pan.y}px) rotate(${rotationDeg}deg) scale(${
            flippedH ? -zoom : zoom
          }, ${zoom})`,
          transformOrigin: 'center center',
        }}
        className="relative shrink-0 touch-none shadow-[0_12px_40px_rgba(15,23,42,0.16)] dark:shadow-[0_16px_48px_rgba(0,0,0,0.55)] ring-1 ring-neutral-300 dark:ring-neutral-700 canvas-checkerboard"
      >
        <canvas
          ref={displayCanvasRef}
          data-testid="main-canvas"
          width={width}
          height={height}
          style={{ filter: filterStyle }}
          className="block w-full h-full touch-none pointer-events-none"
        />
        <canvas
          ref={previewCanvasRef}
          width={width}
          height={height}
          className="absolute inset-0 w-full h-full touch-none pointer-events-none"
        />

        <CanvasOverlays
          width={width}
          height={height}
          guideType={guideType}
          perspective={perspective}
          onUpdatePerspective={onUpdatePerspective}
          showPrintGuides={showPrintGuides}
          proportionGuide={proportionGuide}
          proportionOpacity={proportionOpacity}
          exerciseId={exerciseId}
          tracing={tracing}
          showMannequin={showMannequin}
          mannequin={mannequin}
          mannequinOpacity={mannequinOpacity}
          onUpdateMannequin={onUpdateMannequin}
          speechItems={speechItems}
          selectedSpeechId={selectedSpeechId}
          onSelectSpeech={onSelectSpeech}
          onUpdateSpeech={onUpdateSpeech}
          lassoPolygon={lassoPolygon}
          zoom={zoom}
          isDrawing={isDrawing}
        />
      </div>

      {curveStep && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-neutral-900 text-white text-xs font-medium px-3 py-1.5 rounded-lg shadow-md pointer-events-none">
          Mueve el cursor para curvar la línea y haz clic para fijar · Esc para cancelar
        </div>
      )}
    </div>
  );
};
