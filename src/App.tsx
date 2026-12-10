import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Contrast,
  Download,
  FileText,
  Layers,
  Moon,
  Paintbrush,
  Plus,
  Redo2,
  SlidersHorizontal,
  Spline,
  Sun,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CanvasStage, type CanvasTransformApi } from './components/CanvasStage';
import { DidacticDrawer } from './components/DidacticDrawer';
import { ExportModal } from './components/ExportModal';
import { LayersPanel } from './components/LayersPanel';
import { PagesPanel } from './components/PagesPanel';
import { PropertiesPanel } from './components/PropertiesPanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SubViewWindow } from './components/SubViewWindow';
import { Toolbar } from './components/Toolbar';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import type {
  BrushSettings,
  ColorFilterMode,
  DailyChallengeProgress,
  ExerciseId,
  GuideType,
  HistoryEntry,
  LayerMeta,
  MangaPageData,
  MannequinJoints,
  OverlayGuideTransform,
  PanelLayoutId,
  PerspectiveState,
  ProportionGuideType,
  SpeechItem,
  StudioMode,
  StudioTheme,
  ToolId,
  TracingConfig,
  TransformControlInfo,
} from './types/studio';
import { createMannequinInCanvas, scaleMannequin } from './utils/didacticData';
import {
  blendRgbaPixelSourceOver,
  extractDominantColors,
  getToolDefaultBrushPatch,
  hexToRgba,
  isPointInPolygon,
} from './utils/drawingMath';
import {
  applyColorFilterToPixels,
  createScreentoneCanvasPattern,
  generateFocusLines,
  generateMangaPanels,
  generateSpeedLines,
} from './utils/mangaGenerators';
import {
  buildMultiPagePdfFromJpegs,
  buildSinglePagePdfFromJpeg,
  dataUrlToBytes,
} from './utils/pdfExport';
import {
  loadChallengeProgress,
  loadPrefs,
  loadProjectFromBrowser,
  saveChallengeProgress,
  savePrefs,
  saveProjectToBrowser,
} from './utils/storage';

const DEFAULT_WIDTH = 1600;
const DEFAULT_HEIGHT = 2000;

function createOffscreenCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function canvasToPngDataUrlAsync(c: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve) => {
    if (typeof c.toBlob !== 'function') {
      resolve(c.toDataURL('image/png'));
      return;
    }
    c.toBlob((blob) => {
      if (!blob) {
        resolve(c.toDataURL('image/png'));
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve(c.toDataURL('image/png'));
      reader.readAsDataURL(blob);
    }, 'image/png');
  });
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function renderLayersWithClipping(
  ctx: CanvasRenderingContext2D,
  targetW: number,
  targetH: number,
  targetLayers: LayerMeta[],
  canvasMap: Map<string, HTMLCanvasElement>
) {
  const scratch = createOffscreenCanvas(targetW, targetH);
  const sCtx = scratch.getContext('2d')!;
  let lastBase: HTMLCanvasElement | null = null;

  for (const l of targetLayers) {
    if (!l.visible) continue;
    const lc = canvasMap.get(l.id);
    if (!lc) continue;
    ctx.save();
    ctx.globalAlpha = l.opacity;
    ctx.globalCompositeOperation = l.blendMode;
    if (l.clipped && lastBase) {
      sCtx.clearRect(0, 0, targetW, targetH);
      sCtx.globalCompositeOperation = 'source-over';
      sCtx.drawImage(lastBase, 0, 0, targetW, targetH);
      sCtx.globalCompositeOperation = 'source-in';
      sCtx.drawImage(lc, 0, 0, targetW, targetH);
      ctx.drawImage(scratch, 0, 0, targetW, targetH);
    } else {
      lastBase = lc;
      ctx.drawImage(lc, 0, 0, targetW, targetH);
    }
    ctx.restore();
  }
}

