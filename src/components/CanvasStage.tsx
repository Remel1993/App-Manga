import React, { useEffect, useRef, useState } from 'react';
import { Lock, Magnet, Redo2, RotateCcw, Undo2, Unlock, X } from 'lucide-react';
import type {
  BrushSettings,
  ColorFilterMode,
  ExerciseId,
  GuideType,
  LayerMeta,
  MannequinJoints,
  OverlayGuideTransform,
  PerspectiveState,
  Point,
  ProportionGuideType,
  SpeechItem,
  ToolId,
  TracingConfig,
  TransformBoxInfo,
  TransformControlInfo,
} from '../types/studio';
import {
  blendRgbaPixelSourceOver,
  computeMagicWandMask,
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
import { CanvasOverlays, type TransformHandleMode } from './CanvasOverlays';

export interface CanvasTransformApi {
  startTransform: () => void;
  updateTransform: (patch: { scalePct?: number; angleDeg?: number }) => void;
  commitTransform: () => void;
  cancelTransform: () => void;
}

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
  bwThreshold: number;
  zoom: number;
  pan: { x: number; y: number };
  rotationDeg: number;
  flippedH: boolean;
  onChangeZoom: (z: number) => void;
  onChangePan: (p: { x: number; y: number }) => void;
  onChangeRotation: (r: number) => void;
  onPickColor: (hex: string) => void;
  onCommitHistory: (label: string) => void;
  onUndoGesture?: () => void;
  onRedoGesture?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  leftHanded?: boolean;
  guideType: GuideType;
  perspective: PerspectiveState;
  onUpdatePerspective: (next: PerspectiveState) => void;
  showPrintGuides: boolean;
  proportionGuide: ProportionGuideType;
  proportionOpacity: number;
  proportionTransform: OverlayGuideTransform;
  onUpdateProportionTransform: (next: OverlayGuideTransform) => void;
  onToggleProportionLock?: () => void;
  exerciseId: ExerciseId;
  exerciseTransform: OverlayGuideTransform;
  onUpdateExerciseTransform: (next: OverlayGuideTransform) => void;
  onToggleExerciseLock?: () => void;
  tracing: TracingConfig;
  showMannequin: boolean;
  mannequin: MannequinJoints;
  mannequinOpacity: number;
  mannequinLocked: boolean;
  onUpdateMannequin: (next: MannequinJoints) => void;
  onToggleMannequinLock?: () => void;
  onCloseMannequin?: () => void;
  onClearGuide?: () => void;
  onToggleSnapToGuide?: () => void;
  onClearProportionGuide?: () => void;
  onClearExercise?: () => void;
  onClearPrintGuides?: () => void;
  onHideTracing?: () => void;
  onClearSelection?: () => void;
  onResetRotation?: () => void;
  speechItems: SpeechItem[];
  selectedSpeechId: string | null;
  onSelectSpeech: (id: string | null) => void;
  onAddSpeechItem: (x: number, y: number, kind: 'bubble' | 'onomatopoeia') => void;
  onUpdateSpeech: (id: string, patch: Partial<SpeechItem>) => void;
  lassoPolygon: Array<{ x: number; y: number }>;
  onChangeLassoPolygon: (poly: Array<{ x: number; y: number }>) => void;
  selectionMask: Uint8Array | null;
  onChangeSelectionMask: (mask: Uint8Array | null) => void;
  onTransformStateChange?: (info: TransformControlInfo | null) => void;
  transformApiRef?: React.MutableRefObject<CanvasTransformApi | null>;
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
  bwThreshold,
  zoom,
  pan,
  rotationDeg,
  flippedH,
  onChangeZoom,
  onChangePan,
  onChangeRotation,
  onPickColor,
  onCommitHistory,
  onUndoGesture,
  onRedoGesture,
  canUndo = false,
  canRedo = false,
  leftHanded = false,
  guideType,
  perspective,
  onUpdatePerspective,
  showPrintGuides,
  proportionGuide,
  proportionOpacity,
  proportionTransform,
  onUpdateProportionTransform,
  onToggleProportionLock,
  exerciseId,
  exerciseTransform,
  onUpdateExerciseTransform,
  onToggleExerciseLock,
  tracing,
  showMannequin,
  mannequin,
  mannequinOpacity,
  mannequinLocked,
  onUpdateMannequin,
  onToggleMannequinLock,
  onCloseMannequin,
  onClearGuide,
  onToggleSnapToGuide,
  onClearProportionGuide,
  onClearExercise,
  onClearPrintGuides,
  onHideTracing,
  onClearSelection,
  onResetRotation,
  speechItems,
  selectedSpeechId,
  onSelectSpeech,
  onAddSpeechItem,
  onUpdateSpeech,
  lassoPolygon,
  onChangeLassoPolygon,
  selectionMask,
  onChangeSelectionMask,
  onTransformStateChange,
  transformApiRef,
  onNotifyBlocked,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const selectionOverlayRef = useRef<HTMLCanvasElement>(null);
  const maskAlphaCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const clipScratchRef = useRef<HTMLCanvasElement | null>(null);

  const [isDrawing, setIsDrawing] = useState(false);
  const [spacePanning, setSpacePanning] = useState(false);
  const previewScale = width * height <= 3_800_000 ? 2 : 1.5;
  const brushRingRef = useRef<HTMLDivElement>(null);
  const stabilizerSvgRef = useRef<SVGSVGElement>(null);
  const stabilizerLineRef = useRef<SVGLineElement>(null);
  const stabilizerDotRef = useRef<SVGCircleElement>(null);
  const pencilGrainCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const viewportRectRef = useRef<{ left: number; top: number; width: number; height: number } | null>(null);
  const [transformBox, setTransformBox] = useState<TransformBoxInfo | null>(null);
  const [curveStep, setCurveStep] = useState<{
    start: { x: number; y: number };
    end: { x: number; y: number };
  } | null>(null);

  const smudgeCarryRef = useRef<{
    r: Float32Array;
    g: Float32Array;
    b: Float32Array;
    a: Float32Array;
    radius: number;
  } | null>(null);

  const maskPreStrokeRef = useRef<{
    layerId: string;
    imageData: ImageData;
  } | null>(null);

  const floatingTransformRef = useRef<{
    layerId: string;
    preLayerSnapshot: ImageData;
    patchCanvas: HTMLCanvasElement;
    origW: number;
    origH: number;
    cx: number;
    cy: number;
    scaleX: number;
    scaleY: number;
    angleDeg: number;
  } | null>(null);

  const strokeStateRef = useRef<{
    active: boolean;
    lastPoint: Point | null;
    smoothCurvePrev: Point | null;
    smoothCurveMid: Point | null;
    lastPreviewPoint: Point | null;
    previewDist: number;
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
    smoothCurvePrev: null,
    smoothCurveMid: null,
    lastPreviewPoint: null,
    previewDist: 0,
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
  const captureTouchDownEventsRef = useRef<WeakSet<Event>>(new WeakSet());
  const cancelOverlayDragRef = useRef<(() => void) | null>(null);
  const overlayDragActiveRef = useRef<boolean>(false);
  const overlayDragPointerIdRef = useRef<number | null>(null);
  const overlayDragPointerTypeRef = useRef<string>('');
  const overlayTouchStartedRef = useRef<boolean>(false);
  const wheelViewRef = useRef({ zoom, pan, onChangeZoom, onChangePan });
  wheelViewRef.current = { zoom, pan, onChangeZoom, onChangePan };
  const previewRafRef = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        setSpacePanning(true);
      }
      if (e.key === 'Escape') {
        if (floatingTransformRef.current) {
          cancelTransform();
          return;
        }
        if (curveStep) {
          setCurveStep(null);
          clearPreview();
        }
        if (lassoPolygon.length > 0) {
          onChangeLassoPolygon([]);
        }
        if (selectionMask) {
          onChangeSelectionMask(null);
        }
      }
      if (e.key === 'Enter' && floatingTransformRef.current && !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        commitTransform();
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
  }, [curveStep, lassoPolygon.length, selectionMask]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onNativeWheel = (e: WheelEvent) => {
      if (overlayDragActiveRef.current) {
        e.preventDefault();
        return;
      }
      const { zoom: curZoom, pan: curPan, onChangeZoom: setZ, onChangePan: setP } = wheelViewRef.current;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const rect = el.getBoundingClientRect();
        const dx = e.clientX - (rect.left + rect.width / 2);
        const dy = e.clientY - (rect.top + rect.height / 2);
        const factor = Math.exp(-e.deltaY * 0.0022);
        const nextZoom = Math.max(0.1, Math.min(32, Number((curZoom * factor).toFixed(4))));
        if (nextZoom !== curZoom) {
          const ratio = nextZoom / curZoom;
          const nextPan = {
            x: dx - (dx - curPan.x) * ratio,
            y: dy - (dy - curPan.y) * ratio,
          };
          wheelViewRef.current.zoom = nextZoom;
          wheelViewRef.current.pan = nextPan;
          setZ(nextZoom);
          setP(nextPan);
        }
      } else {
        const nextPan = {
          x: curPan.x - e.deltaX * 0.6,
          y: curPan.y - e.deltaY * 0.6,
        };
        wheelViewRef.current.pan = nextPan;
        setP(nextPan);
      }
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    const updateRect = () => {
      const r = el.getBoundingClientRect();
      viewportRectRef.current = { left: r.left, top: r.top, width: r.width, height: r.height };
    };
    updateRect();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateRect);
      ro.observe(el);
    }
    window.addEventListener('resize', updateRect);
    return () => {
      el.removeEventListener('wheel', onNativeWheel);
      window.removeEventListener('resize', updateRect);
      ro?.disconnect();
    };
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
      overlayTouchStartedRef.current = false;
      overlayDragActiveRef.current = false;
      overlayDragPointerIdRef.current = null;
      overlayDragPointerTypeRef.current = '';
      cancelOverlayDragRef.current?.();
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
    if (tool !== 'curve' && curveStep) {
      setCurveStep(null);
      clearPreview();
    }
    if (tool !== 'transform' && floatingTransformRef.current) {
      commitTransform();
    }
  }, [tool, activeLayerId]);

  const cancelScheduledPreview = () => {
    if (previewRafRef.current !== null) {
      cancelAnimationFrame(previewRafRef.current);
      previewRafRef.current = null;
    }
  };

  const getPreviewCtx = (): CanvasRenderingContext2D | null => {
    const pCanvas = previewCanvasRef.current;
    const pCtx = pCanvas?.getContext('2d');
    if (!pCanvas || !pCtx) return null;
    pCtx.setTransform(previewScale, 0, 0, previewScale, 0, 0);
    pCtx.imageSmoothingEnabled = true;
    pCtx.imageSmoothingQuality = 'high';
    return pCtx;
  };

  const clearPreview = () => {
    cancelScheduledPreview();
    const pCanvas = previewCanvasRef.current;
    if (!pCanvas) return;
    pCanvas.style.opacity = '1';
    const pCtx = pCanvas.getContext('2d');
    if (pCtx) {
      pCtx.setTransform(1, 0, 0, 1, 0, 0);
      pCtx.clearRect(0, 0, pCanvas.width, pCanvas.height);
    }
  };

  const hideStabilizerOverlay = () => {
    if (stabilizerSvgRef.current) {
      stabilizerSvgRef.current.style.opacity = '0';
    }
  };

  const updateStabilizerOverlay = (nibPt: { x: number; y: number }, cursorPt: { x: number; y: number }) => {
    const svg = stabilizerSvgRef.current;
    const line = stabilizerLineRef.current;
    const dot = stabilizerDotRef.current;
    const rect = viewportRectRef.current;
    if (!svg || !line || !dot || !rect || brush.stabilizerRope <= 0) {
      hideStabilizerOverlay();
      return;
    }
    const rad = (rotationDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const toViewport = (pt: { x: number; y: number }) => {
      const ux = (pt.x - width / 2) * zoom * (flippedH ? -1 : 1);
      const uy = (pt.y - height / 2) * zoom;
      return {
        x: rect.width / 2 + pan.x + ux * cos - uy * sin,
        y: rect.height / 2 + pan.y + ux * sin + uy * cos,
      };
    };
    const pNib = toViewport(nibPt);
    const pCur = toViewport(cursorPt);
    line.setAttribute('x1', pNib.x.toFixed(1));
    line.setAttribute('y1', pNib.y.toFixed(1));
    line.setAttribute('x2', pCur.x.toFixed(1));
    line.setAttribute('y2', pCur.y.toFixed(1));
    dot.setAttribute('cx', pNib.x.toFixed(1));
    dot.setAttribute('cy', pNib.y.toFixed(1));
    svg.style.opacity = '1';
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
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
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

  // Render Magic Wand selection mask overlay & hardware clipping alpha canvas
  useEffect(() => {
    const overlay = selectionOverlayRef.current;
    const oCtx = overlay?.getContext('2d');
    if (!oCtx || !overlay) return;
    oCtx.clearRect(0, 0, width, height);

    if (!selectionMask || selectionMask.length !== width * height) {
      maskAlphaCanvasRef.current = null;
      return;
    }

    if (
      !maskAlphaCanvasRef.current ||
      maskAlphaCanvasRef.current.width !== width ||
      maskAlphaCanvasRef.current.height !== height
    ) {
      maskAlphaCanvasRef.current = document.createElement('canvas');
      maskAlphaCanvasRef.current.width = width;
      maskAlphaCanvasRef.current.height = height;
    }
    const alphaCtx = maskAlphaCanvasRef.current.getContext('2d');
    const alphaImg = new ImageData(width, height);
    const overImg = new ImageData(width, height);
    const ad = alphaImg.data;
    const od = overImg.data;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        if (!selectionMask[p]) continue;
        const i = p * 4;
        ad[i] = 255;
        ad[i + 1] = 255;
        ad[i + 2] = 255;
        ad[i + 3] = 255;

        const isEdge =
          x === 0 ||
          x === width - 1 ||
          y === 0 ||
          y === height - 1 ||
          !selectionMask[p - 1] ||
          !selectionMask[p + 1] ||
          !selectionMask[p - width] ||
          !selectionMask[p + width];

        if (isEdge) {
          const dash = ((x + y) >> 2) % 2 === 0;
          od[i] = dash ? 37 : 255;
          od[i + 1] = dash ? 99 : 255;
          od[i + 2] = dash ? 235 : 255;
          od[i + 3] = 235;
        } else {
          od[i] = 37;
          od[i + 1] = 99;
          od[i + 2] = 235;
          od[i + 3] = 42;
        }
      }
    }
    alphaCtx?.putImageData(alphaImg, 0, 0);
    oCtx.putImageData(overImg, 0, 0);
  }, [selectionMask, width, height]);

  const applyLassoClip = (ctx: CanvasRenderingContext2D) => {
    if (lassoPolygon.length > 2) {
      ctx.beginPath();
      ctx.moveTo(lassoPolygon[0].x, lassoPolygon[0].y);
      for (let i = 1; i < lassoPolygon.length; i++) {
        ctx.lineTo(lassoPolygon[i].x, lassoPolygon[i].y);
      }
      ctx.closePath();
      ctx.clip();
    }
  };

  const enforceSelectionMaskRect = (
    ctx: CanvasRenderingContext2D,
    preImg: ImageData,
    rx = 0,
    ry = 0,
    rw = width,
    rh = height
  ) => {
    if (!selectionMask || selectionMask.length !== width * height) return;
    const x0 = Math.max(0, Math.floor(rx));
    const y0 = Math.max(0, Math.floor(ry));
    const x1 = Math.min(width, Math.ceil(rx + rw));
    const y1 = Math.min(height, Math.ceil(ry + rh));
    if (x1 <= x0 || y1 <= y0) return;
    const boxW = x1 - x0;
    const boxH = y1 - y0;
    const cur = ctx.getImageData(x0, y0, boxW, boxH);
    const cd = cur.data;
    const pd = preImg.data;
    for (let yy = 0; yy < boxH; yy++) {
      const cy = y0 + yy;
      for (let xx = 0; xx < boxW; xx++) {
        const cx = x0 + xx;
        const p = cy * width + cx;
        if (selectionMask[p] === 0) {
          const ci = (yy * boxW + xx) * 4;
          const pi = p * 4;
          cd[ci] = pd[pi];
          cd[ci + 1] = pd[pi + 1];
          cd[ci + 2] = pd[pi + 2];
          cd[ci + 3] = pd[pi + 3];
        }
      }
    }
    ctx.putImageData(cur, x0, y0);
  };

  // Floating Transform Helpers
  const renderTransformPreview = (ft: NonNullable<typeof floatingTransformRef.current>) => {
    const pCtx = getPreviewCtx();
    if (pCtx && previewCanvasRef.current) {
      clearPreview();
      pCtx.setTransform(previewScale, 0, 0, previewScale, 0, 0);
      pCtx.save();
      pCtx.translate(ft.cx, ft.cy);
      pCtx.rotate((ft.angleDeg * Math.PI) / 180);
      pCtx.scale(ft.scaleX, ft.scaleY);
      pCtx.drawImage(ft.patchCanvas, -ft.origW / 2, -ft.origH / 2);
      pCtx.restore();
    }
    setTransformBox({
      cx: ft.cx,
      cy: ft.cy,
      width: ft.origW,
      height: ft.origH,
      scaleX: ft.scaleX,
      scaleY: ft.scaleY,
      angleDeg: ft.angleDeg,
    });
    onTransformStateChange?.({
      active: true,
      scalePct: Math.round(((ft.scaleX + ft.scaleY) / 2) * 100),
      angleDeg: Math.round(ft.angleDeg),
    });
  };

  const startTransform = () => {
    if (floatingTransformRef.current) return;
    const target = getActiveLayerContext();
    if (!target) return;
    const srcImg = target.ctx.getImageData(0, 0, width, height);
    const preLayerSnapshot = new ImageData(new Uint8ClampedArray(srcImg.data), width, height);
    const hasMask = Boolean(selectionMask && selectionMask.length === width * height);
    const hasLasso = lassoPolygon.length > 2;

    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    const included = new Uint8Array(width * height);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        if (srcImg.data[p * 4 + 3] === 0) continue;
        if (hasMask && selectionMask![p] === 0) continue;
        if (hasLasso && !isPointInPolygon(x, y, lassoPolygon)) continue;
        included[p] = 1;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }

    if (maxX < minX || maxY < minY) {
      onNotifyBlocked?.('La capa o selección actual no tiene contenido para transformar.');
      return;
    }

    const patchW = maxX - minX + 1;
    const patchH = maxY - minY + 1;
    const patchCanvas = document.createElement('canvas');
    patchCanvas.width = patchW;
    patchCanvas.height = patchH;
    const patchCtx = patchCanvas.getContext('2d')!;
    const patchImg = patchCtx.createImageData(patchW, patchH);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const p = y * width + x;
        if (!included[p]) continue;
        const si = p * 4;
        const di = ((y - minY) * patchW + (x - minX)) * 4;
        patchImg.data[di] = srcImg.data[si];
        patchImg.data[di + 1] = srcImg.data[si + 1];
        patchImg.data[di + 2] = srcImg.data[si + 2];
        patchImg.data[di + 3] = srcImg.data[si + 3];
        srcImg.data[si] = 0;
        srcImg.data[si + 1] = 0;
        srcImg.data[si + 2] = 0;
        srcImg.data[si + 3] = 0;
      }
    }

    target.ctx.putImageData(srcImg, 0, 0);
    patchCtx.putImageData(patchImg, 0, 0);
    compositeLayers();

    const ft = {
      layerId: target.layer.id,
      preLayerSnapshot,
      patchCanvas,
      origW: patchW,
      origH: patchH,
      cx: minX + patchW / 2,
      cy: minY + patchH / 2,
      scaleX: 1,
      scaleY: 1,
      angleDeg: 0,
    };
    floatingTransformRef.current = ft;
    renderTransformPreview(ft);
  };

  const updateTransformControls = (patch: { scalePct?: number; angleDeg?: number }) => {
    const ft = floatingTransformRef.current;
    if (!ft) return;
    if (patch.scalePct !== undefined) {
      const s = Math.max(0.2, Math.min(3.5, patch.scalePct / 100));
      ft.scaleX = s;
      ft.scaleY = s;
    }
    if (patch.angleDeg !== undefined) {
      ft.angleDeg = patch.angleDeg;
    }
    renderTransformPreview(ft);
  };

  const commitTransform = () => {
    const ft = floatingTransformRef.current;
    if (!ft) return;
    const c = layerCanvasesRef.current.get(ft.layerId);
    const ctx = c?.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      const layer = layers.find((l) => l.id === ft.layerId);
      ctx.save();
      if (layer?.alphaLock) ctx.globalCompositeOperation = 'source-atop';
      ctx.translate(ft.cx, ft.cy);
      ctx.rotate((ft.angleDeg * Math.PI) / 180);
      ctx.scale(ft.scaleX, ft.scaleY);
      ctx.drawImage(ft.patchCanvas, -ft.origW / 2, -ft.origH / 2);
      ctx.restore();
    }
    floatingTransformRef.current = null;
    clearPreview();
    setTransformBox(null);
    onTransformStateChange?.(null);
    compositeLayers();
    onCommitHistory('Transformar');
  };

  const cancelTransform = () => {
    const ft = floatingTransformRef.current;
    if (!ft) return;
    const c = layerCanvasesRef.current.get(ft.layerId);
    const ctx = c?.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      ctx.putImageData(ft.preLayerSnapshot, 0, 0);
    }
    floatingTransformRef.current = null;
    clearPreview();
    setTransformBox(null);
    onTransformStateChange?.(null);
    compositeLayers();
  };

  if (transformApiRef) {
    transformApiRef.current = {
      startTransform,
      updateTransform: updateTransformControls,
      commitTransform,
      cancelTransform,
    };
  }

  const handleTransformHandleDown = (mode: TransformHandleMode, e: React.PointerEvent) => {
    const ft = floatingTransformRef.current;
    if (!ft) return;
    overlayDragActiveRef.current = true;
    overlayDragPointerIdRef.current = e.pointerId;
    overlayDragPointerTypeRef.current = e.pointerType;
    const startPt = mapPointer(e.clientX, e.clientY, 0.5, e.pointerType);
    const initCx = ft.cx;
    const initCy = ft.cy;
    const initScaleX = ft.scaleX;
    const initScaleY = ft.scaleY;
    const initAngle = ft.angleDeg;
    const startDist = Math.max(8, Math.hypot(startPt.x - initCx, startPt.y - initCy));
    const startTheta = Math.atan2(startPt.y - initCy, startPt.x - initCx);

    const onMove = (ev: PointerEvent) => {
      const activeFt = floatingTransformRef.current;
      if (!activeFt) return;
      const curPt = mapPointer(ev.clientX, ev.clientY, 0.5, ev.pointerType);
      if (mode === 'move') {
        activeFt.cx = initCx + (curPt.x - startPt.x);
        activeFt.cy = initCy + (curPt.y - startPt.y);
      } else if (mode === 'rotate') {
        const curTheta = Math.atan2(curPt.y - initCy, curPt.x - initCx);
        let deg = Math.round(initAngle + ((curTheta - startTheta) * 180) / Math.PI);
        while (deg > 180) deg -= 360;
        while (deg < -180) deg += 360;
        activeFt.angleDeg = deg;
      } else {
        const curDist = Math.max(4, Math.hypot(curPt.x - initCx, curPt.y - initCy));
        const ratio = curDist / startDist;
        activeFt.scaleX = Math.max(0.15, Math.min(4, initScaleX * ratio));
        activeFt.scaleY = Math.max(0.15, Math.min(4, initScaleY * ratio));
      }
      renderTransformPreview(activeFt);
    };

    const onUp = () => {
      overlayDragActiveRef.current = false;
      overlayDragPointerIdRef.current = null;
      overlayDragPointerTypeRef.current = '';
      overlayTouchStartedRef.current = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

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
    let rect = viewportRectRef.current;
    if (!rect && viewportRef.current) {
      const r = viewportRef.current.getBoundingClientRect();
      rect = { left: r.left, top: r.top, width: r.width, height: r.height };
      viewportRectRef.current = rect;
    }
    rect = rect ?? {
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
      pressure = pointerType === 'touch' ? 0.72 : 0.65;
    } else if (pointerType === 'touch' && pressureRaw === 0.5) {
      pressure = 0.72;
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

  const initSmudgeCarry = (ctx: CanvasRenderingContext2D, pt: Point, radius: number) => {
    const r = Math.max(3, Math.round(radius));
    const side = r * 2 + 1;
    const len = side * side;
    const carry = {
      r: new Float32Array(len),
      g: new Float32Array(len),
      b: new Float32Array(len),
      a: new Float32Array(len),
      radius: r,
    };
    const bx = Math.max(0, Math.floor(pt.x - r));
    const by = Math.max(0, Math.floor(pt.y - r));
    const bx2 = Math.min(width - 1, Math.floor(pt.x + r));
    const by2 = Math.min(height - 1, Math.floor(pt.y + r));
    if (bx2 >= bx && by2 >= by) {
      const img = ctx.getImageData(bx, by, bx2 - bx + 1, by2 - by + 1);
      const bw = bx2 - bx + 1;
      for (let dy = -r; dy <= r; dy++) {
        const cy = Math.floor(pt.y) + dy;
        if (cy < by || cy > by2) continue;
        for (let dx = -r; dx <= r; dx++) {
          const cx = Math.floor(pt.x) + dx;
          if (cx < bx || cx > bx2) continue;
          const ci = (dy + r) * side + (dx + r);
          const pi = ((cy - by) * bw + (cx - bx)) * 4;
          carry.r[ci] = img.data[pi];
          carry.g[ci] = img.data[pi + 1];
          carry.b[ci] = img.data[pi + 2];
          carry.a[ci] = img.data[pi + 3];
        }
      }
    }
    smudgeCarryRef.current = carry;
  };

  const applySmudgeSegment = (
    ctx: CanvasRenderingContext2D,
    from: Point,
    to: Point,
    strokeW: number,
    alphaLock?: boolean
  ) => {
    if (!smudgeCarryRef.current) {
      initSmudgeCarry(ctx, from, strokeW / 2);
    }
    const carry = smudgeCarryRef.current;
    if (!carry) return;
    const r = carry.radius;
    const side = r * 2 + 1;
    const bx = Math.max(0, Math.floor(Math.min(from.x, to.x) - r - 2));
    const by = Math.max(0, Math.floor(Math.min(from.y, to.y) - r - 2));
    const bx2 = Math.min(width - 1, Math.ceil(Math.max(from.x, to.x) + r + 2));
    const by2 = Math.min(height - 1, Math.ceil(Math.max(from.y, to.y) + r + 2));
    if (bx2 < bx || by2 < by) return;

    const bw = bx2 - bx + 1;
    const bh = by2 - by + 1;
    const img = ctx.getImageData(bx, by, bw, bh);
    const data = img.data;
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const stepPx = Math.max(1.5, r * 0.35);
    const steps = Math.max(1, Math.ceil(dist / stepPx));
    const baseStrength = Math.min(0.86, 0.35 + brush.opacity * 0.5);
    const hasLasso = lassoPolygon.length > 2;

    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const sx = Math.round(from.x + (to.x - from.x) * t);
      const sy = Math.round(from.y + (to.y - from.y) * t);

      for (let dy = -r; dy <= r; dy++) {
        const py = sy + dy;
        if (py < by || py > by2) continue;
        for (let dx = -r; dx <= r; dx++) {
          const px = sx + dx;
          if (px < bx || px > bx2) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 > r * r) continue;
          if (hasLasso && !isPointInPolygon(px, py, lassoPolygon)) continue;

          const falloff = 1 - Math.sqrt(d2) / (r + 0.001);
          const blend = baseStrength * falloff;
          const ci = (dy + r) * side + (dx + r);
          const pi = ((py - by) * bw + (px - bx)) * 4;

          const daN = data[pi + 3] / 255;
          const caN = carry.a[ci] / 255;
          if (daN === 0 && caN === 0) continue;

          const pDr = data[pi] * daN;
          const pDg = data[pi + 1] * daN;
          const pDb = data[pi + 2] * daN;
          const pCr = carry.r[ci] * caN;
          const pCg = carry.g[ci] * caN;
          const pCb = carry.b[ci] * caN;

          const outA = daN * (1 - blend) + caN * blend;
          if (outA > 0.004) {
            data[pi] = Math.max(0, Math.min(255, Math.round((pDr * (1 - blend) + pCr * blend) / outA)));
            data[pi + 1] = Math.max(0, Math.min(255, Math.round((pDg * (1 - blend) + pCg * blend) / outA)));
            data[pi + 2] = Math.max(0, Math.min(255, Math.round((pDb * (1 - blend) + pCb * blend) / outA)));
          }
          if (!alphaLock) {
            data[pi + 3] = Math.max(0, Math.min(255, Math.round(outA * 255)));
          }

          // Update carry buffer gradually from canvas pixels
          carry.r[ci] = carry.r[ci] * 0.7 + data[pi] * 0.3;
          carry.g[ci] = carry.g[ci] * 0.7 + data[pi + 1] * 0.3;
          carry.b[ci] = carry.b[ci] * 0.7 + data[pi + 2] * 0.3;
          carry.a[ci] = carry.a[ci] * 0.7 + data[pi + 3] * 0.3;
        }
      }
    }
    ctx.putImageData(img, bx, by);
  };

  const isPencilToolId = (t: ToolId): boolean =>
    t === 'pencil' || t === 'bluepencil' || t === 'mechpencil';

  const getPencilGrainPattern = (
    ctx: CanvasRenderingContext2D,
    hexColor: string,
    pencilTool: ToolId,
    tier: 'light' | 'mid' | 'heavy'
  ): CanvasPattern | string => {
    const key = `${hexColor.toUpperCase()}|${pencilTool}|${tier}`;
    let tile = pencilGrainCacheRef.current.get(key);
    if (!tile) {
      const sz = 96;
      tile = document.createElement('canvas');
      tile.width = sz;
      tile.height = sz;
      const tCtx = tile.getContext('2d');
      if (tCtx) {
        const [r, g, b] = hexToRgba(hexColor);
        const img = tCtx.createImageData(sz, sz);
        const d = img.data;
        const threshold =
          pencilTool === 'mechpencil'
            ? tier === 'light'
              ? 0.22
              : tier === 'mid'
              ? 0.08
              : 0.0
            : pencilTool === 'bluepencil'
            ? tier === 'light'
              ? 0.5
              : tier === 'mid'
              ? 0.28
              : 0.12
            : tier === 'light'
            ? 0.46
            : tier === 'mid'
            ? 0.24
            : 0.08;
        const baseAlpha =
          pencilTool === 'mechpencil'
            ? tier === 'light'
              ? 0.64
              : tier === 'mid'
              ? 0.84
              : 0.96
            : pencilTool === 'bluepencil'
            ? tier === 'light'
              ? 0.34
              : tier === 'mid'
              ? 0.58
              : 0.82
            : tier === 'light'
            ? 0.42
            : tier === 'mid'
            ? 0.72
            : 0.94;

        for (let y = 0; y < sz; y++) {
          for (let x = 0; x < sz; x++) {
            const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
            const g1 = n - Math.floor(n);
            const fiber =
              (Math.sin(x * 0.42 + y * 0.18) * 0.5 + 0.5) * 0.32 +
              (Math.cos(x * 0.17 - y * 0.48) * 0.5 + 0.5) * 0.24;
            const paperHeight = g1 * 0.62 + fiber * 0.68;
            const idx = (y * sz + x) * 4;
            d[idx] = r;
            d[idx + 1] = g;
            d[idx + 2] = b;
            if (paperHeight < threshold) {
              d[idx + 3] = Math.round(255 * baseAlpha * 0.14);
            } else {
              const peak = Math.min(1, (paperHeight - threshold) / Math.max(0.15, 1.0 - threshold));
              d[idx + 3] = Math.round(255 * Math.min(1, baseAlpha * (0.55 + peak * 0.45)));
            }
          }
        }
        tCtx.putImageData(img, 0, 0);
      }
      if (pencilGrainCacheRef.current.size > 36) {
        pencilGrainCacheRef.current.clear();
      }
      pencilGrainCacheRef.current.set(key, tile);
    }
    return ctx.createPattern(tile, 'repeat') ?? hexColor;
  };

  const drawSinglePencilCurve = (
    ctx: CanvasRenderingContext2D,
    from: Point,
    ctrl: Point,
    to: Point,
    activeTool: ToolId
  ) => {
    const midP = (from.pressure + to.pressure) / 2;
    const strokeW = computeStrokeWidth(
      activeTool,
      brush.size,
      midP,
      brush.pressureEnabled,
      to.tiltX ?? 0,
      to.tiltY ?? 0,
      brush.pressureGamma
    );
    const strokeAlpha = computeStrokeOpacity(
      activeTool,
      1,
      midP,
      brush.pressureEnabled
    );
    const tier: 'light' | 'mid' | 'heavy' =
      midP < 0.38 ? 'light' : midP < 0.78 ? 'mid' : 'heavy';
    const pattern = getPencilGrainPattern(ctx, color, activeTool, tier);
    const tiltMag =
      activeTool === 'mechpencil'
        ? 0
        : Math.min(1, Math.hypot(to.tiltX ?? 0, to.tiltY ?? 0) / 55);

    ctx.save();
    applyLassoClip(ctx);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = pattern;
    ctx.fillStyle = pattern;
    ctx.globalAlpha = Math.min(1, strokeAlpha);

    if (brush.strokePattern === 'dashed') {
      ctx.setLineDash([Math.max(8, strokeW * 2.5), Math.max(6, strokeW * 1.6)]);
    } else if (brush.strokePattern === 'dotted') {
      ctx.setLineDash([1.5, Math.max(6, strokeW * 2)]);
    }

    const chordDist = Math.hypot(to.x - from.x, to.y - from.y);
    if (chordDist < 0.08) {
      ctx.beginPath();
      ctx.arc(from.x, from.y, Math.max(0.45, strokeW * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (tiltMag > 0.25) {
      // Side-of-lead angled shading along exact centerline without displacing coordinates
      const tiltAngle = Math.atan2(to.tiltY ?? 0, to.tiltX ?? 1);
      const stepPx = Math.max(0.8, Math.min(2.2, strokeW * 0.22));
      const steps = Math.max(1, Math.ceil(chordDist / stepPx));
      const rx = Math.max(0.7, strokeW * 0.62);
      const ry = Math.max(0.45, strokeW * 0.32);
      ctx.globalAlpha = Math.min(1, strokeAlpha * 0.72);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const omt = 1 - t;
        const px = omt * omt * from.x + 2 * omt * t * ctrl.x + t * t * to.x;
        const py = omt * omt * from.y + 2 * omt * t * ctrl.y + t * t * to.y;
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, tiltAngle, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Crisp, continuous graphite/lead line centered precisely on pointer path
      ctx.lineWidth = Math.max(0.65, strokeW);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.quadraticCurveTo(ctrl.x, ctrl.y, to.x, to.y);
      ctx.stroke();
    }

    ctx.restore();
  };

  const drawPencilCurveBranch = (
    ctx: CanvasRenderingContext2D,
    from: Point,
    ctrl: Point,
    to: Point,
    activeTool: ToolId
  ) => {
    const isSym =
      guideType === 'symmetry-v' ||
      guideType === 'symmetry-h' ||
      guideType === 'symmetry-quad' ||
      guideType === 'symmetry-radial';

    if (!isSym) {
      drawSinglePencilCurve(ctx, from, ctrl, to, activeTool);
    } else {
      const fromPts = computeSymmetryPoints(from, width, height, guideType, perspective.radialAxes, perspective.symmetryCenter);
      const ctrlPts = computeSymmetryPoints(ctrl, width, height, guideType, perspective.radialAxes, perspective.symmetryCenter);
      const toPts = computeSymmetryPoints(to, width, height, guideType, perspective.radialAxes, perspective.symmetryCenter);
      for (let i = 0; i < fromPts.length; i++) {
        drawSinglePencilCurve(ctx, fromPts[i], ctrlPts[i], toPts[i], activeTool);
      }
    }

    if (maskAlphaCanvasRef.current) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-in';
      if (!isSym) {
        const pad = Math.max(12, brush.size * 2.5);
        const sx = Math.max(0, Math.floor(Math.min(from.x, ctrl.x, to.x) - pad));
        const sy = Math.max(0, Math.floor(Math.min(from.y, ctrl.y, to.y) - pad));
        const ex = Math.min(width, Math.ceil(Math.max(from.x, ctrl.x, to.x) + pad));
        const ey = Math.min(height, Math.ceil(Math.max(from.y, ctrl.y, to.y) + pad));
        if (ex > sx && ey > sy) {
          ctx.drawImage(maskAlphaCanvasRef.current, sx, sy, ex - sx, ey - sy, sx, sy, ex - sx, ey - sy);
        }
      } else {
        ctx.drawImage(maskAlphaCanvasRef.current, 0, 0);
      }
      ctx.restore();
    }
  };

  const drawSingleSegment = (
    ctx: CanvasRenderingContext2D,
    from: Point,
    to: Point,
    activeTool: ToolId,
    alphaLock?: boolean,
    ctrl?: Point
  ) => {
    const midP = (from.pressure + to.pressure) / 2;
    const strokeW = computeStrokeWidth(
      activeTool,
      brush.size,
      midP,
      brush.pressureEnabled,
      to.tiltX ?? 0,
      to.tiltY ?? 0,
      brush.pressureGamma
    );
    const strokeAlpha = computeStrokeOpacity(
      activeTool,
      brush.opacity,
      midP,
      brush.pressureEnabled
    );

    if (activeTool === 'smudge') {
      applySmudgeSegment(ctx, from, to, strokeW, alphaLock);
      return;
    }

    ctx.save();
    applyLassoClip(ctx);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const traceCurveOrLine = () => {
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      if (ctrl) {
        ctx.quadraticCurveTo(ctrl.x, ctrl.y, to.x, to.y);
      } else {
        ctx.lineTo(to.x, to.y);
      }
    };

    if (activeTool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = brush.opacity;
      ctx.fillStyle = 'rgba(0,0,0,1)';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = strokeW;
      if (Math.hypot(to.x - from.x, to.y - from.y) < 0.08) {
        ctx.beginPath();
        ctx.arc(from.x, from.y, Math.max(0.45, strokeW * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else {
        traceCurveOrLine();
        ctx.stroke();
      }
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
      traceCurveOrLine();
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
      const steps = Math.ceil(dist / 1.2);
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
      traceCurveOrLine();
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (activeTool === 'marker') {
      ctx.globalAlpha = strokeAlpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = strokeW * 1.15;
      ctx.lineCap = 'butt';
      traceCurveOrLine();
      ctx.stroke();
      ctx.restore();
      return;
    }

    const effectiveColor = activeTool === 'whiteink' ? '#FFFFFF' : color;
    ctx.globalAlpha = strokeAlpha;
    ctx.strokeStyle = effectiveColor;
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
      ctx.shadowColor = effectiveColor;
      ctx.shadowBlur = Math.max(1, strokeW * 0.25);
    } else if (activeTool === 'fudepen') {
      ctx.fillStyle = effectiveColor;
      traceCurveOrLine();
      ctx.stroke();
      if (midP < 0.62) {
        const perp = Math.atan2(to.y - from.y, to.x - from.x) + Math.PI / 2;
        const off = strokeW * 0.38;
        ctx.globalAlpha = strokeAlpha * 0.45;
        ctx.lineWidth = Math.max(0.6, strokeW * 0.22);
        ctx.beginPath();
        ctx.moveTo(from.x + Math.cos(perp) * off, from.y + Math.sin(perp) * off);
        ctx.lineTo(to.x + Math.cos(perp) * off, to.y + Math.sin(perp) * off);
        ctx.stroke();
      }
      ctx.restore();
      return;
    } else if (isPencilToolId(activeTool)) {
      drawSinglePencilCurve(ctx, from, ctrl ?? from, to, activeTool);
      ctx.restore();
      return;
    }

    traceCurveOrLine();
    ctx.stroke();
    ctx.restore();
  };

  const drawSegment = (
    ctx: CanvasRenderingContext2D,
    from: Point,
    to: Point,
    activeTool: ToolId,
    alphaLock?: boolean,
    ctrl?: Point
  ) => {
    const isSym =
      guideType === 'symmetry-v' ||
      guideType === 'symmetry-h' ||
      guideType === 'symmetry-quad' ||
      guideType === 'symmetry-radial';

    if (!isSym) {
      drawSingleSegment(ctx, from, to, activeTool, alphaLock, ctrl);
    } else {
      const fromPts = computeSymmetryPoints(from, width, height, guideType, perspective.radialAxes, perspective.symmetryCenter);
      const toPts = computeSymmetryPoints(to, width, height, guideType, perspective.radialAxes, perspective.symmetryCenter);
      const ctrlPts = ctrl
        ? computeSymmetryPoints(ctrl, width, height, guideType, perspective.radialAxes, perspective.symmetryCenter)
        : null;
      for (let i = 0; i < fromPts.length; i++) {
        drawSingleSegment(ctx, fromPts[i], toPts[i], activeTool, alphaLock, ctrlPts?.[i]);
      }
    }

    if (selectionMask && maskPreStrokeRef.current && maskPreStrokeRef.current.layerId === activeLayerId) {
      const pad = Math.max(8, brush.size * 2.2);
      const minX = Math.min(from.x, to.x, ctrl?.x ?? from.x) - pad;
      const minY = Math.min(from.y, to.y, ctrl?.y ?? from.y) - pad;
      const maxX = Math.max(from.x, to.x, ctrl?.x ?? to.x) + pad;
      const maxY = Math.max(from.y, to.y, ctrl?.y ?? to.y) + pad;
      if (!isSym) {
        enforceSelectionMaskRect(ctx, maskPreStrokeRef.current.imageData, minX, minY, maxX - minX, maxY - minY);
      } else {
        enforceSelectionMaskRect(ctx, maskPreStrokeRef.current.imageData, 0, 0, width, height);
      }
    }
  };

  const TAPERABLE_TOOLS: ToolId[] = [
    'brush',
    'marker',
    'calligraphy',
    'gpen',
    'marupen',
    'kabura',
    'schoolpen',
    'fudepen',
    'whiteink',
  ];

  const renderTaperedBranch = (
    ctx: CanvasRenderingContext2D,
    points: Point[],
    activeTool: ToolId,
    alphaLock?: boolean,
    isPreview?: boolean
  ) => {
    if (points.length === 0) return;
    const effectiveColor = activeTool === 'whiteink' ? '#FFFFFF' : color;
    ctx.save();
    applyLassoClip(ctx);
    if (alphaLock) {
      ctx.globalCompositeOperation = 'source-atop';
    }
    ctx.fillStyle = effectiveColor;
    ctx.strokeStyle = effectiveColor;

    if (points.length === 1) {
      const p0 = points[0];
      const w0 = computeStrokeWidth(
        activeTool,
        brush.size,
        p0.pressure,
        brush.pressureEnabled,
        p0.tiltX,
        p0.tiltY,
        brush.pressureGamma
      );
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

    const baseStep = Math.max(0.35, Math.min(1.2, brush.size * 0.14));
    const stepPx = isPreview ? Math.max(baseStep, totalLen / 900) : baseStep;

    // Batch shapes into minimal beginPath()+fill() passes for 60fps performance
    if (activeTool === 'pencil' || activeTool === 'bluepencil' || activeTool === 'mechpencil') {
      const alphaScale = activeTool === 'bluepencil' ? 0.78 : activeTool === 'mechpencil' ? 1.05 : 1;
      const jitterScale = activeTool === 'bluepencil' ? 0.62 : activeTool === 'mechpencil' ? 0.16 : 0.45;
      const buckets: Array<{ alpha: number; circles: Array<{ x: number; y: number; r: number }> }> = [
        { alpha: Math.min(1, brush.opacity * 0.48 * alphaScale), circles: [] },
        { alpha: Math.min(1, brush.opacity * 0.74 * alphaScale), circles: [] },
        { alpha: Math.min(1, brush.opacity * 0.92 * alphaScale), circles: [] },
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
              b.tiltY ?? 0,
              brush.pressureGamma
            ) * taper;
          const jitter = Math.sin(x * 1.7 + y * 3.1) * jitterScale * Math.min(1.8, w * 0.28);
          const r = Math.max(0.35, w * 0.48);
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
              b.tiltY ?? 0,
              brush.pressureGamma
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
    const dryBristles: Array<{ x: number; y: number; r: number }> = [];
    ctx.globalAlpha = brush.opacity;
    ctx.beginPath();
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const segLen = cumDist[i] - cumDist[i - 1];
      const steps = Math.max(1, Math.ceil(segLen / stepPx));
      const segAngle = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;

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
            b.tiltY ?? 0,
            brush.pressureGamma
          ) * taper;
        const r = Math.max(0.35, w * 0.5);
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);

        if (activeTool === 'fudepen' && taper < 0.45 && r > 0.7) {
          const offset = r * 0.85;
          const br = Math.max(0.3, r * 0.28);
          dryBristles.push({
            x: x + Math.cos(segAngle) * offset,
            y: y + Math.sin(segAngle) * offset,
            r: br,
          });
        }
      }
    }
    ctx.fill();

    if (dryBristles.length > 0) {
      ctx.globalAlpha = brush.opacity * 0.48;
      ctx.beginPath();
      for (const c of dryBristles) {
        ctx.moveTo(c.x + c.r, c.y);
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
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
      computeSymmetryPoints(p, width, height, guideType, perspective.radialAxes, perspective.symmetryCenter)
    );
    const branchCount = perPointSym[0]?.length ?? 1;
    for (let b = 0; b < branchCount; b++) {
      const branchPts = perPointSym.map((arr) => arr[b]);
      renderTaperedBranch(ctx, branchPts, activeTool, alphaLock, isPreview);
    }
  };

  const drawLiveTaperSegment = (
    pCtx: CanvasRenderingContext2D,
    from: Point,
    to: Point,
    activeTool: ToolId,
    startDist: number
  ): number => {
    const segLen = Math.hypot(to.x - from.x, to.y - from.y);
    const isSym =
      guideType === 'symmetry-v' ||
      guideType === 'symmetry-h' ||
      guideType === 'symmetry-quad' ||
      guideType === 'symmetry-radial';

    const fromPts = isSym
      ? computeSymmetryPoints(from, width, height, guideType, perspective.radialAxes, perspective.symmetryCenter)
      : [from];
    const toPts = isSym
      ? computeSymmetryPoints(to, width, height, guideType, perspective.radialAxes, perspective.symmetryCenter)
      : [to];

    const effectiveColor = activeTool === 'whiteink' ? '#FFFFFF' : color;
    const maxStartLen = (Math.max(0, Math.min(100, brush.taperStart)) / 100) * 110;
    const isPencil =
      activeTool === 'pencil' || activeTool === 'bluepencil' || activeTool === 'mechpencil';
    const isCalligraphy = activeTool === 'calligraphy';
    const stepPx = Math.max(0.35, Math.min(1.2, brush.size * 0.14));
    const steps = Math.max(1, Math.ceil(segLen / stepPx));

    pCtx.save();
    applyLassoClip(pCtx);
    pCtx.fillStyle = effectiveColor;
    pCtx.globalAlpha = isPencil
      ? activeTool === 'bluepencil'
        ? 0.78
        : activeTool === 'mechpencil'
        ? 0.94
        : 0.88
      : 1;

    pCtx.beginPath();
    for (let b = 0; b < fromPts.length; b++) {
      const a = fromPts[b];
      const ptB = toPts[b];
      const angle = Math.PI / 5 + ((ptB.tiltX ?? 0) * Math.PI) / 180;

      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = a.x + (ptB.x - a.x) * t;
        const y = a.y + (ptB.y - a.y) * t;
        const d = startDist + segLen * t;

        if (brush.strokePattern !== 'solid') {
          const baseW = Math.max(1, brush.size);
          const period =
            brush.strokePattern === 'dashed'
              ? Math.max(12, baseW * 4.5)
              : Math.max(8, baseW * 2.8);
          const duty = brush.strokePattern === 'dashed' ? 0.58 : 0.28;
          if ((d % period) / period > duty) continue;
        }

        const p = a.pressure + (ptB.pressure - a.pressure) * t;
        let taper = 1;
        if (maxStartLen > 1 && d < maxStartLen) {
          const st = Math.max(0, d / maxStartLen);
          taper = Math.max(0.08, 0.08 + 0.92 * Math.sin((st * Math.PI) / 2));
        }
        const w =
          computeStrokeWidth(
            activeTool,
            brush.size,
            p,
            brush.pressureEnabled,
            ptB.tiltX ?? 0,
            ptB.tiltY ?? 0,
            brush.pressureGamma
          ) * taper;

        if (isCalligraphy) {
          const rx = Math.max(0.5, w * 0.72);
          const ry = Math.max(0.45, w * 0.22);
          pCtx.moveTo(x + Math.cos(angle) * rx, y + Math.sin(angle) * rx);
          pCtx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
        } else if (isPencil) {
          const jitterScale =
            activeTool === 'bluepencil' ? 0.62 : activeTool === 'mechpencil' ? 0.16 : 0.45;
          const jitter = Math.sin(x * 1.7 + y * 3.1) * jitterScale * Math.min(1.8, w * 0.28);
          const r = Math.max(0.35, w * 0.48);
          pCtx.moveTo(x + jitter + r, y - jitter);
          pCtx.arc(x + jitter, y - jitter, r, 0, Math.PI * 2);
        } else {
          const r = Math.max(0.35, w * 0.5);
          pCtx.moveTo(x + r, y);
          pCtx.arc(x, y, r, 0, Math.PI * 2);
        }
      }
    }
    pCtx.fill();
    pCtx.restore();

    if (maskAlphaCanvasRef.current) {
      const pad = Math.max(12, brush.size * 2.2);
      pCtx.save();
      pCtx.globalCompositeOperation = 'destination-in';
      if (!isSym) {
        const sx = Math.max(0, Math.floor(Math.min(from.x, to.x) - pad));
        const sy = Math.max(0, Math.floor(Math.min(from.y, to.y) - pad));
        const ex = Math.min(width, Math.ceil(Math.max(from.x, to.x) + pad));
        const ey = Math.min(height, Math.ceil(Math.max(from.y, to.y) + pad));
        if (ex > sx && ey > sy) {
          pCtx.drawImage(maskAlphaCanvasRef.current, sx, sy, ex - sx, ey - sy, sx, sy, ex - sx, ey - sy);
        }
      } else {
        pCtx.drawImage(maskAlphaCanvasRef.current, 0, 0);
      }
      pCtx.restore();
    }

    return startDist + segLen;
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
    applyLassoClip(ctx);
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
      const innerR = Math.max(24, dragDist);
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
      const rx = Math.min(start.x, end.x);
      const ry = Math.min(start.y, end.y);
      const rw = Math.max(24, dragW);
      const rh = Math.max(24, dragH);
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
    strokeStateRef.current.smoothCurvePrev = null;
    strokeStateRef.current.smoothCurveMid = null;
    strokeStateRef.current.lastPreviewPoint = null;
    strokeStateRef.current.previewDist = 0;
    pendingTouchTapRef.current = null;
    setIsDrawing(false);
    if (brushRingRef.current && strokeStateRef.current.pointerType === 'touch') {
      brushRingRef.current.style.opacity = '0';
    }
    hideStabilizerOverlay();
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

    if (tapTool === 'wand') {
      const display = displayCanvasRef.current;
      if (!display) return;
      const dCtx = display.getContext('2d', { willReadFrequently: true });
      if (!dCtx) return;
      const imgData = dCtx.getImageData(0, 0, width, height);
      const mask = computeMagicWandMask(
        imgData.data,
        width,
        height,
        pt.x,
        pt.y,
        brush.fillTolerance,
        brush.fillExpand
      );
      onChangeSelectionMask(mask);
      if (mask) onChangeLassoPolygon([]);
      return;
    }

    if (tapTool === 'curve' && curveStep) {
      const target = getActiveLayerContext();
      if (!target) return;
      const preImg = selectionMask ? target.ctx.getImageData(0, 0, width, height) : null;
      target.ctx.save();
      applyLassoClip(target.ctx);
      if (target.layer.alphaLock) target.ctx.globalCompositeOperation = 'source-atop';
      target.ctx.strokeStyle = color;
      target.ctx.lineWidth = Math.max(1, brush.size);
      target.ctx.globalAlpha = brush.opacity;
      target.ctx.lineCap = 'round';
      if (brush.strokePattern === 'dashed') {
        target.ctx.setLineDash([Math.max(8, brush.size * 2.5), Math.max(6, brush.size * 1.6)]);
      } else if (brush.strokePattern === 'dotted') {
        target.ctx.setLineDash([1.5, Math.max(6, brush.size * 2)]);
      }
      target.ctx.beginPath();
      target.ctx.moveTo(curveStep.start.x, curveStep.start.y);
      target.ctx.quadraticCurveTo(pt.x, pt.y, curveStep.end.x, curveStep.end.y);
      target.ctx.stroke();
      target.ctx.restore();
      if (preImg) {
        enforceSelectionMaskRect(target.ctx, preImg, 0, 0, width, height);
      }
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
        const hasMask = Boolean(selectionMask && selectionMask.length === width * height);
        const hasLasso = lassoPolygon.length > 2;

        if (brush.fillMode === 'screentone') {
          const toneCanvas = document.createElement('canvas');
          toneCanvas.width = width;
          toneCanvas.height = height;
          const toneCtx = toneCanvas.getContext('2d')!;
          toneCtx.fillStyle = createScreentonePattern(toneCtx);
          toneCtx.fillRect(0, 0, width, height);
          const toneData = toneCtx.getImageData(0, 0, width, height).data;
          const outImg = toneCtx.createImageData(width, height);

          for (let i = 0; i < copyBuf.length; i += 4) {
            if (
              copyBuf[i] === sentinel[0] &&
              copyBuf[i + 1] === sentinel[1] &&
              copyBuf[i + 2] === sentinel[2] &&
              copyBuf[i + 3] === sentinel[3]
            ) {
              const pIdx = i / 4;
              if (hasMask && selectionMask![pIdx] === 0) continue;
              if (hasLasso) {
                const px = pIdx % width;
                const py = Math.floor(pIdx / width);
                if (!isPointInPolygon(px, py, lassoPolygon)) continue;
              }
              outImg.data[i] = toneData[i];
              outImg.data[i + 1] = toneData[i + 1];
              outImg.data[i + 2] = toneData[i + 2];
              outImg.data[i + 3] = toneData[i + 3];
            }
          }
          toneCtx.putImageData(outImg, 0, 0);
          target.ctx.save();
          target.ctx.globalAlpha = brush.opacity;
          if (target.layer.alphaLock) target.ctx.globalCompositeOperation = 'source-atop';
          target.ctx.drawImage(toneCanvas, 0, 0);
          target.ctx.restore();
          compositeLayers();
          onCommitHistory('Relleno con trama');
        } else {
          const [fr, fg, fb, fa] = fillRgba;
          for (let i = 0; i < copyBuf.length; i += 4) {
            if (
              copyBuf[i] === sentinel[0] &&
              copyBuf[i + 1] === sentinel[1] &&
              copyBuf[i + 2] === sentinel[2] &&
              copyBuf[i + 3] === sentinel[3]
            ) {
              const pIdx = i / 4;
              if (hasMask && selectionMask![pIdx] === 0) continue;
              if (hasLasso) {
                const px = pIdx % width;
                const py = Math.floor(pIdx / width);
                if (!isPointInPolygon(px, py, lassoPolygon)) continue;
              }
              blendRgbaPixelSourceOver(
                layerImg.data,
                i,
                fr,
                fg,
                fb,
                fa,
                Boolean(target.layer.alphaLock)
              );
            }
          }
          target.ctx.putImageData(layerImg, 0, 0);
          compositeLayers();
          onCommitHistory('Relleno');
        }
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

  const handlePointerDownCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch') return;
    if ((e.target as HTMLElement | null)?.closest('[data-canvas-hud="true"]')) return;
    if (overlayDragActiveRef.current) return;

    if (viewportRef.current) {
      const r = viewportRef.current.getBoundingClientRect();
      viewportRectRef.current = { left: r.left, top: r.top, width: r.width, height: r.height };
    }
    const isOverlayTarget =
      e.target instanceof Element &&
      Boolean(e.target.closest('[data-canvas-overlays="true"]')) &&
      e.target !== e.currentTarget;

    if (isOverlayTarget) {
      overlayTouchStartedRef.current = true;
      if (
        touchGestureRef.current.pointers.size === 0 &&
        !touchGestureRef.current.pinchActive &&
        !touchGestureRef.current.suppressDrawingUntilAllUp
      ) {
        return;
      }
    }

    captureTouchDownEventsRef.current.add(e.nativeEvent);
    const touchRes = handleTouchPointerDown(
      touchGestureRef.current,
      e.pointerId,
      e.clientX,
      e.clientY,
      zoom,
      pan,
      performance.now(),
      rotationDeg
    );
    if (touchRes.shouldRollbackStroke) {
      cancelOverlayDragRef.current?.();
      rollbackInProgressStroke();
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    handledNativeEventsRef.current.add(e.nativeEvent);
    if (viewportRef.current) {
      const r = viewportRef.current.getBoundingClientRect();
      viewportRectRef.current = { left: r.left, top: r.top, width: r.width, height: r.height };
    }

    if (overlayDragActiveRef.current) {
      return;
    }

    // Palm rejection: ignore touch events while an active stylus/pen stroke is in progress
    if (
      e.pointerType === 'touch' &&
      strokeStateRef.current.active &&
      strokeStateRef.current.pointerType === 'pen'
    ) {
      return;
    }

    if (
      e.pointerType === 'touch' &&
      overlayTouchStartedRef.current &&
      e.target instanceof Element &&
      e.target.closest('[data-canvas-overlays="true"]') &&
      e.target !== e.currentTarget &&
      touchGestureRef.current.pointers.size === 0
    ) {
      return;
    }

    if (e.pointerType === 'touch') {
      if (!captureTouchDownEventsRef.current.has(e.nativeEvent)) {
        const touchRes = handleTouchPointerDown(
          touchGestureRef.current,
          e.pointerId,
          e.clientX,
          e.clientY,
          zoom,
          pan,
          performance.now(),
          rotationDeg
        );
        if (touchRes.shouldRollbackStroke) {
          cancelOverlayDragRef.current?.();
          rollbackInProgressStroke();
          return;
        }
        if (!touchRes.allowDraw) {
          return;
        }
      } else if (
        touchGestureRef.current.pinchActive ||
        touchGestureRef.current.suppressDrawingUntilAllUp ||
        touchGestureRef.current.pointers.size >= 2
      ) {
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

    if (tool === 'transform') {
      if (!floatingTransformRef.current) {
        startTransform();
      } else {
        handleTransformHandleDown('move', e);
      }
      return;
    }

    const pt = mapPointer(e.clientX, e.clientY, e.pressure, e.pointerType, e.tiltX, e.tiltY);

    if (selectedSpeechId) {
      onSelectSpeech(null);
    }

    const isInstantTapTool =
      tool === 'speechBubble' ||
      tool === 'onomatopoeia' ||
      tool === 'eyedropper' ||
      tool === 'fill' ||
      tool === 'wand' ||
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
        smoothCurvePrev: null,
        smoothCurveMid: null,
        lastPreviewPoint: pt,
        previewDist: 0,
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
      'bluepencil',
      'mechpencil',
      'brush',
      'watercolor',
      'marker',
      'airbrush',
      'calligraphy',
      'eraser',
      'gpen',
      'marupen',
      'kabura',
      'schoolpen',
      'fudepen',
      'millipen',
      'whiteink',
      'smudge',
      'screentone',
    ].includes(tool);

    const useTaper = brush.taperEnabled && TAPERABLE_TOOLS.includes(tool);
    const usePencilPreview = isPencilToolId(tool);

    if (selectionMask && selectionMask.length === width * height) {
      maskPreStrokeRef.current = {
        layerId: target.layer.id,
        imageData: target.ctx.getImageData(0, 0, width, height),
      };
    } else {
      maskPreStrokeRef.current = null;
    }

    if (tool === 'smudge') {
      const r =
        computeStrokeWidth(
          'smudge',
          brush.size,
          pt.pressure,
          brush.pressureEnabled,
          0,
          0,
          brush.pressureGamma
        ) / 2;
      initSmudgeCarry(target.ctx, pt, r);
    } else {
      smudgeCarryRef.current = null;
    }

    if (e.pointerType === 'touch') {
      preStrokeSnapshotRef.current = {
        layerId: target.layer.id,
        imageData:
          isFreehand && !useTaper && !usePencilPreview
            ? maskPreStrokeRef.current?.imageData ?? target.ctx.getImageData(0, 0, width, height)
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
      smoothCurvePrev: null,
      smoothCurveMid: null,
      lastPreviewPoint: pt,
      previewDist: 0,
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

    if (e.pointerType === 'touch' && showBrushRingTool && brushRingRef.current && viewportRectRef.current) {
      const rect = viewportRectRef.current;
      brushRingRef.current.style.opacity = '1';
      brushRingRef.current.style.transform = `translate3d(${e.clientX - rect.left}px, ${
        e.clientY - rect.top
      }px, 0) translate(-50%, -50%)`;
    }

    if (isFreehand) {
      if (useTaper) {
        const pCanvas = previewCanvasRef.current;
        const pCtx = getPreviewCtx();
        if (pCanvas && pCtx) {
          clearPreview();
          pCanvas.style.opacity = String(Math.max(0.02, brush.opacity * target.layer.opacity));
          pCtx.setTransform(previewScale, 0, 0, previewScale, 0, 0);
          strokeStateRef.current.previewDist = drawLiveTaperSegment(pCtx, pt, pt, tool, 0);
        }
      } else if (usePencilPreview) {
        const pCanvas = previewCanvasRef.current;
        const pCtx = getPreviewCtx();
        if (pCanvas && pCtx) {
          clearPreview();
          pCanvas.style.opacity = String(Math.max(0.04, brush.opacity * target.layer.opacity));
          pCtx.setTransform(previewScale, 0, 0, previewScale, 0, 0);
          drawPencilCurveBranch(pCtx, pt, pt, pt, tool);
        }
      } else if (tool !== 'smudge') {
        drawSegment(target.ctx, pt, pt, tool, target.layer.alphaLock);
        compositeLayers();
      }
    }
  };

  const processPointerMove = (nativeEv: PointerEvent) => {
    if (overlayDragActiveRef.current) {
      if (brushRingRef.current) brushRingRef.current.style.opacity = '0';
      return;
    }
    if (
      nativeEv.pointerType === 'touch' &&
      strokeStateRef.current.active &&
      strokeStateRef.current.pointerType === 'pen'
    ) {
      return;
    }

    const ringEl = brushRingRef.current;
    if (ringEl) {
      const showTouchReticle =
        nativeEv.pointerType === 'touch' &&
        strokeStateRef.current.active &&
        !touchGestureRef.current.pinchActive &&
        showBrushRingTool;
      if ((nativeEv.pointerType !== 'touch' && showBrushRingTool && !spacePanning) || showTouchReticle) {
        const rect = viewportRectRef.current;
        if (rect) {
          const rx = nativeEv.clientX - rect.left;
          const ry = nativeEv.clientY - rect.top;
          ringEl.style.opacity = '1';
          ringEl.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%)`;
        }
      } else {
        ringEl.style.opacity = '0';
      }
    }

    if (nativeEv.pointerType === 'touch') {
      const rect = viewportRectRef.current;
      const viewportCenter = rect
        ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        : undefined;
      const moveRes = handleTouchPointerMove(
        touchGestureRef.current,
        nativeEv.pointerId,
        nativeEv.clientX,
        nativeEv.clientY,
        viewportCenter
      );
      if (moveRes.handledPinch) {
        if (moveRes.nextZoom !== undefined) onChangeZoom(moveRes.nextZoom);
        if (moveRes.nextPan !== undefined) onChangePan(moveRes.nextPan);
        if (moveRes.nextRotation !== undefined) onChangeRotation(moveRes.nextRotation);
        if (ringEl) ringEl.style.opacity = '0';
        return;
      }
      if (overlayDragActiveRef.current || !moveRes.allowDraw) {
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
      const pCtx = getPreviewCtx();
      if (pCtx) {
        clearPreview();
        pCtx.setTransform(previewScale, 0, 0, previewScale, 0, 0);
        pCtx.save();
        pCtx.strokeStyle = color;
        pCtx.lineWidth = Math.max(1, brush.size);
        pCtx.globalAlpha = brush.opacity;
        pCtx.lineCap = 'round';
        if (brush.strokePattern === 'dashed') {
          pCtx.setLineDash([Math.max(8, brush.size * 2.5), Math.max(6, brush.size * 1.6)]);
        } else if (brush.strokePattern === 'dotted') {
          pCtx.setLineDash([1.5, Math.max(6, brush.size * 2)]);
        }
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
      const pCtx = getPreviewCtx();
      if (pCtx) {
        clearPreview();
        pCtx.setTransform(previewScale, 0, 0, previewScale, 0, 0);
        const targetTool = tool === 'curve' ? 'line' : tool;
        drawShapeToCtx(pCtx, targetTool, strokeStateRef.current.startPoint, ptRaw);
        if (maskAlphaCanvasRef.current) {
          pCtx.save();
          pCtx.globalCompositeOperation = 'destination-in';
          pCtx.drawImage(maskAlphaCanvasRef.current, 0, 0);
          pCtx.restore();
        }
      }
      return;
    }

    const target = getActiveLayerContext();
    if (!target) {
      rollbackInProgressStroke();
      return;
    }

    // Use high-frequency coalesced stylus/touch events if available
    const coalescedRaw =
      typeof nativeEv.getCoalescedEvents === 'function' ? nativeEv.getCoalescedEvents() : [];
    const validCoalesced = coalescedRaw.filter(
      (s) =>
        (s.pointerId === undefined || s.pointerId === nativeEv.pointerId) &&
        !(s.clientX === 0 && s.clientY === 0 && (nativeEv.clientX !== 0 || nativeEv.clientY !== 0))
    );
    const samples = validCoalesced.length > 0 ? validCoalesced : [nativeEv];

    const useTaper = brush.taperEnabled && TAPERABLE_TOOLS.includes(tool);
    const usePencilPreview = isPencilToolId(tool);
    const pCtx = useTaper || usePencilPreview ? getPreviewCtx() : null;
    const zoomStepFloor = Math.min(0.45, 0.7 / Math.max(1, zoom));
    const useQuadraticCurve =
      tool !== 'smudge' && tool !== 'airbrush' && tool !== 'calligraphy' && tool !== 'fudepen';
    const useMidpointCurve = brush.smoothing > 0;
    const effectiveRopeRadius =
      brush.stabilizerRope > 0
        ? brush.stabilizerRope / Math.max(0.75, Math.min(4, zoom))
        : 0;

    let latestNib = strokeStateRef.current.ropePoint;
    let latestGuided = ptRaw;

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
        effectiveRopeRadius
      );
      strokeStateRef.current.ropePoint = roped;
      latestNib = roped;
      latestGuided = guided;

      let effectivePt = roped;
      const pType = sample.pointerType || nativeEv.pointerType;
      const isPencilTool = isPencilToolId(tool);
      const isInkTool =
        tool === 'gpen' ||
        tool === 'marupen' ||
        tool === 'schoolpen' ||
        tool === 'fudepen' ||
        tool === 'whiteink';

      if (pType === 'mouse' && (isPencilTool || isInkTool)) {
        const now =
          typeof sample.timeStamp === 'number' && sample.timeStamp > 0
            ? sample.timeStamp
            : performance.now();
        const dt = Math.max(1, now - strokeStateRef.current.lastTimestamp);
        const prev = strokeStateRef.current.lastPoint ?? roped;
        const dist = Math.hypot(roped.x - prev.x, roped.y - prev.y);
        const speed = dist / dt;
        const dynamicP = isPencilTool
          ? Math.max(0.55, Math.min(1.0, 0.92 - speed * 0.08))
          : Math.max(0.24, Math.min(0.95, 0.85 - speed * 0.18));
        effectivePt = { ...roped, pressure: dynamicP };
        strokeStateRef.current.lastTimestamp = now;
      }

      const smoothed = smoothPoint(strokeStateRef.current.lastPoint, effectivePt, brush.smoothing);
      if (useTaper) {
        const stored = strokeStateRef.current.strokePoints;
        const lastStored = stored[stored.length - 1];
        if (!lastStored || Math.hypot(smoothed.x - lastStored.x, smoothed.y - lastStored.y) >= zoomStepFloor) {
          stored.push(smoothed);
        }
        if (pCtx && strokeStateRef.current.lastPreviewPoint) {
          strokeStateRef.current.previewDist = drawLiveTaperSegment(
            pCtx,
            strokeStateRef.current.lastPreviewPoint,
            smoothed,
            tool,
            strokeStateRef.current.previewDist
          );
          strokeStateRef.current.lastPreviewPoint = smoothed;
        }
      } else if (usePencilPreview && pCtx && strokeStateRef.current.lastPoint) {
        if (useMidpointCurve) {
          const prevCtrl = strokeStateRef.current.smoothCurvePrev;
          const prevMid = strokeStateRef.current.smoothCurveMid;
          if (!prevCtrl || !prevMid) {
            const mid: Point = {
              ...smoothed,
              x: (strokeStateRef.current.lastPoint.x + smoothed.x) / 2,
              y: (strokeStateRef.current.lastPoint.y + smoothed.y) / 2,
              pressure: (strokeStateRef.current.lastPoint.pressure + smoothed.pressure) / 2,
            };
            drawPencilCurveBranch(pCtx, strokeStateRef.current.lastPoint, strokeStateRef.current.lastPoint, mid, tool);
            strokeStateRef.current.smoothCurvePrev = smoothed;
            strokeStateRef.current.smoothCurveMid = mid;
          } else {
            const nextMid: Point = {
              ...smoothed,
              x: (prevCtrl.x + smoothed.x) / 2,
              y: (prevCtrl.y + smoothed.y) / 2,
              pressure: (prevCtrl.pressure + smoothed.pressure) / 2,
            };
            drawPencilCurveBranch(pCtx, prevMid, prevCtrl, nextMid, tool);
            strokeStateRef.current.smoothCurvePrev = smoothed;
            strokeStateRef.current.smoothCurveMid = nextMid;
          }
        } else {
          drawPencilCurveBranch(pCtx, strokeStateRef.current.lastPoint, strokeStateRef.current.lastPoint, smoothed, tool);
          strokeStateRef.current.smoothCurvePrev = null;
          strokeStateRef.current.smoothCurveMid = null;
        }
      } else if (strokeStateRef.current.lastPoint) {
        if (useQuadraticCurve && useMidpointCurve) {
          const prevCtrl = strokeStateRef.current.smoothCurvePrev;
          const prevMid = strokeStateRef.current.smoothCurveMid;
          if (!prevCtrl || !prevMid) {
            const mid: Point = {
              ...smoothed,
              x: (strokeStateRef.current.lastPoint.x + smoothed.x) / 2,
              y: (strokeStateRef.current.lastPoint.y + smoothed.y) / 2,
              pressure: (strokeStateRef.current.lastPoint.pressure + smoothed.pressure) / 2,
            };
            drawSegment(target.ctx, strokeStateRef.current.lastPoint, mid, tool, target.layer.alphaLock);
            strokeStateRef.current.smoothCurvePrev = smoothed;
            strokeStateRef.current.smoothCurveMid = mid;
          } else {
            const nextMid: Point = {
              ...smoothed,
              x: (prevCtrl.x + smoothed.x) / 2,
              y: (prevCtrl.y + smoothed.y) / 2,
              pressure: (prevCtrl.pressure + smoothed.pressure) / 2,
            };
            drawSegment(target.ctx, prevMid, nextMid, tool, target.layer.alphaLock, prevCtrl);
            strokeStateRef.current.smoothCurvePrev = smoothed;
            strokeStateRef.current.smoothCurveMid = nextMid;
          }
        } else {
          drawSegment(target.ctx, strokeStateRef.current.lastPoint, smoothed, tool, target.layer.alphaLock);
          strokeStateRef.current.smoothCurvePrev = null;
          strokeStateRef.current.smoothCurveMid = null;
        }
      }
      strokeStateRef.current.lastPoint = smoothed;
    }

    if (latestNib) {
      updateStabilizerOverlay(latestNib, latestGuided);
    }

    if (!useTaper && !usePencilPreview) {
      compositeLayers();
    }
  };

  const processPointerCancel = (nativeEv: PointerEvent) => {
    if (overlayDragActiveRef.current && nativeEv.pointerId !== overlayDragPointerIdRef.current) {
      return;
    }
    if (
      nativeEv.pointerType === 'touch' &&
      strokeStateRef.current.active &&
      strokeStateRef.current.pointerType === 'pen'
    ) {
      return;
    }
    if (nativeEv.pointerType === 'touch') {
      if (!touchGestureRef.current.pointers.has(nativeEv.pointerId)) {
        overlayTouchStartedRef.current = false;
        return;
      }
      const cancelRes = handleTouchPointerUpOrCancel(
        touchGestureRef.current,
        nativeEv.pointerId,
        performance.now(),
        true
      );
      if (cancelRes.allPointersUp) {
        overlayTouchStartedRef.current = false;
      }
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
    if (overlayDragActiveRef.current && nativeEv.pointerId !== overlayDragPointerIdRef.current) {
      return;
    }
    if (
      nativeEv.pointerType === 'touch' &&
      strokeStateRef.current.active &&
      strokeStateRef.current.pointerType === 'pen'
    ) {
      return;
    }

    if (nativeEv.pointerType === 'touch') {
      if (!touchGestureRef.current.pointers.has(nativeEv.pointerId)) {
        overlayTouchStartedRef.current = false;
        return;
      }
      const upRes = handleTouchPointerUpOrCancel(
        touchGestureRef.current,
        nativeEv.pointerId,
        performance.now(),
        false
      );
      const startedOnOverlay = overlayTouchStartedRef.current;
      if (upRes.allPointersUp) {
        overlayTouchStartedRef.current = false;
      }

      if (upRes.gestureAction === 'undo' && !startedOnOverlay) {
        rollbackInProgressStroke();
        onUndoGesture?.();
        return;
      }
      if (upRes.gestureAction === 'redo' && !startedOnOverlay) {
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
    const prevCurveCtrl = strokeStateRef.current.smoothCurvePrev;
    const prevCurveMid = strokeStateRef.current.smoothCurveMid;
    const capturedPoints = strokeStateRef.current.strokePoints;
    const endedTouch = strokeStateRef.current.pointerType === 'touch';

    strokeStateRef.current.active = false;
    strokeStateRef.current.pointerId = null;
    strokeStateRef.current.pointerType = '';
    strokeStateRef.current.sawButtonsNonZero = false;
    strokeStateRef.current.strokePoints = [];
    strokeStateRef.current.smoothCurvePrev = null;
    strokeStateRef.current.smoothCurveMid = null;
    preStrokeSnapshotRef.current = null;
    setIsDrawing(false);
    if (endedTouch && brushRingRef.current) {
      brushRingRef.current.style.opacity = '0';
    }
    hideStabilizerOverlay();

    if (tool === 'lasso') {
      if (strokeStateRef.current.lassoPoints.length < 3) {
        onChangeLassoPolygon([]);
      }
      return;
    }

    if (tool === 'curve' && startPt) {
      clearPreview();
      if (Math.hypot(pt.x - startPt.x, pt.y - startPt.y) < 6) {
        setCurveStep(null);
        return;
      }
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
      'bluepencil',
      'mechpencil',
      'brush',
      'watercolor',
      'marker',
      'airbrush',
      'calligraphy',
      'eraser',
      'gpen',
      'marupen',
      'kabura',
      'schoolpen',
      'fudepen',
      'millipen',
      'whiteink',
      'smudge',
      'screentone',
    ].includes(tool);

    if (isShapeOrEffect && startPt) {
      clearPreview();
      const dragW = Math.abs(pt.x - startPt.x);
      const dragH = Math.abs(pt.y - startPt.y);
      const dragDist = Math.hypot(dragW, dragH);
      if (tool === 'focusLines' || tool === 'speedLines') {
        if (dragW < 24 && dragH < 24) {
          maskPreStrokeRef.current = null;
          onNotifyBlocked?.(
            'Arrastra un área sobre el lienzo para colocar líneas, o usa "Aplicar" en Ajustes.'
          );
          return;
        }
      } else if (dragDist < 5) {
        maskPreStrokeRef.current = null;
        return;
      }
      const target = getActiveLayerContext();
      if (target) {
        drawShapeToCtx(target.ctx, tool, startPt, pt);
        if (maskPreStrokeRef.current && maskPreStrokeRef.current.layerId === target.layer.id) {
          enforceSelectionMaskRect(target.ctx, maskPreStrokeRef.current.imageData, 0, 0, width, height);
        }
        compositeLayers();
      }
    } else if (brush.taperEnabled && TAPERABLE_TOOLS.includes(tool)) {
      clearPreview();
      const target = getActiveLayerContext();
      if (target) {
        const effectiveRopeRadius =
          brush.stabilizerRope > 0
            ? brush.stabilizerRope / Math.max(0.75, Math.min(4, zoom))
            : 0;
        const guided = applyGuideSnap(anchorPt, pt);
        const roped = stabilizeRopePoint(ropePt, guided, effectiveRopeRadius);
        const tailEnd = lastPt
          ? smoothPoint(lastPt, roped, Math.min(brush.smoothing, 0.25))
          : roped;
        const lastStored = capturedPoints[capturedPoints.length - 1];
        if (!lastStored || Math.hypot(tailEnd.x - lastStored.x, tailEnd.y - lastStored.y) >= 0.1) {
          capturedPoints.push(tailEnd);
        }
        const finalPts = capturedPoints.length > 0 ? capturedPoints : [tailEnd];
        renderTaperedStroke(target.ctx, finalPts, tool, target.layer.alphaLock);
        if (maskPreStrokeRef.current && maskPreStrokeRef.current.layerId === target.layer.id) {
          enforceSelectionMaskRect(target.ctx, maskPreStrokeRef.current.imageData, 0, 0, width, height);
        }
        compositeLayers();
      }
    } else if (isPencilToolId(tool)) {
      const pCanvas = previewCanvasRef.current;
      const pCtx = getPreviewCtx();
      const target = getActiveLayerContext();
      if (pCanvas && pCtx && target) {
        if (lastPt) {
          const effectiveRopeRadius =
            brush.stabilizerRope > 0
              ? brush.stabilizerRope / Math.max(0.75, Math.min(4, zoom))
              : 0;
          const guided = applyGuideSnap(anchorPt, pt);
          const roped = stabilizeRopePoint(ropePt, guided, effectiveRopeRadius);
          const tailEnd = smoothPoint(lastPt, roped, Math.min(brush.smoothing, 0.25));
          if (prevCurveCtrl && prevCurveMid) {
            drawPencilCurveBranch(pCtx, prevCurveMid, prevCurveCtrl, tailEnd, tool);
          } else if (Math.hypot(tailEnd.x - lastPt.x, tailEnd.y - lastPt.y) >= 0.08) {
            drawPencilCurveBranch(pCtx, lastPt, lastPt, tailEnd, tool);
          }
        }
        target.ctx.save();
        target.ctx.imageSmoothingEnabled = true;
        target.ctx.imageSmoothingQuality = 'high';
        target.ctx.globalAlpha = brush.opacity;
        if (target.layer.alphaLock) target.ctx.globalCompositeOperation = 'source-atop';
        target.ctx.drawImage(pCanvas, 0, 0, width, height);
        target.ctx.restore();
        if (maskPreStrokeRef.current && maskPreStrokeRef.current.layerId === target.layer.id) {
          enforceSelectionMaskRect(target.ctx, maskPreStrokeRef.current.imageData, 0, 0, width, height);
        }
        clearPreview();
        compositeLayers();
      } else {
        clearPreview();
      }
    } else if (isFreehand && lastPt) {
      const target = getActiveLayerContext();
      if (target) {
        const effectiveRopeRadius =
          brush.stabilizerRope > 0
            ? brush.stabilizerRope / Math.max(0.75, Math.min(4, zoom))
            : 0;
        const guided = applyGuideSnap(anchorPt, pt);
        const roped = stabilizeRopePoint(ropePt, guided, effectiveRopeRadius);
        const tailEnd = smoothPoint(lastPt, roped, Math.min(brush.smoothing, 0.25));
        if (prevCurveCtrl && prevCurveMid) {
          drawSegment(target.ctx, prevCurveMid, tailEnd, tool, target.layer.alphaLock, prevCurveCtrl);
        } else if (Math.hypot(tailEnd.x - lastPt.x, tailEnd.y - lastPt.y) >= 0.08) {
          drawSegment(target.ctx, lastPt, tailEnd, tool, target.layer.alphaLock);
        }
        if (maskPreStrokeRef.current && maskPreStrokeRef.current.layerId === target.layer.id) {
          enforceSelectionMaskRect(target.ctx, maskPreStrokeRef.current.imageData, 0, 0, width, height);
        }
        compositeLayers();
      }
    }

    maskPreStrokeRef.current = null;
    smudgeCarryRef.current = null;

    const toolLabels: Partial<Record<ToolId, string>> = {
      pencil: 'Trazo con lápiz',
      bluepencil: 'Boceto Lápiz Azul',
      mechpencil: 'Trazo Portaminas 0.5mm',
      brush: 'Trazo con pincel',
      watercolor: 'Acuarela',
      marker: 'Marcador',
      airbrush: 'Aerógrafo',
      calligraphy: 'Caligrafía',
      eraser: 'Borrador',
      gpen: 'Plumilla G-Pen',
      marupen: 'Plumilla Maru-Pen',
      kabura: 'Plumilla Kabura',
      schoolpen: 'Plumilla School-Pen',
      fudepen: 'Trazo Fude Pen',
      millipen: 'Estilógrafo Millipen',
      whiteink: 'Tinta Blanca',
      smudge: 'Difuminado',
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

  const bwOffset = (0.5 - bwThreshold / 255).toFixed(4);
  const bwMatrixValues = `0.299 0.587 0.114 0 ${bwOffset}  0.299 0.587 0.114 0 ${bwOffset}  0.299 0.587 0.114 0 ${bwOffset}  0 0 0 1 0`;

  const BRUSH_CURSOR_TOOLS: ToolId[] = [
    'pencil',
    'bluepencil',
    'mechpencil',
    'brush',
    'watercolor',
    'marker',
    'airbrush',
    'calligraphy',
    'eraser',
    'gpen',
    'marupen',
    'kabura',
    'schoolpen',
    'fudepen',
    'millipen',
    'whiteink',
    'smudge',
    'screentone',
  ];

  const showBrushRingTool = BRUSH_CURSOR_TOOLS.includes(tool);

  const ringDiameterPx = showBrushRingTool
    ? Math.max(
        4,
        (tool === 'screentone'
          ? Math.max(8, brush.size * 1.8)
          : computeStrokeWidth(
              tool,
              brush.size,
              0.65,
              brush.pressureEnabled,
              0,
              0,
              brush.pressureGamma
            )) * zoom
      )
    : 0;

  return (
    <div
      ref={viewportRef}
      data-testid="canvas-viewport"
      onPointerDownCapture={handlePointerDownCapture}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onContextMenu={(e) => e.preventDefault()}
      onPointerLeave={() => {
        if (brushRingRef.current) brushRingRef.current.style.opacity = '0';
      }}
      className={`relative flex-1 h-full overflow-hidden touch-none select-none flex items-center justify-center bg-neutral-200/75 dark:bg-neutral-900 ${
        spacePanning || tool === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
      }`}
    >
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <filter id="manga-bw-threshold">
            <feColorMatrix type="matrix" values={bwMatrixValues} />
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
          style={{
            filter: filterStyle,
            imageRendering: zoom >= 8 ? 'pixelated' : 'auto',
          }}
          className="block w-full h-full touch-none pointer-events-none"
        />
        <canvas
          ref={previewCanvasRef}
          width={Math.round(width * previewScale)}
          height={Math.round(height * previewScale)}
          style={{
            imageRendering: zoom >= 8 ? 'pixelated' : 'auto',
          }}
          className="absolute inset-0 w-full h-full touch-none pointer-events-none"
        />
        <canvas
          ref={selectionOverlayRef}
          width={width}
          height={height}
          style={{
            imageRendering: zoom >= 8 ? 'pixelated' : 'auto',
          }}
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
          proportionTransform={proportionTransform}
          onUpdateProportionTransform={onUpdateProportionTransform}
          exerciseId={exerciseId}
          exerciseTransform={exerciseTransform}
          onUpdateExerciseTransform={onUpdateExerciseTransform}
          tracing={tracing}
          showMannequin={showMannequin}
          mannequin={mannequin}
          mannequinOpacity={mannequinOpacity}
          mannequinLocked={mannequinLocked}
          onUpdateMannequin={onUpdateMannequin}
          speechItems={speechItems}
          selectedSpeechId={selectedSpeechId}
          onSelectSpeech={onSelectSpeech}
          onUpdateSpeech={onUpdateSpeech}
          lassoPolygon={lassoPolygon}
          zoom={zoom}
          rotationDeg={rotationDeg}
          flippedH={flippedH}
          isDrawing={isDrawing}
          transformBox={transformBox}
          onTransformHandleDown={handleTransformHandleDown}
          cancelDragRef={cancelOverlayDragRef}
          canStartDrag={(ev) => {
            if (strokeStateRef.current.active || strokeStateRef.current.panning) return false;
            if (
              ev.pointerType === 'touch' &&
              (touchGestureRef.current.pinchActive ||
                touchGestureRef.current.suppressDrawingUntilAllUp ||
                touchGestureRef.current.pointers.size >= 1)
            ) {
              return false;
            }
            return true;
          }}
          onOverlayDragActiveChange={(active, pointerId, pointerType) => {
            overlayDragActiveRef.current = active;
            overlayDragPointerIdRef.current = active ? (pointerId ?? null) : null;
            overlayDragPointerTypeRef.current = active ? (pointerType ?? '') : '';
            if (!active) {
              overlayTouchStartedRef.current = false;
            }
          }}
        />
      </div>

      {/* Live Scaled Brush Size Ring (direct DOM transform for 0-lag tracking) */}
      <div
        ref={brushRingRef}
        aria-hidden="true"
        style={{
          left: 0,
          top: 0,
          width: ringDiameterPx,
          height: ringDiameterPx,
          opacity: 0,
          willChange: 'transform',
        }}
        className="absolute pointer-events-none rounded-full border border-neutral-900/75 dark:border-white/80 shadow-[0_0_0_1px_rgba(255,255,255,0.6)] z-20 flex items-center justify-center"
      >
        <div className="w-1 h-1 rounded-full bg-blue-600/80 dark:bg-sky-300/90" />
      </div>

      {/* Visual Stabilizer Rope Tether Overlay */}
      <svg
        ref={stabilizerSvgRef}
        aria-hidden="true"
        style={{ opacity: 0 }}
        className="absolute inset-0 w-full h-full pointer-events-none z-20 overflow-visible"
      >
        <line
          ref={stabilizerLineRef}
          x1={0}
          y1={0}
          x2={0}
          y2={0}
          stroke="#2563EB"
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
        <circle
          ref={stabilizerDotRef}
          cx={0}
          cy={0}
          r={3.5}
          fill="#2563EB"
          stroke="#FFFFFF"
          strokeWidth={1.2}
        />
      </svg>

      {/* Quick Undo / Redo Floating Bar near Canvas */}
      {(onUndoGesture || onRedoGesture) && (
        <div
          data-canvas-hud="true"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          className={`absolute top-2.5 ${
            leftHanded ? 'right-2.5' : 'left-2.5'
          } z-20 flex items-center gap-1 p-1 rounded-xl bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md border border-neutral-200 dark:border-neutral-700 shadow-md`}
        >
          {onUndoGesture && (
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndoGesture}
              aria-label="Deshacer último trazo"
              title="Deshacer (Ctrl+Z)"
              className="h-8 px-2 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-35 transition-colors"
            >
              <Undo2 className="w-4 h-4" />
              <span className="hidden sm:inline">Deshacer</span>
            </button>
          )}
          {onRedoGesture && (
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedoGesture}
              aria-label="Rehacer"
              title="Rehacer (Ctrl+Shift+Z)"
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-35 transition-colors"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Rotation Degrees Corner Badge (opposite Undo/Redo, out of center canvas) */}
      {rotationDeg !== 0 && onResetRotation && (
        <button
          type="button"
          data-canvas-hud="true"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={onResetRotation}
          aria-label={`Rotación actual ${rotationDeg} grados, tocar para restablecer a 0`}
          title="Restablecer rotación a 0°"
          className={`absolute top-2.5 ${
            leftHanded ? 'left-2.5' : 'right-2.5'
          } z-20 h-10 px-2.5 rounded-xl inline-flex items-center gap-1.5 bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md border border-neutral-200 dark:border-neutral-700 shadow-md text-xs font-mono font-semibold text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{rotationDeg}°</span>
        </button>
      )}

      {/* Contextual Active Overlays & Modes HUD Bar */}
      {(curveStep ||
        guideType !== 'none' ||
        proportionGuide !== 'none' ||
        exerciseId !== 'none' ||
        showMannequin ||
        showPrintGuides ||
        (tracing.visible && Boolean(tracing.imageDataUrl)) ||
        lassoPolygon.length > 2 ||
        selectionMask !== null ||
        transformBox !== null) && (
        <div
          data-canvas-hud="true"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          className="absolute bottom-2.5 lg:bottom-auto lg:top-2.5 left-1/2 -translate-x-1/2 z-20 max-w-[95%] lg:max-w-[calc(100%-24rem)] flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md border border-neutral-200 dark:border-neutral-700 shadow-md text-[11px] font-medium text-neutral-800 dark:text-neutral-100"
        >
          {curveStep && (
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-blue-600 text-white">
              <span>Mueve el puntero y haz clic para fijar la curva</span>
              <button
                type="button"
                onClick={() => {
                  setCurveStep(null);
                  clearPreview();
                }}
                aria-label="Cancelar curva"
                className="hover:opacity-80"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {transformBox && (
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-indigo-600 text-white">
              <span>Transformando</span>
              <button
                type="button"
                onClick={() => commitTransform()}
                className="px-1.5 py-0.5 rounded bg-white/20 hover:bg-white/30 font-semibold"
              >
                Aplicar
              </button>
              <button
                type="button"
                onClick={() => cancelTransform()}
                aria-label="Cancelar transformación"
                className="hover:opacity-80"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {(lassoPolygon.length > 2 || selectionMask !== null) && onClearSelection && (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-200">
              <span>Selección activa</span>
              <button
                type="button"
                onClick={onClearSelection}
                title="Deseleccionar"
                className="inline-flex items-center gap-0.5 hover:text-blue-900 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {guideType !== 'none' && (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200">
              <span>
                {guideType === 'perspective1'
                  ? 'Perspectiva 1 pt'
                  : guideType === 'perspective2'
                  ? 'Perspectiva 2 pts'
                  : guideType === 'perspective3'
                  ? 'Perspectiva 3 pts'
                  : guideType === 'ruler'
                  ? 'Regla recta'
                  : guideType === 'grid'
                  ? 'Cuadrícula'
                  : 'Simetría'}
              </span>
              {(guideType === 'ruler' ||
                guideType === 'perspective1' ||
                guideType === 'perspective2' ||
                guideType === 'perspective3') &&
                onToggleSnapToGuide && (
                  <button
                    type="button"
                    onClick={onToggleSnapToGuide}
                    title={
                      perspective.snapToGuide
                        ? 'Imán activo: el trazo sigue la guía (clic para dibujar libre)'
                        : 'Solo guía visual (clic para activar imán)'
                    }
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                      perspective.snapToGuide
                        ? 'bg-sky-600 text-white'
                        : 'bg-white dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border border-neutral-300 dark:border-neutral-700'
                    }`}
                  >
                    <Magnet className="w-3 h-3" />
                    <span>{perspective.snapToGuide ? 'Imán' : 'Libre'}</span>
                  </button>
                )}
              {onClearGuide && (
                <button
                  type="button"
                  onClick={onClearGuide}
                  aria-label="Quitar guía o perspectiva"
                  title="Quitar guía"
                  className="hover:opacity-75"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {showMannequin && (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200">
              <span>Maniquí 2D</span>
              {onToggleMannequinLock && (
                <button
                  type="button"
                  onClick={onToggleMannequinLock}
                  title={
                    mannequinLocked
                      ? 'Pose fijada para dibujar encima (clic para editar articulaciones)'
                      : 'Editando pose (clic para fijar y dibujar encima)'
                  }
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                    mannequinLocked
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white dark:bg-neutral-800 text-indigo-700 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-700'
                  }`}
                >
                  {mannequinLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  <span>{mannequinLocked ? 'Fijado' : 'Posando'}</span>
                </button>
              )}
              {onCloseMannequin && (
                <button
                  type="button"
                  onClick={onCloseMannequin}
                  aria-label="Ocultar maniquí"
                  title="Ocultar maniquí"
                  className="hover:opacity-75"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {proportionGuide !== 'none' && (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800 text-cyan-800 dark:text-cyan-200">
              <span>Guía proporciones</span>
              {onToggleProportionLock && (
                <button
                  type="button"
                  onClick={onToggleProportionLock}
                  title={
                    proportionTransform.locked
                      ? 'Guía fijada para dibujar encima (clic para mover/escalar)'
                      : 'Guía movible (clic para fijar y dibujar encima)'
                  }
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                    proportionTransform.locked
                      ? 'bg-cyan-600 text-white'
                      : 'bg-white dark:bg-neutral-800 text-cyan-700 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-700'
                  }`}
                >
                  {proportionTransform.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  <span>{proportionTransform.locked ? 'Fijada' : 'Movible'}</span>
                </button>
              )}
              {onClearProportionGuide && (
                <button
                  type="button"
                  onClick={onClearProportionGuide}
                  aria-label="Quitar guía de proporciones"
                  className="hover:opacity-75"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {exerciseId !== 'none' && (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200">
              <span>Plantilla práctica</span>
              {onToggleExerciseLock && (
                <button
                  type="button"
                  onClick={onToggleExerciseLock}
                  title={
                    exerciseTransform.locked
                      ? 'Plantilla fijada para dibujar encima (clic para mover/escalar)'
                      : 'Plantilla movible (clic para fijar y dibujar encima)'
                  }
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                    exerciseTransform.locked
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white dark:bg-neutral-800 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                  }`}
                >
                  {exerciseTransform.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  <span>{exerciseTransform.locked ? 'Fijada' : 'Movible'}</span>
                </button>
              )}
              {onClearExercise && (
                <button
                  type="button"
                  onClick={onClearExercise}
                  aria-label="Quitar plantilla de práctica"
                  className="hover:opacity-75"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {showPrintGuides && onClearPrintGuides && (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200">
              <span>Márgenes corte</span>
              <button
                type="button"
                onClick={onClearPrintGuides}
                aria-label="Ocultar márgenes de corte"
                className="hover:opacity-75"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {tracing.visible && tracing.imageDataUrl && onHideTracing && (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200">
              <span>Calco activo</span>
              <button
                type="button"
                onClick={onHideTracing}
                aria-label="Ocultar imagen de calco"
                className="hover:opacity-75"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

        </div>
      )}
    </div>
  );
};