export default function App() {
  const initialPrefs = useRef(loadPrefs());

  const [theme, setTheme] = useState<StudioTheme>(initialPrefs.current.theme);
  const [mode, setMode] = useState<StudioMode>(initialPrefs.current.mode);
  const [leftHanded, setLeftHanded] = useState<boolean>(initialPrefs.current.leftHanded);
  const initialTool: ToolId = initialPrefs.current.mode === 'manga' ? 'gpen' : 'brush';
  const [tool, setTool] = useState<ToolId>(initialTool);
  const [color, setColor] = useState<string>(initialPrefs.current.color);
  const [colorHistory, setColorHistory] = useState<string[]>(initialPrefs.current.colorHistory);
  const [favoriteColors, setFavoriteColors] = useState<string[]>(
    initialPrefs.current.favoriteColors
  );

  const [canvasSize, setCanvasSize] = useState({
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
  });

  const [layers, setLayers] = useState<LayerMeta[]>([
    {
      id: 'layer-base',
      name: 'Fondo / Boceto',
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'source-over',
    },
    {
      id: 'layer-ink',
      name: 'Entintado',
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'source-over',
    },
  ]);
  const [activeLayerId, setActiveLayerId] = useState<string>('layer-ink');
  const layerCanvasesRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const [renderTick, setRenderTick] = useState(0);

  // Multi-page manga state
  const [pages, setPages] = useState<MangaPageData[]>([
    {
      id: 'page-1',
      name: 'Página 1',
      layers: [],
      activeLayerId: 'layer-ink',
      layerPngs: {},
      speechItems: [],
    },
  ]);
  const [activePageId, setActivePageId] = useState<string>('page-1');

  const [brush, setBrush] = useState<BrushSettings>(() => ({
    size: 10,
    opacity: 1,
    smoothing: 0,
    stabilizerRope: 0,
    pressureEnabled: true,
    pressureGamma: 1,
    taperEnabled: true,
    taperStart: 25,
    taperEnd: 75,
    strokePattern: 'solid',
    shapeFillMode: 'stroke',
    polygonSides: 6,
    polygonStar: false,
    fillMode: 'solid',
    fillTolerance: 28,
    fillExpand: 1,
    screentoneKind: 'dots',
    screentoneDensity: 10,
    screentoneAngle: 45,
    focusLineDensity: 64,
    focusLineTaper: true,
    focusInnerRadius: 120,
    speedLineAngle: 0,
    speedLineMode: 'both-sides',
    speedLineGap: 34,
    speedLineTaper: true,
    panelThickness: 5,
    ...(getToolDefaultBrushPatch(initialTool) ?? {}),
  }));

  const [colorFilter, setColorFilter] = useState<ColorFilterMode>('color');
  const [bwThreshold, setBwThreshold] = useState<number>(138);
  const [transparentPng, setTransparentPng] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(0.45);
  const zoomRef = useRef<number>(zoom);
  zoomRef.current = zoom;
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [flippedH, setFlippedH] = useState<boolean>(false);

  const handleZoomAnchoredAtCenter = useCallback((nextZoomRaw: number) => {
    const clamped = Math.max(0.1, Math.min(32, Number(nextZoomRaw.toFixed(3))));
    const prevZoom = zoomRef.current;
    if (prevZoom > 0 && clamped !== prevZoom) {
      const ratio = clamped / prevZoom;
      setPan((p) => ({ x: p.x * ratio, y: p.y * ratio }));
    }
    setZoom(clamped);
  }, []);

  // Guides & Perspective
  const [guideType, setGuideType] = useState<GuideType>('none');
  const [showPrintGuides, setShowPrintGuides] = useState<boolean>(false);
  const [perspective, setPerspective] = useState<PerspectiveState>({
    vp1: { x: DEFAULT_WIDTH * 0.5, y: DEFAULT_HEIGHT * 0.42 },
    vp2: { x: DEFAULT_WIDTH * 0.85, y: DEFAULT_HEIGHT * 0.42 },
    vp3: { x: DEFAULT_WIDTH * 0.5, y: DEFAULT_HEIGHT * 0.92 },
    rulerAngle: 0,
    gridSize: 40,
    radialAxes: 8,
    snapToGuide: false,
  });

  // Didactic & Manga Overlays
  const [proportionGuide, setProportionGuide] = useState<ProportionGuideType>('none');
  const [proportionOpacity, setProportionOpacity] = useState(0.65);
  const [proportionTransform, setProportionTransform] = useState<OverlayGuideTransform>({
    x: DEFAULT_WIDTH * 0.5,
    y: DEFAULT_HEIGHT * 0.5,
    scale: 1.5,
    rotationDeg: 0,
    locked: false,
  });
  const [exerciseId, setExerciseId] = useState<ExerciseId>('none');
  const [exerciseTransform, setExerciseTransform] = useState<OverlayGuideTransform>({
    x: DEFAULT_WIDTH * 0.5,
    y: DEFAULT_HEIGHT * 0.5,
    scale: 1.35,
    rotationDeg: 0,
    locked: false,
  });

  const handleSelectProportionGuide = useCallback(
    (next: ProportionGuideType) => {
      if (next !== 'none' && (proportionGuide === 'none' || proportionGuide !== next)) {
        const isFace = next === 'face-front' || next === 'face-34';
        const fitScale = isFace
          ? Math.max(0.8, Number(((canvasSize.width / 1600) * 1.65).toFixed(2)))
          : Math.max(0.7, Number(((canvasSize.height / 2000) * 1.45).toFixed(2)));
        setProportionTransform((t) => ({
          ...t,
          x: proportionGuide === 'none' ? canvasSize.width * 0.5 : t.x,
          y: proportionGuide === 'none' ? canvasSize.height * 0.5 : t.y,
          scale: fitScale,
          rotationDeg: proportionGuide === 'none' ? 0 : t.rotationDeg,
          locked: false,
        }));
      }
      setProportionGuide(next);
    },
    [proportionGuide, canvasSize.width, canvasSize.height]
  );

  const handleResetProportionTransform = useCallback(() => {
    const isFace = proportionGuide === 'face-front' || proportionGuide === 'face-34';
    setProportionTransform({
      x: canvasSize.width * 0.5,
      y: canvasSize.height * 0.5,
      scale: isFace
        ? Math.max(0.8, Number(((canvasSize.width / 1600) * 1.65).toFixed(2)))
        : Math.max(0.7, Number(((canvasSize.height / 2000) * 1.45).toFixed(2))),
      rotationDeg: 0,
      locked: false,
    });
  }, [proportionGuide, canvasSize.width, canvasSize.height]);

  const handleSelectExercise = useCallback(
    (next: ExerciseId) => {
      if (next !== 'none' && exerciseId === 'none') {
        setExerciseTransform({
          x: canvasSize.width * 0.5,
          y: canvasSize.height * 0.5,
          scale: Math.max(0.75, Number(((canvasSize.width / 1600) * 1.4).toFixed(2))),
          rotationDeg: 0,
          locked: false,
        });
      } else if (next !== 'none') {
        setExerciseTransform((t) => ({ ...t, locked: false }));
      }
      setExerciseId(next);
    },
    [exerciseId, canvasSize.width, canvasSize.height]
  );

  const handleResetExerciseTransform = useCallback(() => {
    setExerciseTransform({
      x: canvasSize.width * 0.5,
      y: canvasSize.height * 0.5,
      scale: Math.max(0.75, Number(((canvasSize.width / 1600) * 1.4).toFixed(2))),
      rotationDeg: 0,
      locked: false,
    });
  }, [canvasSize.width, canvasSize.height]);
  const [showMannequin, setShowMannequin] = useState(false);
  const [mannequinOpacity, setMannequinOpacity] = useState(0.8);
  const [mannequinLocked, setMannequinLocked] = useState(false);
  const [mannequin, setMannequin] = useState<MannequinJoints>(() =>
    createMannequinInCanvas('standing', DEFAULT_WIDTH, DEFAULT_HEIGHT)
  );
  const [tracing, setTracing] = useState<TracingConfig>({
    imageDataUrl: null,
    opacity: 0.4,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    visible: false,
    showSubView: false,
    extractedPalette: [],
  });

  // Editable Speech Bubbles, Onomatopoeias, Selections & Floating Transform
  const [speechItems, setSpeechItems] = useState<SpeechItem[]>([]);
  const [selectedSpeechId, setSelectedSpeechId] = useState<string | null>(null);
  const [lassoPolygon, setLassoPolygon] = useState<Array<{ x: number; y: number }>>([]);
  const [selectionMask, setSelectionMask] = useState<Uint8Array | null>(null);
  const [transformInfo, setTransformInfo] = useState<TransformControlInfo | null>(null);
  const transformApiRef = useRef<CanvasTransformApi | null>(null);

  // Timelapse Frames (scaled JPEG snapshots captured on stroke commits, per page)
  const timelapseFramesRef = useRef<string[]>([]);
  const pageTimelapsesRef = useRef<Map<string, string[]>>(new Map());
  const [timelapseCount, setTimelapseCount] = useState<number>(0);

  // Challenges
  const [challengeProgress, setChallengeProgress] = useState<DailyChallengeProgress>(() =>
    loadChallengeProgress()
  );

  // Panels & Modals
  const [rightTab, setRightTab] = useState<'properties' | 'layers' | 'pages'>('properties');
  const [mobileSheet, setMobileSheet] = useState<'none' | 'tools' | 'properties' | 'layers' | 'pages'>('none');
  const [didacticOpen, setDidacticOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [stabilizerMenuOpen, setStabilizerMenuOpen] = useState(false);
  const stabilizerMenuRef = useRef<HTMLDivElement>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const isOnline = useOnlineStatus();

  useEffect(() => {
    if (!stabilizerMenuOpen) return;
    const onPointerDown = (ev: PointerEvent) => {
      if (stabilizerMenuRef.current && !stabilizerMenuRef.current.contains(ev.target as Node)) {
        setStabilizerMenuOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setStabilizerMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [stabilizerMenuOpen]);

  // Unlimited Undo/Redo Stack (cached per page)
  const historyRef = useRef<HistoryEntry[]>([]);
  const historyIndexRef = useRef<number>(-1);
  const pageHistoriesRef = useRef<Map<string, { entries: HistoryEntry[]; index: number }>>(new Map());
  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false, count: 0 });
  const isHydratedRef = useRef(false);
  const exportJsonShortcutRef = useRef<() => void>(() => {});
  const selectToolShortcutRef = useRef<(t: ToolId) => void>(() => {});

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  // Sync Tailwind dark/neutral classes
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    savePrefs({
      theme,
      mode,
      leftHanded,
      color,
      colorHistory,
      favoriteColors,
    });
  }, [theme, mode, leftHanded, color, colorHistory, favoriteColors]);

  // Fit zoom on mount
  useEffect(() => {
    const availH = window.innerHeight - 130;
    const availW = window.innerWidth - (window.innerWidth >= 768 ? 410 : 32);
    const z = Math.min(availW / canvasSize.width, availH / canvasSize.height, 1);
    setZoom(Math.max(0.3, Math.min(1.2, Number(z.toFixed(2)))));
  }, []);

  const syncHistoryFlags = () => {
    setHistoryMeta({
      canUndo: historyIndexRef.current > 0,
      canRedo: historyIndexRef.current < historyRef.current.length - 1,
      count: historyRef.current.length,
    });
  };

  // Capture lightweight 480px-wide snapshot for Timelapse recording
  const captureTimelapseFrame = useCallback(
    (currentLayers: LayerMeta[], currentSpeech: SpeechItem[]) => {
      try {
        const scale = 480 / Math.max(canvasSize.width, canvasSize.height);
        const tw = Math.max(120, Math.round(canvasSize.width * scale));
        const th = Math.max(120, Math.round(canvasSize.height * scale));
        const tc = createOffscreenCanvas(tw, th);
        const tCtx = tc.getContext('2d');
        if (!tCtx) return;

        tCtx.fillStyle = '#FFFFFF';
        tCtx.fillRect(0, 0, tw, th);
        renderLayersWithClipping(tCtx, tw, th, currentLayers, layerCanvasesRef.current);
        if (currentSpeech.length > 0) {
          tCtx.save();
          tCtx.scale(scale, scale);
          for (const item of currentSpeech) {
            renderSpeechItemToCtx(tCtx, item);
          }
          tCtx.restore();
        }
        timelapseFramesRef.current.push(tc.toDataURL('image/jpeg', 0.82));
        if (timelapseFramesRef.current.length > 400) {
          timelapseFramesRef.current.shift();
        }
        setTimelapseCount(timelapseFramesRef.current.length);
      } catch {
        // ignore frame capture errors
      }
    },
    [canvasSize.width, canvasSize.height]
  );

  const commitHistory = useCallback(
    (
      label: string,
      overrideLayers?: LayerMeta[],
      overrideActiveId?: string,
      overrideSpeech?: SpeechItem[],
      changedLayerId?: string
    ) => {
      const currentLayers = overrideLayers ?? layers;
      const currentActive = overrideActiveId ?? activeLayerId;
      const currentSpeech = overrideSpeech ?? speechItems;
      const prevEntry =
        historyIndexRef.current >= 0 ? historyRef.current[historyIndexRef.current] : undefined;
      const layerImages: Record<string, ImageData> = {};

      for (const l of currentLayers) {
        if (changedLayerId && l.id !== changedLayerId && prevEntry?.layerImages[l.id]) {
          layerImages[l.id] = prevEntry.layerImages[l.id];
          continue;
        }
        const c = layerCanvasesRef.current.get(l.id);
        const ctx = c?.getContext('2d', { willReadFrequently: true });
        if (c && ctx) {
          layerImages[l.id] = ctx.getImageData(0, 0, c.width, c.height);
        }
      }

      const entry: HistoryEntry = {
        id: makeId('hist'),
        label,
        layers: currentLayers.map((l) => ({ ...l })),
        activeLayerId: currentActive,
        layerImages,
        speechItems: currentSpeech.map((s) => ({ ...s })),
      };

      const nextHistory = historyRef.current.slice(0, historyIndexRef.current + 1);
      nextHistory.push(entry);
      historyRef.current = nextHistory;
      historyIndexRef.current = nextHistory.length - 1;
      syncHistoryFlags();

      const snapshotLayers = currentLayers.map((l) => ({ ...l }));
      const snapshotSpeech = currentSpeech.map((s) => ({ ...s }));
      window.setTimeout(() => {
        captureTimelapseFrame(snapshotLayers, snapshotSpeech);
      }, 60);
    },
    [layers, activeLayerId, speechItems, captureTimelapseFrame]
  );

  const restoreHistoryEntry = (entry: HistoryEntry) => {
    const nextMap = new Map<string, HTMLCanvasElement>();
    for (const l of entry.layers) {
      const c = createOffscreenCanvas(canvasSize.width, canvasSize.height);
      const ctx = c.getContext('2d', { willReadFrequently: true });
      const imgData = entry.layerImages[l.id];
      if (ctx && imgData) {
        ctx.putImageData(imgData, 0, 0);
      }
      nextMap.set(l.id, c);
    }
    layerCanvasesRef.current = nextMap;
    setLayers(entry.layers.map((l) => ({ ...l })));
    setActiveLayerId(entry.activeLayerId);
    setSpeechItems(entry.speechItems.map((s) => ({ ...s })));
    setRenderTick((t) => t + 1);
  };

  const handleUndo = useCallback(() => {
    if (historyIndexRef.current <= 0) return;
    historyIndexRef.current -= 1;
    restoreHistoryEntry(historyRef.current[historyIndexRef.current]);
    syncHistoryFlags();
  }, [canvasSize.width, canvasSize.height]);

  const handleRedo = useCallback(() => {
    if (historyIndexRef.current >= historyRef.current.length - 1) return;
    historyIndexRef.current += 1;
    restoreHistoryEntry(historyRef.current[historyIndexRef.current]);
    syncHistoryFlags();
  }, [canvasSize.width, canvasSize.height]);

  // Standard Creative Keyboard Shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        exportJsonShortcutRef.current();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const k = e.key.toLowerCase();
      if (k === 'b') selectToolShortcutRef.current('brush');
      else if (k === 'p') selectToolShortcutRef.current('pencil');
      else if (k === 'e') selectToolShortcutRef.current('eraser');
      else if (k === 'g') selectToolShortcutRef.current('fill');
      else if (k === 'i') selectToolShortcutRef.current('eyedropper');
      else if (k === 'l') selectToolShortcutRef.current('lasso');
      else if (k === 'w') selectToolShortcutRef.current('wand');
      else if (k === 't') selectToolShortcutRef.current('transform');
      else if (k === 'f') setFlippedH((v) => !v);
      else if (k === 'r') {
        const delta = e.shiftKey ? -15 : 15;
        setRotationDeg((deg) => {
          let next = deg + delta;
          while (next > 180) next -= 360;
          while (next < -180) next += 360;
          return next;
        });
      } else if (e.key === '0') {
        setZoom(1);
        setPan({ x: 0, y: 0 });
        setRotationDeg(0);
        setFlippedH(false);
      } else if (e.key === '[') setBrush((b) => ({ ...b, size: Math.max(1, b.size - 2) }));
      else if (e.key === ']') setBrush((b) => ({ ...b, size: Math.min(90, b.size + 2) }));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, handleRedo]);

  // Serialize current active page PNGs into pages array
  const snapshotActivePage = useCallback((): MangaPageData[] => {
    const layerPngs: Record<string, string> = {};
    for (const l of layers) {
      const c = layerCanvasesRef.current.get(l.id);
      if (c) layerPngs[l.id] = c.toDataURL('image/png');
    }
    return pages.map((pg) =>
      pg.id === activePageId
        ? {
            ...pg,
            layers: layers.map((l) => ({ ...l })),
            activeLayerId,
            layerPngs,
            speechItems: speechItems.map((s) => ({ ...s })),
          }
        : pg
    );
  }, [pages, activePageId, layers, activeLayerId, speechItems]);

  const hydratePageCanvases = async (
    targetLayers: LayerMeta[],
    layerPngs: Record<string, string>,
    w: number,
    h: number
  ) => {
    const map = new Map<string, HTMLCanvasElement>();
    await Promise.all(
      targetLayers.map(
        (l) =>
          new Promise<void>((resolve) => {
            const c = createOffscreenCanvas(w, h);
            const png = layerPngs[l.id];
            if (!png) {
              map.set(l.id, c);
              resolve();
              return;
            }
            const img = new Image();
            img.onload = () => {
              c.getContext('2d')?.drawImage(img, 0, 0);
              map.set(l.id, c);
              resolve();
            };
            img.onerror = () => {
              map.set(l.id, c);
              resolve();
            };
            img.src = png;
          })
      )
    );
    return map;
  };

  // Hydrate autosaved project from IndexedDB on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      const saved = await loadProjectFromBrowser();
      if (!mounted) return;

      if (saved && saved.layers.length > 0) {
        setCanvasSize({ width: saved.width, height: saved.height });
        const restoredPages =
          saved.pages && saved.pages.length > 0
            ? saved.pages
            : [
                {
                  id: 'page-1',
                  name: 'Página 1',
                  layers: saved.layers,
                  activeLayerId: saved.activeLayerId,
                  layerPngs: saved.layerPngs,
                  speechItems: saved.speechItems ?? [],
                },
              ];
        const targetPageId = saved.activePageId ?? restoredPages[0].id;
        const activePg = restoredPages.find((p) => p.id === targetPageId) ?? restoredPages[0];
        const map = await hydratePageCanvases(
          activePg.layers,
          activePg.layerPngs,
          saved.width,
          saved.height
        );

        if (!mounted) return;
        layerCanvasesRef.current = map;
        setPages(restoredPages);
        setActivePageId(activePg.id);
        setLayers(activePg.layers);
        setActiveLayerId(activePg.activeLayerId);
        setSpeechItems(activePg.speechItems ?? []);
        setRenderTick((t) => t + 1);

        setTimeout(() => {
          commitHistory(
            'Proyecto restaurado',
            activePg.layers,
            activePg.activeLayerId,
            activePg.speechItems ?? []
          );
        }, 50);
      } else {
        for (const l of layers) {
          layerCanvasesRef.current.set(l.id, createOffscreenCanvas(DEFAULT_WIDTH, DEFAULT_HEIGHT));
        }
        setRenderTick((t) => t + 1);
        setTimeout(() => {
          commitHistory('Inicio');
        }, 50);
      }
      isHydratedRef.current = true;
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Debounced non-blocking auto-save
  useEffect(() => {
    if (!isHydratedRef.current) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const layerPngs: Record<string, string> = {};
      for (const l of layers) {
        if (cancelled) return;
        const c = layerCanvasesRef.current.get(l.id);
        if (c) {
          layerPngs[l.id] = await canvasToPngDataUrlAsync(c);
        }
      }
      if (cancelled) return;
      const updatedPages = pages.map((pg) =>
        pg.id === activePageId
          ? {
              ...pg,
              layers: layers.map((l) => ({ ...l })),
              activeLayerId,
              layerPngs,
              speechItems: speechItems.map((s) => ({ ...s })),
            }
          : pg
      );
      const activePg = updatedPages.find((p) => p.id === activePageId) ?? updatedPages[0];
      await saveProjectToBrowser({
        version: 2,
        width: canvasSize.width,
        height: canvasSize.height,
        pages: updatedPages,
        activePageId,
        layers: activePg.layers,
        activeLayerId: activePg.activeLayerId,
        layerPngs: activePg.layerPngs,
        speechItems: activePg.speechItems,
        updatedAt: Date.now(),
      });
    }, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [layers, activeLayerId, speechItems, renderTick, canvasSize, activePageId, pages]);

  const saveCurrentPageCaches = () => {
    pageHistoriesRef.current.set(activePageId, {
      entries: [...historyRef.current],
      index: historyIndexRef.current,
    });
    pageTimelapsesRef.current.set(activePageId, [...timelapseFramesRef.current]);
  };

  // Multi-Page Manga Switching
  const handleSelectPage = async (targetPageId: string) => {
    if (targetPageId === activePageId) return;
    transformApiRef.current?.cancelTransform();
    saveCurrentPageCaches();

    const updatedPages = snapshotActivePage();
    const targetPg = updatedPages.find((p) => p.id === targetPageId);
    if (!targetPg) return;

    const map = await hydratePageCanvases(
      targetPg.layers,
      targetPg.layerPngs,
      canvasSize.width,
      canvasSize.height
    );
    layerCanvasesRef.current = map;
    setPages(updatedPages);
    setActivePageId(targetPg.id);
    setLayers(targetPg.layers);
    setActiveLayerId(targetPg.activeLayerId);
    setSpeechItems(targetPg.speechItems);
    setSelectedSpeechId(null);
    setLassoPolygon([]);
    setSelectionMask(null);
    setRenderTick((t) => t + 1);

    const cachedTimelapse = pageTimelapsesRef.current.get(targetPageId);
    timelapseFramesRef.current = cachedTimelapse ? [...cachedTimelapse] : [];
    setTimelapseCount(timelapseFramesRef.current.length);

    const cachedHistory = pageHistoriesRef.current.get(targetPageId);
    if (cachedHistory && cachedHistory.entries.length > 0) {
      historyRef.current = [...cachedHistory.entries];
      historyIndexRef.current = cachedHistory.index;
      syncHistoryFlags();
    } else {
      historyRef.current = [];
      historyIndexRef.current = -1;
      setTimeout(() => {
        commitHistory(`Abrir ${targetPg.name}`, targetPg.layers, targetPg.activeLayerId, targetPg.speechItems);
      }, 30);
    }
  };

  const handleAddPage = async () => {
    transformApiRef.current?.cancelTransform();
    saveCurrentPageCaches();

    const updatedPages = snapshotActivePage();
    const newId = makeId('page');
    const lBase = makeId('layer');
    const lInk = makeId('layer');
    const newLayers: LayerMeta[] = [
      { id: lBase, name: 'Boceto', visible: true, locked: false, opacity: 1, blendMode: 'source-over' },
      { id: lInk, name: 'Entintado', visible: true, locked: false, opacity: 1, blendMode: 'source-over' },
    ];
    const newPage: MangaPageData = {
      id: newId,
      name: `Página ${updatedPages.length + 1}`,
      layers: newLayers,
      activeLayerId: lInk,
      layerPngs: {},
      speechItems: [],
    };
    const nextPages = [...updatedPages, newPage];
    const map = new Map<string, HTMLCanvasElement>();
    map.set(lBase, createOffscreenCanvas(canvasSize.width, canvasSize.height));
    map.set(lInk, createOffscreenCanvas(canvasSize.width, canvasSize.height));

    layerCanvasesRef.current = map;
    setPages(nextPages);
    setActivePageId(newId);
    setLayers(newLayers);
    setActiveLayerId(lInk);
    setSpeechItems([]);
    setSelectedSpeechId(null);
    setLassoPolygon([]);
    setSelectionMask(null);
    setRenderTick((t) => t + 1);

    timelapseFramesRef.current = [];
    setTimelapseCount(0);
    historyRef.current = [];
    historyIndexRef.current = -1;
    setTimeout(() => {
      commitHistory('Nueva página', newLayers, lInk, []);
    }, 30);
    showToast(`${newPage.name} creada.`);
  };

  const handleDuplicatePage = (id: string) => {
    const updatedPages = snapshotActivePage();
    const src = updatedPages.find((p) => p.id === id);
    if (!src) return;
    const newId = makeId('page');
    const dup: MangaPageData = {
      ...src,
      id: newId,
      name: `${src.name} (copia)`,
      layers: src.layers.map((l) => ({ ...l })),
      layerPngs: { ...src.layerPngs },
      speechItems: src.speechItems.map((s) => ({ ...s })),
    };
    setPages([...updatedPages, dup]);
    showToast(`Página duplicada: ${dup.name}`);
  };

  const handleRenamePage = (id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setPages((prev) => prev.map((p) => (p.id === id ? { ...p, name: trimmed } : p)));
  };

  const handleDeletePage = async (id: string) => {
    transformApiRef.current?.cancelTransform();

    if (pages.length <= 1) {
      const lBase = makeId('layer');
      const lInk = makeId('layer');
      const freshLayers: LayerMeta[] = [
        { id: lBase, name: 'Fondo / Boceto', visible: true, locked: false, opacity: 1, blendMode: 'source-over' },
        { id: lInk, name: 'Entintado', visible: true, locked: false, opacity: 1, blendMode: 'source-over' },
      ];
      const freshMap = new Map<string, HTMLCanvasElement>();
      freshMap.set(lBase, createOffscreenCanvas(canvasSize.width, canvasSize.height));
      freshMap.set(lInk, createOffscreenCanvas(canvasSize.width, canvasSize.height));

      const freshPage: MangaPageData = {
        id: 'page-1',
        name: 'Página 1',
        layers: freshLayers,
        activeLayerId: lInk,
        layerPngs: {},
        speechItems: [],
      };

      layerCanvasesRef.current = freshMap;
      pageHistoriesRef.current.clear();
      pageTimelapsesRef.current.clear();
      setPages([freshPage]);
      setActivePageId('page-1');
      setLayers(freshLayers);
      setActiveLayerId(lInk);
      setSpeechItems([]);
      setSelectedSpeechId(null);
      setLassoPolygon([]);
      setSelectionMask(null);
      setRenderTick((t) => t + 1);

      timelapseFramesRef.current = [];
      setTimelapseCount(0);
      historyRef.current = [];
      historyIndexRef.current = -1;
      setTimeout(() => {
        commitHistory('Página reiniciada', freshLayers, lInk, []);
      }, 30);
      showToast('Página eliminada y reiniciada en blanco.');
      return;
    }

    pageHistoriesRef.current.delete(id);
    pageTimelapsesRef.current.delete(id);
    const updatedPages = snapshotActivePage();
    const remaining = updatedPages.filter((p) => p.id !== id);
    if (id === activePageId) {
      const nextPg = remaining[0];
      const map = await hydratePageCanvases(
        nextPg.layers,
        nextPg.layerPngs,
        canvasSize.width,
        canvasSize.height
      );
      layerCanvasesRef.current = map;
      setActivePageId(nextPg.id);
      setLayers(nextPg.layers);
      setActiveLayerId(nextPg.activeLayerId);
      setSpeechItems(nextPg.speechItems);
      setSelectedSpeechId(null);
      setLassoPolygon([]);
      setSelectionMask(null);
      setRenderTick((t) => t + 1);

      const cachedTimelapse = pageTimelapsesRef.current.get(nextPg.id);
      timelapseFramesRef.current = cachedTimelapse ? [...cachedTimelapse] : [];
      setTimelapseCount(timelapseFramesRef.current.length);

      const cachedHistory = pageHistoriesRef.current.get(nextPg.id);
      if (cachedHistory && cachedHistory.entries.length > 0) {
        historyRef.current = [...cachedHistory.entries];
        historyIndexRef.current = cachedHistory.index;
        syncHistoryFlags();
      } else {
        historyRef.current = [];
        historyIndexRef.current = -1;
        setTimeout(() => {
          commitHistory(`Abrir ${nextPg.name}`, nextPg.layers, nextPg.activeLayerId, nextPg.speechItems);
        }, 30);
      }
    }
    setPages(remaining);
    showToast('Página eliminada.');
  };

  const handleClearPage = (id: string) => {
    if (id === activePageId) {
      transformApiRef.current?.cancelTransform();
      for (const l of layers) {
        const c = layerCanvasesRef.current.get(l.id);
        c?.getContext('2d')?.clearRect(0, 0, canvasSize.width, canvasSize.height);
      }
      setSpeechItems([]);
      setSelectedSpeechId(null);
      setLassoPolygon([]);
      setSelectionMask(null);
      setRenderTick((t) => t + 1);
      commitHistory('Borrar contenido de página', layers, activeLayerId, []);
      showToast('Contenido de la página borrado.');
    } else {
      setPages((prev) =>
        prev.map((p) => (p.id === id ? { ...p, layerPngs: {}, speechItems: [] } : p))
      );
      showToast('Página vaciada.');
    }
  };

  const handleMovePage = (id: string, dir: 'up' | 'down') => {
    const updatedPages = snapshotActivePage();
    const idx = updatedPages.findIndex((p) => p.id === id);
    if (idx < 0) return;
    const target = dir === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= updatedPages.length) return;
    const next = [...updatedPages];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setPages(next);
  };

  // Color Selection & Palette Extraction
  const handleSelectColor = (hex: string) => {
    const norm = hex.toUpperCase();
    setColor(norm);
    setColorHistory((prev) => {
      const filtered = prev.filter((c) => c !== norm);
      return [norm, ...filtered].slice(0, 12);
    });
  };

  const handleToggleFavoriteColor = (hex: string) => {
    const norm = hex.toUpperCase();
    setFavoriteColors((prev) =>
      prev.includes(norm) ? prev.filter((c) => c !== norm) : [norm, ...prev]
    );
  };

  const handleExtractReferencePalette = () => {
    if (!tracing.imageDataUrl) return;
    const img = new Image();
    img.onload = () => {
      const tc = createOffscreenCanvas(120, 120);
      const tCtx = tc.getContext('2d');
      if (!tCtx) return;
      tCtx.drawImage(img, 0, 0, 120, 120);
      const data = tCtx.getImageData(0, 0, 120, 120).data;
      const palette = extractDominantColors(data, 6);
      setTracing((prev) => ({ ...prev, extractedPalette: palette }));
      showToast('Paleta extraída de la imagen de referencia.');
    };
    img.src = tracing.imageDataUrl;
  };

  const handleSelectTool = useCallback(
    (nextTool: ToolId) => {
      const inkNibs: ToolId[] = [
        'gpen',
        'marupen',
        'kabura',
        'schoolpen',
        'fudepen',
        'millipen',
      ];
      if (nextTool === 'bluepencil' && ['#111827', '#374151'].includes(color.toUpperCase())) {
        setColor('#38BDF8');
      } else if (
        tool === 'bluepencil' &&
        inkNibs.includes(nextTool) &&
        color.toUpperCase() === '#38BDF8'
      ) {
        setColor('#111827');
      }
      const defaults = getToolDefaultBrushPatch(nextTool);
      if (defaults) {
        setBrush((b) => ({ ...b, ...defaults }));
      }
      setTool(nextTool);
    },
    [tool, color]
  );
  selectToolShortcutRef.current = handleSelectTool;

  // Mode Switching
  const handleModeChange = (nextMode: StudioMode) => {
    setMode(nextMode);
    if (nextMode === 'manga' && ['pencil', 'brush', 'watercolor'].includes(tool)) {
      handleSelectTool('gpen');
    } else if (
      nextMode === 'conventional' &&
      [
        'gpen',
        'marupen',
        'kabura',
        'bluepencil',
        'mechpencil',
        'schoolpen',
        'fudepen',
        'millipen',
        'whiteink',
        'screentone',
      ].includes(tool)
    ) {
      handleSelectTool('brush');
    }
  };

  // Layer Operations
  const handleAddLayer = () => {
    const id = makeId('layer');
    const newLayer: LayerMeta = {
      id,
      name: `Capa ${layers.length + 1}`,
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'source-over',
    };
    layerCanvasesRef.current.set(id, createOffscreenCanvas(canvasSize.width, canvasSize.height));
    const nextLayers = [...layers, newLayer];
    setLayers(nextLayers);
    setActiveLayerId(id);
    setRenderTick((t) => t + 1);
    commitHistory('Nueva capa', nextLayers, id);
  };

  const handleDeleteLayer = (id: string) => {
    transformApiRef.current?.cancelTransform();
    if (layers.length <= 1) {
      const only = layers[0];
      if (!only) return;
      if (only.locked) {
        showToast('Desbloquea la capa para borrar su contenido.');
        return;
      }
      const c = layerCanvasesRef.current.get(only.id);
      const ctx = c?.getContext('2d', { willReadFrequently: true });
      if (c && ctx) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.restore();
      } else {
        layerCanvasesRef.current.set(only.id, createOffscreenCanvas(canvasSize.width, canvasSize.height));
      }
      setRenderTick((t) => t + 1);
      commitHistory('Limpiar capa', undefined, undefined, undefined, only.id);
      showToast(`Contenido de "${only.name}" borrado.`);
      return;
    }
    const idx = layers.findIndex((l) => l.id === id);
    const nextLayers = layers.filter((l) => l.id !== id);
    layerCanvasesRef.current.delete(id);
    const nextActive =
      activeLayerId === id ? nextLayers[Math.max(0, idx - 1)].id : activeLayerId;
    setLayers(nextLayers);
    setActiveLayerId(nextActive);
    setRenderTick((t) => t + 1);
    commitHistory('Eliminar capa', nextLayers, nextActive);
  };

  const handleDuplicateLayer = (id: string) => {
    const srcMeta = layers.find((l) => l.id === id);
    const srcCanvas = layerCanvasesRef.current.get(id);
    if (!srcMeta || !srcCanvas) return;

    const newId = makeId('layer');
    const copyCanvas = createOffscreenCanvas(canvasSize.width, canvasSize.height);
    copyCanvas.getContext('2d')?.drawImage(srcCanvas, 0, 0);
    layerCanvasesRef.current.set(newId, copyCanvas);

    const idx = layers.findIndex((l) => l.id === id);
    const copyMeta: LayerMeta = {
      ...srcMeta,
      id: newId,
      name: `${srcMeta.name} (copia)`,
    };
    const nextLayers = [...layers.slice(0, idx + 1), copyMeta, ...layers.slice(idx + 1)];
    setLayers(nextLayers);
    setActiveLayerId(newId);
    setRenderTick((t) => t + 1);
    commitHistory('Duplicar capa', nextLayers, newId);
  };

  const handleFlipLayerH = (id: string) => {
    const c = layerCanvasesRef.current.get(id);
    if (!c) return;
    const copy = createOffscreenCanvas(c.width, c.height);
    const copyCtx = copy.getContext('2d')!;
    copyCtx.translate(c.width, 0);
    copyCtx.scale(-1, 1);
    copyCtx.drawImage(c, 0, 0);
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(copy, 0, 0);
    setRenderTick((t) => t + 1);
    commitHistory('Voltear capa horizontalmente');
  };

  const handleFlipLayerV = (id: string) => {
    const c = layerCanvasesRef.current.get(id);
    if (!c) return;
    const copy = createOffscreenCanvas(c.width, c.height);
    const copyCtx = copy.getContext('2d')!;
    copyCtx.translate(0, c.height);
    copyCtx.scale(1, -1);
    copyCtx.drawImage(c, 0, 0);
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(copy, 0, 0);
    setRenderTick((t) => t + 1);
    commitHistory('Voltear capa verticalmente');
  };

  const handleInvertLayer = (id: string) => {
    const c = layerCanvasesRef.current.get(id);
    const ctx = c?.getContext('2d', { willReadFrequently: true });
    if (!ctx || !c) return;
    const img = ctx.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      d[i] = 255 - d[i];
      d[i + 1] = 255 - d[i + 1];
      d[i + 2] = 255 - d[i + 2];
    }
    ctx.putImageData(img, 0, 0);
    setRenderTick((t) => t + 1);
    commitHistory('Invertir colores de capa');
  };

  const handleClearLayer = (id: string) => {
    const layer = layers.find((l) => l.id === id);
    if (!layer) return;
    if (layer.locked) {
      showToast('Desbloquea la capa para limpiarla.');
      return;
    }
    transformApiRef.current?.cancelTransform();
    const c = layerCanvasesRef.current.get(id);
    const ctx = c?.getContext('2d', { willReadFrequently: true });
    if (c && ctx) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.restore();
    } else {
      layerCanvasesRef.current.set(id, createOffscreenCanvas(canvasSize.width, canvasSize.height));
    }
    setRenderTick((t) => t + 1);
    commitHistory('Limpiar capa', undefined, undefined, undefined, id);
    showToast(`Capa "${layer.name}" limpiada.`);
  };

  const handleMergeDown = (id: string) => {
    const idx = layers.findIndex((l) => l.id === id);
    if (idx <= 0) return;
    const topMeta = layers[idx];
    const botMeta = layers[idx - 1];
    const topCanvas = layerCanvasesRef.current.get(topMeta.id);
    const botCanvas = layerCanvasesRef.current.get(botMeta.id);
    if (!topCanvas || !botCanvas) return;

    const botCtx = botCanvas.getContext('2d');
    if (botCtx) {
      botCtx.save();
      botCtx.globalAlpha = topMeta.opacity;
      botCtx.globalCompositeOperation = topMeta.blendMode;
      botCtx.drawImage(topCanvas, 0, 0);
      botCtx.restore();
    }

    layerCanvasesRef.current.delete(topMeta.id);
    const nextLayers = layers.filter((l) => l.id !== topMeta.id);
    setLayers(nextLayers);
    setActiveLayerId(botMeta.id);
    setRenderTick((t) => t + 1);
    commitHistory('Combinar capas', nextLayers, botMeta.id);
  };

  const handleMoveLayer = (id: string, dir: 'up' | 'down') => {
    const idx = layers.findIndex((l) => l.id === id);
    if (idx < 0) return;
    const targetIdx = dir === 'up' ? idx + 1 : idx - 1;
    if (targetIdx < 0 || targetIdx >= layers.length) return;
    const nextLayers = [...layers];
    const [item] = nextLayers.splice(idx, 1);
    nextLayers.splice(targetIdx, 0, item);
    setLayers(nextLayers);
    setRenderTick((t) => t + 1);
    commitHistory('Reordenar capa', nextLayers, activeLayerId);
  };

  const handleUpdateLayer = (id: string, patch: Partial<LayerMeta>) => {
    const nextLayers = layers.map((l) => (l.id === id ? { ...l, ...patch } : l));
    setLayers(nextLayers);
    setRenderTick((t) => t + 1);
  };

  const handleRenameLayer = (id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const nextLayers = layers.map((l) => (l.id === id ? { ...l, name: trimmed } : l));
    setLayers(nextLayers);
    setRenderTick((t) => t + 1);
    commitHistory('Renombrar capa', nextLayers, activeLayerId);
  };

  // Unified Selection Actions (Lasso Polygon + Magic Wand Mask)
  const hasSelectionBounds = () => {
    const hasLasso = lassoPolygon.length > 2;
    const hasMask = selectionMask !== null && selectionMask.length === canvasSize.width * canvasSize.height;
    return { hasLasso, hasMask, any: hasLasso || hasMask };
  };

  const handleFillSelectionSolid = () => {
    const bounds = hasSelectionBounds();
    if (!bounds.any) return;
    const layer = layers.find((l) => l.id === activeLayerId);
    if (!layer || layer.locked) return;
    const c = layerCanvasesRef.current.get(layer.id);
    const ctx = c?.getContext('2d', { willReadFrequently: true });
    if (!ctx || !c) return;

    const img = ctx.getImageData(0, 0, c.width, c.height);
    const [fr, fg, fb, fa] = hexToRgba(color, Math.round(brush.opacity * 255));
    const alphaLock = Boolean(layer.alphaLock);
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const idx = y * c.width + x;
        if (bounds.hasMask && selectionMask![idx] !== 1) continue;
        if (bounds.hasLasso && !isPointInPolygon(x, y, lassoPolygon)) continue;
        blendRgbaPixelSourceOver(img.data, idx * 4, fr, fg, fb, fa, alphaLock);
      }
    }
    ctx.putImageData(img, 0, 0);
    setRenderTick((t) => t + 1);
    commitHistory('Rellenar selección');
  };

  const handleFillSelectionScreentone = () => {
    const bounds = hasSelectionBounds();
    if (!bounds.any) return;
    const layer = layers.find((l) => l.id === activeLayerId);
    if (!layer || layer.locked) return;
    const c = layerCanvasesRef.current.get(layer.id);
    const ctx = c?.getContext('2d', { willReadFrequently: true });
    if (!ctx || !c) return;

    const patCanvas = createOffscreenCanvas(c.width, c.height);
    const pCtx = patCanvas.getContext('2d', { willReadFrequently: true });
    if (!pCtx) return;

    pCtx.fillStyle = createScreentoneCanvasPattern(
      pCtx,
      color,
      brush.screentoneKind,
      brush.screentoneDensity,
      brush.screentoneAngle
    );
    pCtx.fillRect(0, 0, c.width, c.height);

    const patData = pCtx.getImageData(0, 0, c.width, c.height).data;
    const dst = ctx.getImageData(0, 0, c.width, c.height);
    const opacity = Math.max(0.05, brush.opacity);

    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const idx = y * c.width + x;
        if (bounds.hasMask && selectionMask![idx] !== 1) continue;
        if (bounds.hasLasso && !isPointInPolygon(x, y, lassoPolygon)) continue;
        const i = idx * 4;
        if (layer.alphaLock && dst.data[i + 3] === 0) continue;
        const sa = (patData[i + 3] / 255) * opacity;
        if (sa <= 0) continue;
        const da = dst.data[i + 3] / 255;
        const outA = sa + da * (1 - sa);
        if (outA > 0) {
          dst.data[i] = Math.round((patData[i] * sa + dst.data[i] * da * (1 - sa)) / outA);
          dst.data[i + 1] = Math.round((patData[i + 1] * sa + dst.data[i + 1] * da * (1 - sa)) / outA);
          dst.data[i + 2] = Math.round((patData[i + 2] * sa + dst.data[i + 2] * da * (1 - sa)) / outA);
          if (!layer.alphaLock) {
            dst.data[i + 3] = Math.round(outA * 255);
          }
        }
      }
    }
    ctx.putImageData(dst, 0, 0);
    setRenderTick((t) => t + 1);
    commitHistory('Trama en selección');
  };

  const handleClearSelectionArea = () => {
    const bounds = hasSelectionBounds();
    if (!bounds.any) return;
    const layer = layers.find((l) => l.id === activeLayerId);
    if (!layer || layer.locked) return;
    const c = layerCanvasesRef.current.get(layer.id);
    const ctx = c?.getContext('2d', { willReadFrequently: true });
    if (!ctx || !c) return;

    const img = ctx.getImageData(0, 0, c.width, c.height);
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const idx = y * c.width + x;
        if (bounds.hasMask && selectionMask![idx] !== 1) continue;
        if (bounds.hasLasso && !isPointInPolygon(x, y, lassoPolygon)) continue;
        const i = idx * 4;
        img.data[i] = 0;
        img.data[i + 1] = 0;
        img.data[i + 2] = 0;
        img.data[i + 3] = 0;
      }
    }
    ctx.putImageData(img, 0, 0);
    setRenderTick((t) => t + 1);
    commitHistory('Borrar área seleccionada');
  };

  const handleInvertSelection = () => {
    const bounds = hasSelectionBounds();
    if (!bounds.any) return;
    const total = canvasSize.width * canvasSize.height;
    const inverted = new Uint8Array(total);
    for (let y = 0; y < canvasSize.height; y++) {
      for (let x = 0; x < canvasSize.width; x++) {
        const idx = y * canvasSize.width + x;
        const wasMask = !bounds.hasMask || selectionMask![idx] === 1;
        const wasLasso = !bounds.hasLasso || isPointInPolygon(x, y, lassoPolygon);
        inverted[idx] = wasMask && wasLasso ? 0 : 1;
      }
    }
    setLassoPolygon([]);
    setSelectionMask(inverted);
    showToast('Selección invertida.');
  };

  const handleClearAllSelection = () => {
    setLassoPolygon([]);
    setSelectionMask(null);
  };

  // Manga Panel Generator & Quick Effect Line Stamps
  const handleApplyMangaPanels = (layoutId: PanelLayoutId) => {
    const layer = layers.find((l) => l.id === activeLayerId);
    if (!layer || layer.locked) {
      showToast('Desbloquea la capa actual para dibujar viñetas.');
      return;
    }
    const c = layerCanvasesRef.current.get(layer.id);
    const ctx = c?.getContext('2d');
    if (!ctx) return;

    const panels = generateMangaPanels(layoutId, canvasSize.width, canvasSize.height);
    ctx.save();
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = brush.panelThickness;
    ctx.lineJoin = 'miter';
    for (const p of panels) {
      if (p.polygon) {
        ctx.beginPath();
        ctx.moveTo(p.polygon[0].x, p.polygon[0].y);
        for (let i = 1; i < p.polygon.length; i++) {
          ctx.lineTo(p.polygon[i].x, p.polygon[i].y);
        }
        ctx.closePath();
        ctx.stroke();
      } else {
        ctx.strokeRect(p.x, p.y, p.width, p.height);
      }
    }
    ctx.restore();
    setRenderTick((t) => t + 1);
    commitHistory('Viñetas manga');
    showToast('Plantilla de viñetas aplicada en la capa actual.');
  };

  const stampSegmentsToActiveLayer = (
    segments: Array<{ x1: number; y1: number; x2: number; y2: number; thickness: number; tapered?: boolean }>,
    label: string
  ) => {
    const layer = layers.find((l) => l.id === activeLayerId);
    if (!layer || layer.locked) {
      showToast('Desbloquea la capa actual para aplicar líneas.');
      return;
    }
    const c = layerCanvasesRef.current.get(layer.id);
    const ctx = c?.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.globalAlpha = brush.opacity;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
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
    ctx.restore();
    setRenderTick((t) => t + 1);
    commitHistory(label);
    showToast(`${label} aplicadas en la capa actual.`);
  };

  const handleQuickApplySpeedLines = () => {
    const lines = generateSpeedLines(
      0,
      0,
      canvasSize.width,
      canvasSize.height,
      brush.speedLineAngle,
      brush.focusLineDensity * 0.75,
      {
        mode: brush.speedLineMode,
        gapPercent: brush.speedLineGap,
        tapered: brush.speedLineTaper,
      }
    );
    stampSegmentsToActiveLayer(lines, 'Líneas de velocidad');
  };

  const handleQuickApplyFocusLines = () => {
    const rays = generateFocusLines(
      canvasSize.width / 2,
      canvasSize.height / 2,
      canvasSize.width,
      canvasSize.height,
      brush.focusLineDensity,
      brush.focusInnerRadius,
      brush.focusLineTaper
    );
    stampSegmentsToActiveLayer(rays, 'Líneas de enfoque');
  };

  const handleFitView = () => {
    const availH = window.innerHeight - 130;
    const availW = window.innerWidth - (window.innerWidth >= 768 ? 410 : 32);
    const z = Math.min(availW / canvasSize.width, availH / canvasSize.height, 1.5);
    setZoom(Math.max(0.1, Math.min(32, Number(z.toFixed(2)))));
    setPan({ x: 0, y: 0 });
  };

  // Speech Bubbles & Onomatopoeias
  const handleAddSpeechItem = (x: number, y: number, kind: 'bubble' | 'onomatopoeia') => {
    const item: SpeechItem =
      kind === 'bubble'
        ? {
            id: makeId('speech'),
            kind: 'bubble',
            style: 'classic',
            text: '¡Hola!',
            x,
            y,
            width: 170,
            height: 86,
            fontSize: 18,
            color: '#111827',
            bgColor: '#FFFFFF',
            rotation: 0,
            tailX: 20,
            tailY: 74,
          }
        : {
            id: makeId('ono'),
            kind: 'onomatopoeia',
            style: 'shout',
            text: '¡BOOM!',
            x,
            y,
            width: 210,
            height: 70,
            fontSize: 38,
            color: color === '#FFFFFF' ? '#DC2626' : color,
            bgColor: 'transparent',
            rotation: -10,
          };

    const next = [...speechItems, item];
    setSpeechItems(next);
    setSelectedSpeechId(item.id);
    setRightTab('properties');
    commitHistory(kind === 'bubble' ? 'Globo de texto' : 'Onomatopeya', undefined, undefined, next);
  };

  const handleUpdateSpeech = (id: string, patch: Partial<SpeechItem>) => {
    setSpeechItems((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handleDeleteSpeech = (id: string) => {
    const next = speechItems.filter((s) => s.id !== id);
    setSpeechItems(next);
    if (selectedSpeechId === id) setSelectedSpeechId(null);
    commitHistory('Eliminar texto', undefined, undefined, next);
  };

  function wrapSpeechParagraphs(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number
  ): string[] {
    const paragraphs = text.split(/\r?\n/);
    const lines: string[] = [];
    for (const para of paragraphs) {
      const words = para.split(' ');
      let current = '';
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (ctx.measureText(candidate).width <= maxWidth || !current) {
          current = candidate;
        } else {
          lines.push(current);
          current = word;
        }
      }
      lines.push(current);
    }
    return lines;
  }

  function renderSpeechItemToCtx(ctx: CanvasRenderingContext2D, item: SpeechItem) {
    ctx.save();
    if (item.kind === 'bubble' && item.style !== 'caption') {
      const tx = item.x + (item.tailX ?? 20);
      const ty = item.y + (item.tailY ?? item.height / 2 + 34);
      ctx.fillStyle = item.bgColor;
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 2.5;
      if (item.style === 'thought') {
        ctx.beginPath();
        ctx.arc((item.x + tx) / 2, (item.y + item.height / 3 + ty) / 2, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(tx, ty, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(item.x - 12, item.y + item.height * 0.25);
        ctx.lineTo(item.x + 12, item.y + item.height * 0.25);
        ctx.lineTo(tx, ty);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.translate(item.x, item.y);
    ctx.rotate((item.rotation * Math.PI) / 180);

    if (item.kind === 'bubble') {
      const w = item.width;
      const h = item.height;
      ctx.fillStyle = item.bgColor;
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = item.style === 'shout' ? 4 : 2.5;
      if (item.style === 'thought') ctx.setLineDash([6, 4]);
      ctx.beginPath();
      if (item.style === 'caption') ctx.rect(-w / 2, -h / 2, w, h);
      else if (item.style === 'shout') ctx.roundRect(-w / 2, -h / 2, w, h, 14);
      else ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = item.color;
      ctx.font = `600 ${item.fontSize}px "DM Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (item.vertical) {
        const cols = item.text.split(/\r?\n/);
        const colStep = item.fontSize * 1.18;
        const charStep = item.fontSize * 1.05;
        const startX = ((cols.length - 1) * colStep) / 2;
        cols.forEach((col, cIdx) => {
          const chars = Array.from(col);
          const colX = startX - cIdx * colStep;
          const startY = -((chars.length - 1) * charStep) / 2;
          chars.forEach((ch, rIdx) => {
            ctx.fillText(ch, colX, startY + rIdx * charStep);
          });
        });
      } else {
        const lines = wrapSpeechParagraphs(ctx, item.text, Math.max(40, w - 26));
        const lineH = item.fontSize * 1.18;
        const startY = -((lines.length - 1) * lineH) / 2;
        lines.forEach((line, idx) => {
          ctx.fillText(line, 0, startY + idx * lineH, w - 20);
        });
      }
    } else {
      ctx.font = `800 ${item.fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#FFFFFF';
      ctx.fillStyle = item.color;

      if (item.vertical) {
        const cols = item.text.split(/\r?\n/);
        const colStep = item.fontSize * 1.15;
        const charStep = item.fontSize * 1.02;
        const startX = ((cols.length - 1) * colStep) / 2;
        cols.forEach((col, cIdx) => {
          const chars = Array.from(col);
          const colX = startX - cIdx * colStep;
          const startY = -((chars.length - 1) * charStep) / 2;
          chars.forEach((ch, rIdx) => {
            ctx.strokeText(ch, colX, startY + rIdx * charStep);
            ctx.fillText(ch, colX, startY + rIdx * charStep);
          });
        });
      } else {
        const lines = item.text.split(/\r?\n/);
        const lineH = item.fontSize * 1.12;
        const startY = -((lines.length - 1) * lineH) / 2;
        lines.forEach((line, idx) => {
          ctx.strokeText(line, 0, startY + idx * lineH);
          ctx.fillText(line, 0, startY + idx * lineH);
        });
      }
    }
    ctx.restore();
  }

  const handleStampSpeechItems = () => {
    if (speechItems.length === 0) return;
    const layer = layers.find((l) => l.id === activeLayerId);
    if (!layer || layer.locked) {
      showToast('Desbloquea la capa para estampar los globos.');
      return;
    }
    const c = layerCanvasesRef.current.get(layer.id);
    const ctx = c?.getContext('2d');
    if (!ctx) return;

    for (const item of speechItems) {
      renderSpeechItemToCtx(ctx, item);
    }
    setSpeechItems([]);
    setSelectedSpeechId(null);
    setRenderTick((t) => t + 1);
    commitHistory('Estampar globos', layers, activeLayerId, []);
    showToast('Globos estampados en la capa activa.');
  };

  // Build Flattened Export Canvas
  const buildExportCanvas = (options: { transparentBg?: boolean } = {}): HTMLCanvasElement => {
    const out = createOffscreenCanvas(canvasSize.width, canvasSize.height);
    const ctx = out.getContext('2d', { willReadFrequently: true })!;
    if (!options.transparentBg) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, out.width, out.height);
    }

    renderLayersWithClipping(ctx, out.width, out.height, layers, layerCanvasesRef.current);

    for (const item of speechItems) {
      renderSpeechItemToCtx(ctx, item);
    }

    if (colorFilter !== 'color') {
      const imgData = ctx.getImageData(0, 0, out.width, out.height);
      applyColorFilterToPixels(imgData.data, colorFilter, bwThreshold);
      ctx.putImageData(imgData, 0, 0);
    }

    return out;
  };

  const triggerDownload = (blobOrUrl: Blob | string, filename: string) => {
    const a = document.createElement('a');
    const objectUrl =
      typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (typeof blobOrUrl !== 'string') {
      setTimeout(() => URL.revokeObjectURL(objectUrl), 2000);
    }
  };

  const handleExportPng = () => {
    const out = buildExportCanvas({ transparentBg: transparentPng });
    triggerDownload(out.toDataURL('image/png'), `tintastudio-${Date.now()}.png`);
    showToast(transparentPng ? 'PNG transparente exportado.' : 'Imagen PNG exportada.');
  };

  const handleExportJpg = () => {
    const out = buildExportCanvas();
    triggerDownload(out.toDataURL('image/jpeg', 0.92), `tintastudio-${Date.now()}.jpg`);
    showToast('Imagen JPG exportada.');
  };

  const handleExportPdf = () => {
    const out = buildExportCanvas();
    const jpgDataUrl = out.toDataURL('image/jpeg', 0.92);
    const jpegBytes = dataUrlToBytes(jpgDataUrl);
    const pdfBytes = buildSinglePagePdfFromJpeg(jpegBytes, out.width, out.height);
    const blob = new Blob([pdfBytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
    triggerDownload(blob, `tintastudio-${Date.now()}.pdf`);
    showToast('Documento PDF exportado.');
  };

  const handleExportMultiPagePdf = async () => {
    const updatedPages = snapshotActivePage();
    const pdfInputs: Array<{ jpegBytes: Uint8Array; widthPx: number; heightPx: number }> = [];

    for (const pg of updatedPages) {
      const map = await hydratePageCanvases(
        pg.layers,
        pg.layerPngs,
        canvasSize.width,
        canvasSize.height
      );
      const out = createOffscreenCanvas(canvasSize.width, canvasSize.height);
      const ctx = out.getContext('2d', { willReadFrequently: true })!;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, out.width, out.height);
      renderLayersWithClipping(ctx, out.width, out.height, pg.layers, map);
      for (const item of pg.speechItems) {
        renderSpeechItemToCtx(ctx, item);
      }
      if (colorFilter !== 'color') {
        const imgData = ctx.getImageData(0, 0, out.width, out.height);
        applyColorFilterToPixels(imgData.data, colorFilter, bwThreshold);
        ctx.putImageData(imgData, 0, 0);
      }
      pdfInputs.push({
        jpegBytes: dataUrlToBytes(out.toDataURL('image/jpeg', 0.9)),
        widthPx: out.width,
        heightPx: out.height,
      });
    }

    const pdfBytes = buildMultiPagePdfFromJpegs(pdfInputs);
    const blob = new Blob([pdfBytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
    triggerDownload(blob, `tintastudio-manga-${updatedPages.length}pags.pdf`);
    showToast(`PDF multipágina (${updatedPages.length} páginas) exportado.`);
  };

  const handleExportProjectJson = () => {
    const updatedPages = snapshotActivePage();
    const activePg = updatedPages.find((p) => p.id === activePageId) ?? updatedPages[0];
    const payload = {
      version: 2,
      width: canvasSize.width,
      height: canvasSize.height,
      pages: updatedPages,
      activePageId,
      layers: activePg.layers,
      activeLayerId: activePg.activeLayerId,
      layerPngs: activePg.layerPngs,
      speechItems: activePg.speechItems,
      updatedAt: Date.now(),
    };
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    triggerDownload(blob, `proyecto-tintastudio-${Date.now()}.json`);
    showToast('Archivo de proyecto .JSON guardado.');
  };
  exportJsonShortcutRef.current = handleExportProjectJson;

  const handleImportProjectJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.layers)) {
          showToast('Archivo JSON inválido.');
          return;
        }
        transformApiRef.current?.cancelTransform();
        pageHistoriesRef.current.clear();
        pageTimelapsesRef.current.clear();
        const w = Number(parsed.width) || DEFAULT_WIDTH;
        const h = Number(parsed.height) || DEFAULT_HEIGHT;
        const restoredPages: MangaPageData[] =
          Array.isArray(parsed.pages) && parsed.pages.length > 0
            ? parsed.pages
            : [
                {
                  id: 'page-1',
                  name: 'Página 1',
                  layers: parsed.layers,
                  activeLayerId: parsed.activeLayerId ?? parsed.layers[0].id,
                  layerPngs: parsed.layerPngs ?? {},
                  speechItems: parsed.speechItems ?? [],
                },
              ];
        const activePg =
          restoredPages.find((p) => p.id === parsed.activePageId) ?? restoredPages[0];
        const map = await hydratePageCanvases(activePg.layers, activePg.layerPngs, w, h);

        layerCanvasesRef.current = map;
        setCanvasSize({ width: w, height: h });
        setPages(restoredPages);
        setActivePageId(activePg.id);
        setLayers(activePg.layers);
        setActiveLayerId(activePg.activeLayerId);
        setSpeechItems(activePg.speechItems ?? []);
        setLassoPolygon([]);
        setSelectionMask(null);
        timelapseFramesRef.current = [];
        setTimelapseCount(0);
        setRenderTick((t) => t + 1);

        historyRef.current = [];
        historyIndexRef.current = -1;
        setTimeout(() => {
          commitHistory(
            'Proyecto importado',
            activePg.layers,
            activePg.activeLayerId,
            activePg.speechItems ?? []
          );
        }, 30);
        showToast('Proyecto .JSON cargado.');
      } catch {
        showToast('Error al leer el proyecto .JSON.');
      }
    };
    reader.readAsText(file);
  };

  const handleExportTimelapseWebm = async () => {
    const frames = timelapseFramesRef.current;
    if (frames.length < 2 || typeof MediaRecorder === 'undefined') {
      showToast('Dibuja varios trazos antes de exportar el timelapse.');
      return;
    }
    showToast('Generando video timelapse...');
    const firstImg = new Image();
    firstImg.src = frames[0];
    await new Promise<void>((res) => {
      firstImg.onload = () => res();
      firstImg.onerror = () => res();
    });

    const vc = createOffscreenCanvas(firstImg.width || 480, firstImg.height || 580);
    const vCtx = vc.getContext('2d')!;
    const stream = vc.captureStream(12);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    const donePromise = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
    });
    recorder.start();

    for (const fUrl of frames) {
      const img = new Image();
      img.src = fUrl;
      await new Promise<void>((res) => {
        img.onload = () => res();
        img.onerror = () => res();
      });
      vCtx.drawImage(img, 0, 0, vc.width, vc.height);
      await new Promise((r) => setTimeout(r, 90));
    }
    recorder.stop();
    const videoBlob = await donePromise;
    triggerDownload(videoBlob, `timelapse-tintastudio-${Date.now()}.webm`);
    showToast('Video Timelapse WebM exportado.');
  };

  // Import Own Image onto New Layer
  const handleImportImageLayer = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const id = makeId('layer');
        const c = createOffscreenCanvas(canvasSize.width, canvasSize.height);
        const ctx = c.getContext('2d');
        if (ctx) {
          const scale = Math.min(canvasSize.width / img.width, canvasSize.height / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          const dx = (canvasSize.width - dw) / 2;
          const dy = (canvasSize.height - dh) / 2;
          ctx.drawImage(img, dx, dy, dw, dh);
        }
        layerCanvasesRef.current.set(id, c);
        const newLayer: LayerMeta = {
          id,
          name: file.name.slice(0, 22) || 'Imagen importada',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'source-over',
        };
        const nextLayers = [...layers, newLayer];
        setLayers(nextLayers);
        setActiveLayerId(id);
        setRenderTick((t) => t + 1);
        commitHistory('Importar imagen', nextLayers, id);
        showToast('Imagen cargada en una nueva capa.');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleUploadTracingImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setTracing({
        imageDataUrl: String(reader.result),
        opacity: 0.45,
        scale: 1,
        offsetX: 0,
        offsetY: 0,
        visible: true,
        showSubView: true,
        extractedPalette: [],
      });
      showToast('Imagen de referencia cargada para calco y sub-vista.');
    };
    reader.readAsDataURL(file);
  };

  // New Canvas Reset
  const handleNewCanvas = (w: number, h: number) => {
    const baseId = makeId('layer');
    const inkId = makeId('layer');
    const pageId = makeId('page');
    const nextLayers: LayerMeta[] = [
      { id: baseId, name: 'Boceto', visible: true, locked: false, opacity: 1, blendMode: 'source-over' },
      { id: inkId, name: 'Entintado', visible: true, locked: false, opacity: 1, blendMode: 'source-over' },
    ];
    const map = new Map<string, HTMLCanvasElement>();
    map.set(baseId, createOffscreenCanvas(w, h));
    map.set(inkId, createOffscreenCanvas(w, h));
    layerCanvasesRef.current = map;

    transformApiRef.current?.cancelTransform();
    pageHistoriesRef.current.clear();
    pageTimelapsesRef.current.clear();
    setCanvasSize({ width: w, height: h });
    setPages([
      {
        id: pageId,
        name: 'Página 1',
        layers: nextLayers,
        activeLayerId: inkId,
        layerPngs: {},
        speechItems: [],
      },
    ]);
    setActivePageId(pageId);
    setLayers(nextLayers);
    setActiveLayerId(inkId);
    setSpeechItems([]);
    setSelectedSpeechId(null);
    setLassoPolygon([]);
    setSelectionMask(null);
    setMannequin(createMannequinInCanvas('standing', w, h));
    setProportionTransform({
      x: w * 0.5,
      y: h * 0.5,
      scale: Math.max(0.8, Number(((w / 1600) * 1.65).toFixed(2))),
      rotationDeg: 0,
      locked: false,
    });
    setExerciseTransform({
      x: w * 0.5,
      y: h * 0.5,
      scale: Math.max(0.75, Number(((w / 1600) * 1.4).toFixed(2))),
      rotationDeg: 0,
      locked: false,
    });
    setPerspective((p) => ({
      ...p,
      vp1: { x: w * 0.5, y: h * 0.42 },
      vp2: { x: w * 0.85, y: h * 0.42 },
      vp3: { x: w * 0.5, y: h * 0.92 },
      rulerOrigin: undefined,
      symmetryCenter: undefined,
    }));
    setPan({ x: 0, y: 0 });
    setRotationDeg(0);
    setFlippedH(false);
    timelapseFramesRef.current = [];
    setTimelapseCount(0);
    setRenderTick((t) => t + 1);
    historyRef.current = [];
    historyIndexRef.current = -1;
    setTimeout(() => {
      commitHistory('Nuevo lienzo', nextLayers, inkId, []);
    }, 30);
    showToast(`Nuevo lienzo creado (${w} × ${h} px).`);
  };

  const handleToggleChallengeComplete = (id: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setChallengeProgress((prev) => {
      const exists = prev.completedIds.includes(id);
      const completedIds = exists
        ? prev.completedIds.filter((c) => c !== id)
        : [...prev.completedIds, id];
      const streak =
        !exists && prev.lastCompletedDate !== today ? prev.streak + 1 : prev.streak;
      const next: DailyChallengeProgress = {
        completedIds,
        streak,
        lastCompletedDate: !exists ? today : prev.lastCompletedDate,
      };
      saveChallengeProgress(next);
      return next;
    });
  };

  const cycleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'neutral' : prev === 'neutral' ? 'dark' : 'light'));
  };

  const themeBgShell =
    theme === 'neutral'
      ? 'bg-zinc-300 text-zinc-900'
      : 'bg-neutral-100 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100';

  const themePanelSurface =
    theme === 'neutral'
      ? 'bg-zinc-200 border-zinc-400 text-zinc-900'
      : 'bg-white dark:bg-neutral-950 border-neutral-200 dark:border-neutral-800';

  const selectedSpeech = speechItems.find((s) => s.id === selectedSpeechId) ?? null;
  const displayPages = pages.map((pg) =>
    pg.id === activePageId ? { ...pg, layers, speechItems } : pg
  );

  return (
    <div
      data-mode={mode}
      data-tool={tool}
      data-theme={theme}
      onContextMenu={(e) => {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
        }
      }}
      className={`h-dvh w-screen flex flex-col overflow-hidden select-none ${themeBgShell}`}
    >
      {/* Top Bar */}
      <header
        className={`h-12 shrink-0 px-2 sm:px-3 md:px-4 border-b flex items-center justify-between gap-1.5 sm:gap-2 z-30 ${themePanelSurface}`}
      >
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <span className="font-display font-extrabold text-sm sm:text-base tracking-tight whitespace-nowrap shrink-0">
            TintaStudio
          </span>

          <div
            role="group"
            aria-label="Modo de trabajo"
            className="hidden sm:flex items-center p-0.5 rounded-lg bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shrink-0"
          >
            <button
              type="button"
              onClick={() => handleModeChange('conventional')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                mode === 'conventional'
                  ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'
              }`}
            >
              Dibujo convencional
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('manga')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                mode === 'manga'
                  ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'
              }`}
            >
              Modo Manga
            </button>
          </div>

          {/* Quick Page Indicator & Add Page on Desktop */}
          <div className="hidden lg:flex items-center rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-100/80 dark:bg-neutral-900 overflow-hidden shrink-0">
            <button
              type="button"
              onClick={() => setRightTab('pages')}
              title="Gestionar páginas del proyecto"
              className="px-2.5 py-1 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 whitespace-nowrap"
            >
              Pág. {Math.max(1, pages.findIndex((p) => p.id === activePageId) + 1)}/{pages.length}
            </button>
            <button
              type="button"
              onClick={handleAddPage}
              aria-label="Nueva página rápida"
              title="Crear nueva página"
              className="w-7 h-7 flex items-center justify-center border-l border-neutral-200 dark:border-neutral-800 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={!historyMeta.canUndo}
            onClick={handleUndo}
            aria-label="Deshacer"
            title="Deshacer (Ctrl+Z)"
            className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50/80 dark:bg-neutral-900 flex items-center gap-1.5 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 transition-colors shrink-0"
          >
            <Undo2 className="w-4 h-4 shrink-0" />
            <span className="hidden xl:inline">Deshacer</span>
          </button>
          <button
            type="button"
            disabled={!historyMeta.canRedo}
            onClick={handleRedo}
            aria-label="Rehacer"
            title="Rehacer (Ctrl+Shift+Z)"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50/80 dark:bg-neutral-900 flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 transition-colors shrink-0"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          {/* Quick Stroke Stabilizer Toggle & Popover */}
          <div ref={stabilizerMenuRef} className="relative ml-0.5 sm:ml-1">
            <button
              type="button"
              onClick={() => setStabilizerMenuOpen((v) => !v)}
              aria-label="Estabilizador de trazo"
              aria-expanded={stabilizerMenuOpen}
              title="Estabilizador de trazo"
              className={`h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold border transition-colors whitespace-nowrap ${
                brush.smoothing > 0.25 || brush.stabilizerRope > 0
                  ? 'bg-blue-600 text-white border-blue-600'
                  : brush.smoothing > 0
                  ? 'border-blue-300 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300'
                  : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <Spline className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Estabilizador</span>
              {(brush.stabilizerRope > 0 || brush.smoothing > 0) && (
                <span className="font-mono text-[10px] opacity-90">
                  {brush.stabilizerRope > 0 ? `${brush.stabilizerRope}px` : `${Math.round(brush.smoothing * 100)}%`}
                </span>
              )}
            </button>

            {stabilizerMenuOpen && (
              <div
                role="dialog"
                aria-label="Opciones rápidas de estabilizador"
                className={`fixed left-3 right-3 top-14 mx-auto max-w-[320px] sm:inset-auto sm:mx-0 sm:absolute sm:left-1/2 sm:-translate-x-1/2 sm:top-full sm:mt-2 sm:w-72 rounded-2xl border p-3.5 shadow-2xl ring-1 ring-black/5 dark:ring-white/10 z-50 space-y-3 text-xs ${
                  theme === 'neutral'
                    ? 'bg-zinc-100 border-zinc-400 text-zinc-900'
                    : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-200 dark:border-neutral-800">
                  <span className="inline-flex items-center gap-1.5 font-display font-bold text-sm">
                    <Spline className="w-4 h-4 text-blue-600" />
                    Estabilizador de trazo
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setBrush((b) => ({ ...b, smoothing: 0, stabilizerRope: 0 }));
                      }}
                      className="px-2 py-1 rounded-md text-[11px] font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700"
                    >
                      Desactivar
                    </button>
                    <button
                      type="button"
                      onClick={() => setStabilizerMenuOpen(false)}
                      aria-label="Cerrar estabilizador"
                      className="w-7 h-7 rounded-md flex items-center justify-center text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { label: 'Suave', desc: '22%', smoothing: 0.22, rope: 0 },
                    { label: 'Medio', desc: '45%', smoothing: 0.45, rope: 0 },
                    { label: 'Alto', desc: '5 px', smoothing: 0.65, rope: 5 },
                    { label: 'Cuerda', desc: '12 px', smoothing: 0.78, rope: 12 },
                  ].map((preset) => {
                    const isActive =
                      Math.abs(brush.smoothing - preset.smoothing) < 0.06 &&
                      Math.abs(brush.stabilizerRope - preset.rope) <= 1;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setBrush((b) => ({
                            ...b,
                            smoothing: preset.smoothing,
                            stabilizerRope: preset.rope,
                          }));
                        }}
                        className={`flex items-center justify-between px-2.5 py-2 rounded-lg border font-medium transition-colors ${
                          isActive
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                        }`}
                      >
                        <span>{preset.label}</span>
                        <span className="font-mono text-[10px] opacity-80">{preset.desc}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2.5 pt-1">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-neutral-600 dark:text-neutral-400">Suavizado</span>
                      <span className="font-mono font-semibold">{Math.round(brush.smoothing * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={95}
                      value={Math.round(brush.smoothing * 100)}
                      onChange={(e) =>
                        setBrush((b) => ({ ...b, smoothing: Number(e.target.value) / 100 }))
                      }
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-neutral-600 dark:text-neutral-400">Cuerda de arrastre</span>
                      <span className="font-mono font-semibold">{brush.stabilizerRope} px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={28}
                      value={brush.stabilizerRope}
                      onChange={(e) =>
                        setBrush((b) => ({ ...b, stabilizerRope: Number(e.target.value) }))
                      }
                      className="w-full accent-blue-600"
                    />
                    <p className="mt-1 text-[10px] leading-snug text-neutral-500 dark:text-neutral-400">
                      La cuerda de arrastre dibuja detrás del puntero para suavizar curvas; déjala en 0 px para trazo directo.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="hidden lg:flex items-center gap-1 ml-2 pl-2 border-l border-neutral-200 dark:border-neutral-800">
            <button
              type="button"
              onClick={() => handleZoomAnchoredAtCenter(zoom / 1.25)}
              aria-label="Alejar zoom"
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="font-mono text-xs min-w-[3.5rem] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => handleZoomAnchoredAtCenter(zoom * 1.25)}
              aria-label="Acercar zoom"
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={cycleTheme}
            aria-label={
              theme === 'light'
                ? 'Cambiar a contraste neutro'
                : theme === 'neutral'
                ? 'Activar modo oscuro'
                : 'Activar modo claro'
            }
            title={`Tema actual: ${theme === 'light' ? 'Claro' : theme === 'neutral' ? 'Neutro' : 'Oscuro'}`}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            {theme === 'light' ? (
              <Contrast className="w-4 h-4" />
            ) : theme === 'neutral' ? (
              <Moon className="w-4 h-4" />
            ) : (
              <Sun className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setDidacticOpen((v) => !v)}
            className={`hidden md:inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              didacticOpen
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Academia</span>
          </button>

          <PWAInstallButton />

          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Archivo</span>
          </button>
        </div>
      </header>

      {/* Main Workspace (reverses horizontally when leftHanded is active!) */}
      <div className={`flex-1 flex min-h-0 relative ${leftHanded ? 'flex-row-reverse' : 'flex-row'}`}>
        <Toolbar
          activeTool={tool}
          mode={mode}
          leftHanded={leftHanded}
          onSelectTool={handleSelectTool}
          variant="rail"
        />

        <DidacticDrawer
          open={didacticOpen}
          onClose={() => setDidacticOpen(false)}
          proportionGuide={proportionGuide}
          proportionOpacity={proportionOpacity}
          proportionTransform={proportionTransform}
          onChangeProportionGuide={handleSelectProportionGuide}
          onChangeProportionOpacity={setProportionOpacity}
          onUpdateProportionTransform={setProportionTransform}
          onResetProportionTransform={handleResetProportionTransform}
          showMannequin={showMannequin}
          mannequinOpacity={mannequinOpacity}
          mannequinLocked={mannequinLocked}
          onToggleMannequin={setShowMannequin}
          onToggleMannequinLock={() => setMannequinLocked((v) => !v)}
          onChangeMannequinOpacity={setMannequinOpacity}
          onScaleMannequin={(factor) => setMannequin((m) => scaleMannequin(m, factor))}
          onApplyMannequinPose={(poseKey) => {
            setMannequinLocked(false);
            setMannequin(createMannequinInCanvas(poseKey, canvasSize.width, canvasSize.height));
          }}
          exerciseId={exerciseId}
          exerciseTransform={exerciseTransform}
          onChangeExercise={handleSelectExercise}
          onUpdateExerciseTransform={setExerciseTransform}
          onResetExerciseTransform={handleResetExerciseTransform}
          tracing={tracing}
          onUpdateTracing={(patch) => setTracing((prev) => ({ ...prev, ...patch }))}
          onUploadTracingImage={handleUploadTracingImage}
          onPickColor={handleSelectColor}
          onSelectToolByName={handleSelectTool}
          challengeProgress={challengeProgress}
          onToggleChallengeComplete={handleToggleChallengeComplete}
        />

        <CanvasStage
          width={canvasSize.width}
          height={canvasSize.height}
          layers={layers}
          activeLayerId={activeLayerId}
          layerCanvasesRef={layerCanvasesRef}
          renderTick={renderTick}
          tool={tool}
          color={color}
          brush={brush}
          colorFilter={colorFilter}
          bwThreshold={bwThreshold}
          zoom={zoom}
          pan={pan}
          rotationDeg={rotationDeg}
          flippedH={flippedH}
          onChangeZoom={setZoom}
          onChangePan={setPan}
          onChangeRotation={setRotationDeg}
          onPickColor={handleSelectColor}
          onCommitHistory={(lbl) => commitHistory(lbl, undefined, undefined, undefined, activeLayerId)}
          onUndoGesture={handleUndo}
          onRedoGesture={handleRedo}
          canUndo={historyMeta.canUndo}
          canRedo={historyMeta.canRedo}
          leftHanded={leftHanded}
          guideType={guideType}
          perspective={perspective}
          onUpdatePerspective={setPerspective}
          showPrintGuides={showPrintGuides}
          proportionGuide={proportionGuide}
          proportionOpacity={proportionOpacity}
          proportionTransform={proportionTransform}
          onUpdateProportionTransform={setProportionTransform}
          onToggleProportionLock={() =>
            setProportionTransform((t) => ({ ...t, locked: !t.locked }))
          }
          exerciseId={exerciseId}
          exerciseTransform={exerciseTransform}
          onUpdateExerciseTransform={setExerciseTransform}
          onToggleExerciseLock={() =>
            setExerciseTransform((t) => ({ ...t, locked: !t.locked }))
          }
          tracing={tracing}
          showMannequin={showMannequin}
          mannequin={mannequin}
          mannequinOpacity={mannequinOpacity}
          mannequinLocked={mannequinLocked}
          onUpdateMannequin={setMannequin}
          onToggleMannequinLock={() => setMannequinLocked((v) => !v)}
          onCloseMannequin={() => setShowMannequin(false)}
          onClearGuide={() => setGuideType('none')}
          onToggleSnapToGuide={() =>
            setPerspective((p) => ({ ...p, snapToGuide: !p.snapToGuide }))
          }
          onClearProportionGuide={() => setProportionGuide('none')}
          onClearExercise={() => setExerciseId('none')}
          onClearPrintGuides={() => setShowPrintGuides(false)}
          onHideTracing={() => setTracing((t) => ({ ...t, visible: false }))}
          onClearSelection={handleClearAllSelection}
          onResetRotation={() => setRotationDeg(0)}
          speechItems={speechItems}
          selectedSpeechId={selectedSpeechId}
          onSelectSpeech={setSelectedSpeechId}
          onAddSpeechItem={handleAddSpeechItem}
          onUpdateSpeech={handleUpdateSpeech}
          lassoPolygon={lassoPolygon}
          onChangeLassoPolygon={setLassoPolygon}
          selectionMask={selectionMask}
          onChangeSelectionMask={setSelectionMask}
          onTransformStateChange={setTransformInfo}
          transformApiRef={transformApiRef}
          onNotifyBlocked={showToast}
        />

        {/* Right Panel: Properties, Layers & Pages */}
        <aside
          aria-label="Panel de propiedades y capas"
          className={`hidden md:flex flex-col w-72 shrink-0 ${
            leftHanded ? 'border-r' : 'border-l'
          } ${themePanelSurface}`}
        >
          <div className="grid grid-cols-3 border-b border-neutral-200 dark:border-neutral-800">
            <button
              type="button"
              onClick={() => setRightTab('properties')}
              className={`h-10 text-xs font-semibold border-b-2 transition-colors ${
                rightTab === 'properties'
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              Ajustes
            </button>
            <button
              type="button"
              onClick={() => setRightTab('layers')}
              className={`h-10 text-xs font-semibold border-b-2 transition-colors ${
                rightTab === 'layers'
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              Capas ({layers.length})
            </button>
            <button
              type="button"
              onClick={() => setRightTab('pages')}
              className={`h-10 text-xs font-semibold border-b-2 transition-colors ${
                rightTab === 'pages'
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              Páginas ({pages.length})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto studio-scroll p-3.5">
            {rightTab === 'properties' && (
              <PropertiesPanel
                mode={mode}
                tool={tool}
                color={color}
                colorHistory={colorHistory}
                favoriteColors={favoriteColors}
                onChangeColor={handleSelectColor}
                onToggleFavoriteColor={handleToggleFavoriteColor}
                brush={brush}
                onChangeBrush={(patch) => setBrush((b) => ({ ...b, ...patch }))}
                guideType={guideType}
                onChangeGuideType={setGuideType}
                perspective={perspective}
                onUpdatePerspective={setPerspective}
                showPrintGuides={showPrintGuides}
                onTogglePrintGuides={setShowPrintGuides}
                colorFilter={colorFilter}
                onChangeColorFilter={setColorFilter}
                bwThreshold={bwThreshold}
                onChangeBwThreshold={setBwThreshold}
                zoom={zoom}
                rotationDeg={rotationDeg}
                flippedH={flippedH}
                onChangeZoom={handleZoomAnchoredAtCenter}
                onChangeRotation={setRotationDeg}
                onToggleFlipH={() => setFlippedH((v) => !v)}
                onFitView={handleFitView}
                onResetView={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                  setRotationDeg(0);
                  setFlippedH(false);
                }}
                onApplyMangaPanels={handleApplyMangaPanels}
                onQuickApplySpeedLines={handleQuickApplySpeedLines}
                onQuickApplyFocusLines={handleQuickApplyFocusLines}
                selectedSpeech={selectedSpeech}
                onUpdateSpeech={handleUpdateSpeech}
                onDeleteSpeech={handleDeleteSpeech}
                onStampSpeechItems={handleStampSpeechItems}
                speechCount={speechItems.length}
                hasLassoSelection={lassoPolygon.length > 2}
                hasMaskSelection={selectionMask !== null}
                onFillSelectionSolid={handleFillSelectionSolid}
                onFillSelectionScreentone={handleFillSelectionScreentone}
                onClearSelectionArea={handleClearSelectionArea}
                onInvertSelection={handleInvertSelection}
                onClearAllSelection={handleClearAllSelection}
                onStartTransform={() => transformApiRef.current?.startTransform()}
                transformInfo={transformInfo}
                onUpdateTransformControls={(patch) => transformApiRef.current?.updateTransform(patch)}
                onCommitTransform={() => transformApiRef.current?.commitTransform()}
                onCancelTransform={() => transformApiRef.current?.cancelTransform()}
              />
            )}
            {rightTab === 'layers' && (
              <LayersPanel
                layers={layers}
                activeLayerId={activeLayerId}
                onSelectLayer={setActiveLayerId}
                onAddLayer={handleAddLayer}
                onDeleteLayer={handleDeleteLayer}
                onDuplicateLayer={handleDuplicateLayer}
                onMergeDown={handleMergeDown}
                onMoveLayer={handleMoveLayer}
                onFlipLayerH={handleFlipLayerH}
                onFlipLayerV={handleFlipLayerV}
                onInvertLayer={handleInvertLayer}
                onClearLayer={handleClearLayer}
                onRenameLayer={handleRenameLayer}
                onUpdateLayer={handleUpdateLayer}
              />
            )}
            {rightTab === 'pages' && (
              <PagesPanel
                pages={displayPages}
                activePageId={activePageId}
                onSelectPage={handleSelectPage}
                onAddPage={handleAddPage}
                onDuplicatePage={handleDuplicatePage}
                onDeletePage={handleDeletePage}
                onClearPage={handleClearPage}
                onMovePage={handleMovePage}
                onRenamePage={handleRenamePage}
              />
            )}
          </div>
        </aside>
      </div>

      {/* Mobile Bottom Dock (< md) */}
      <nav
        aria-label="Navegación móvil"
        className={`md:hidden h-14 shrink-0 border-t grid grid-cols-5 items-center z-30 ${themePanelSurface}`}
      >
        <button
          type="button"
          onClick={() => setMobileSheet((s) => (s === 'tools' ? 'none' : 'tools'))}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            mobileSheet === 'tools' ? 'text-blue-600' : 'text-neutral-600 dark:text-neutral-300'
          }`}
        >
          <Paintbrush className="w-4 h-4" />
          <span>Pinceles</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileSheet((s) => (s === 'properties' ? 'none' : 'properties'))}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            mobileSheet === 'properties' ? 'text-blue-600' : 'text-neutral-600 dark:text-neutral-300'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>Ajustes</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileSheet((s) => (s === 'layers' ? 'none' : 'layers'))}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            mobileSheet === 'layers' ? 'text-blue-600' : 'text-neutral-600 dark:text-neutral-300'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Capas</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileSheet((s) => (s === 'pages' ? 'none' : 'pages'))}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            mobileSheet === 'pages' ? 'text-blue-600' : 'text-neutral-600 dark:text-neutral-300'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Páginas</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMobileSheet('none');
            setDidacticOpen((v) => !v);
          }}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            didacticOpen ? 'text-indigo-600' : 'text-neutral-600 dark:text-neutral-300'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Academia</span>
        </button>
      </nav>

      {/* Mobile Bottom Sheet Drawer */}
      {mobileSheet !== 'none' && (
        <div
          role="dialog"
          aria-label="Panel móvil"
          className={`md:hidden fixed inset-x-0 bottom-14 z-40 max-h-[65vh] rounded-t-2xl border-t shadow-2xl flex flex-col ${themePanelSurface}`}
        >
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center gap-2">
              <span className="font-display font-bold text-sm">
                {mobileSheet === 'tools'
                  ? 'Herramientas'
                  : mobileSheet === 'properties'
                  ? 'Propiedades'
                  : mobileSheet === 'layers'
                  ? 'Capas'
                  : 'Páginas'}
              </span>
              {mobileSheet === 'tools' && (
                <button
                  type="button"
                  onClick={() =>
                    handleModeChange(mode === 'conventional' ? 'manga' : 'conventional')
                  }
                  className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-[11px] font-semibold"
                >
                  {mode === 'manga' ? 'Modo Manga' : 'Convencional'}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setMobileSheet('none')}
              className="px-2.5 py-1 text-xs font-semibold text-blue-600"
            >
              Listo
            </button>
          </div>
          <div className="flex-1 overflow-y-auto studio-scroll p-4">
            {mobileSheet === 'tools' && (
              <Toolbar
                activeTool={tool}
                mode={mode}
                onSelectTool={(t) => {
                  handleSelectTool(t);
                  setMobileSheet('none');
                }}
                variant="grid"
              />
            )}
            {mobileSheet === 'properties' && (
              <PropertiesPanel
                mode={mode}
                tool={tool}
                color={color}
                colorHistory={colorHistory}
                favoriteColors={favoriteColors}
                onChangeColor={handleSelectColor}
                onToggleFavoriteColor={handleToggleFavoriteColor}
                brush={brush}
                onChangeBrush={(patch) => setBrush((b) => ({ ...b, ...patch }))}
                guideType={guideType}
                onChangeGuideType={setGuideType}
                perspective={perspective}
                onUpdatePerspective={setPerspective}
                showPrintGuides={showPrintGuides}
                onTogglePrintGuides={setShowPrintGuides}
                colorFilter={colorFilter}
                onChangeColorFilter={setColorFilter}
                bwThreshold={bwThreshold}
                onChangeBwThreshold={setBwThreshold}
                zoom={zoom}
                rotationDeg={rotationDeg}
                flippedH={flippedH}
                onChangeZoom={handleZoomAnchoredAtCenter}
                onChangeRotation={setRotationDeg}
                onToggleFlipH={() => setFlippedH((v) => !v)}
                onFitView={handleFitView}
                onResetView={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                  setRotationDeg(0);
                  setFlippedH(false);
                }}
                onApplyMangaPanels={handleApplyMangaPanels}
                onQuickApplySpeedLines={handleQuickApplySpeedLines}
                onQuickApplyFocusLines={handleQuickApplyFocusLines}
                selectedSpeech={selectedSpeech}
                onUpdateSpeech={handleUpdateSpeech}
                onDeleteSpeech={handleDeleteSpeech}
                onStampSpeechItems={handleStampSpeechItems}
                speechCount={speechItems.length}
                hasLassoSelection={lassoPolygon.length > 2}
                hasMaskSelection={selectionMask !== null}
                onFillSelectionSolid={handleFillSelectionSolid}
                onFillSelectionScreentone={handleFillSelectionScreentone}
                onClearSelectionArea={handleClearSelectionArea}
                onInvertSelection={handleInvertSelection}
                onClearAllSelection={handleClearAllSelection}
                onStartTransform={() => transformApiRef.current?.startTransform()}
                transformInfo={transformInfo}
                onUpdateTransformControls={(patch) => transformApiRef.current?.updateTransform(patch)}
                onCommitTransform={() => transformApiRef.current?.commitTransform()}
                onCancelTransform={() => transformApiRef.current?.cancelTransform()}
              />
            )}
            {mobileSheet === 'layers' && (
              <LayersPanel
                layers={layers}
                activeLayerId={activeLayerId}
                onSelectLayer={setActiveLayerId}
                onAddLayer={handleAddLayer}
                onDeleteLayer={handleDeleteLayer}
                onDuplicateLayer={handleDuplicateLayer}
                onMergeDown={handleMergeDown}
                onMoveLayer={handleMoveLayer}
                onFlipLayerH={handleFlipLayerH}
                onFlipLayerV={handleFlipLayerV}
                onInvertLayer={handleInvertLayer}
                onClearLayer={handleClearLayer}
                onRenameLayer={handleRenameLayer}
                onUpdateLayer={handleUpdateLayer}
              />
            )}
            {mobileSheet === 'pages' && (
              <PagesPanel
                pages={displayPages}
                activePageId={activePageId}
                onSelectPage={handleSelectPage}
                onAddPage={handleAddPage}
                onDuplicatePage={handleDuplicatePage}
                onDeletePage={handleDeletePage}
                onClearPage={handleClearPage}
                onMovePage={handleMovePage}
                onRenamePage={handleRenamePage}
              />
            )}
          </div>
        </div>
      )}

      {/* Floating Sub-View Reference Window */}
      <SubViewWindow
        tracing={tracing}
        onClose={() => setTracing((prev) => ({ ...prev, showSubView: false }))}
        onPickColor={handleSelectColor}
        onExtractPalette={handleExtractReferencePalette}
      />

      {/* Export, Multi-Page PDF, Timelapse & File Modal */}
      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        canvasWidth={canvasSize.width}
        canvasHeight={canvasSize.height}
        pageCount={pages.length}
        timelapseCount={timelapseCount}
        leftHanded={leftHanded}
        onToggleLeftHanded={() => setLeftHanded((v) => !v)}
        transparentPng={transparentPng}
        onToggleTransparentPng={() => setTransparentPng((v) => !v)}
        onExportPng={handleExportPng}
        onExportJpg={handleExportJpg}
        onExportPdf={handleExportPdf}
        onExportMultiPagePdf={handleExportMultiPagePdf}
        onExportProjectJson={handleExportProjectJson}
        onImportProjectJson={handleImportProjectJson}
        onExportTimelapseWebm={handleExportTimelapseWebm}
        onImportImageLayer={handleImportImageLayer}
        onNewCanvas={handleNewCanvas}
      />

      {/* Offline Mode Indicator */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-16 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-lg pointer-events-none"
        >
          <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
          <span>Modo sin conexión — Guardado local activo</span>
        </div>
      )}

      {/* Feedback Toast */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-medium shadow-lg pointer-events-none"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
