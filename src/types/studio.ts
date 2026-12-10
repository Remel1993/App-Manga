export type StudioMode = 'conventional' | 'manga';

export type StudioTheme = 'light' | 'neutral' | 'dark';

export type ToolId =
  | 'pencil'
  | 'brush'
  | 'watercolor'
  | 'marker'
  | 'airbrush'
  | 'calligraphy'
  | 'eraser'
  | 'fill'
  | 'eyedropper'
  | 'lasso'
  | 'line'
  | 'rect'
  | 'circle'
  | 'polygon'
  | 'curve'
  | 'gpen'
  | 'marupen'
  | 'kabura'
  | 'bluepencil'
  | 'mechpencil'
  | 'schoolpen'
  | 'fudepen'
  | 'millipen'
  | 'whiteink'
  | 'smudge'
  | 'wand'
  | 'transform'
  | 'screentone'
  | 'focusLines'
  | 'speedLines'
  | 'speechBubble'
  | 'onomatopoeia'
  | 'pan';

export type BlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'soft-light'
  | 'difference';

export type ColorFilterMode = 'color' | 'grayscale' | 'bw';

export type ScreentoneKind = 'dots' | 'lines' | 'crosshatch' | 'noise' | 'gradient';

export type SpeedLineMode = 'both-sides' | 'one-side' | 'full' | 'radial-burst';

export type ShapeFillMode = 'stroke' | 'fill' | 'both';

export type StrokePattern = 'solid' | 'dashed' | 'dotted';

export type GuideType =
  | 'none'
  | 'grid'
  | 'ruler'
  | 'symmetry-v'
  | 'symmetry-h'
  | 'symmetry-quad'
  | 'symmetry-radial'
  | 'perspective1'
  | 'perspective2'
  | 'perspective3';

export type ProportionGuideType =
  | 'none'
  | 'face-front'
  | 'face-34'
  | 'body-8heads'
  | 'body-manga';

export type ExerciseId =
  | 'none'
  | 'lines-curves'
  | 'shapes-3d'
  | 'light-sphere'
  | 'manga-expressions';

export type SpeechBubbleStyle = 'classic' | 'thought' | 'shout' | 'caption';

export type PanelLayoutId =
  | 'single'
  | '2h'
  | '2v'
  | '2x2'
  | '3dynamic'
  | '4koma'
  | '5classic'
  | '2x3'
  | 'shonen'
  | 'splash'
  | 'webtoon';

export interface Point {
  x: number;
  y: number;
  pressure: number;
  tiltX?: number;
  tiltY?: number;
}

export interface LayerMeta {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  alphaLock?: boolean;
  clipped?: boolean;
  opacity: number; // 0 to 1
  blendMode: BlendMode;
}

export interface SpeechItem {
  id: string;
  kind: 'bubble' | 'onomatopoeia';
  style: SpeechBubbleStyle;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  color: string;
  bgColor: string;
  rotation: number;
  tailX?: number; // relative to item center
  tailY?: number;
  vertical?: boolean;
}

export interface MannequinJoints {
  head: { x: number; y: number };
  neck: { x: number; y: number };
  pelvis: { x: number; y: number };
  lShoulder: { x: number; y: number };
  lElbow: { x: number; y: number };
  lHand: { x: number; y: number };
  rShoulder: { x: number; y: number };
  rElbow: { x: number; y: number };
  rHand: { x: number; y: number };
  lHip: { x: number; y: number };
  lKnee: { x: number; y: number };
  lFoot: { x: number; y: number };
  rHip: { x: number; y: number };
  rKnee: { x: number; y: number };
  rFoot: { x: number; y: number };
}

export interface TracingConfig {
  imageDataUrl: string | null;
  opacity: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  visible: boolean;
  showSubView?: boolean;
  extractedPalette?: string[];
}

export interface OverlayGuideTransform {
  x: number;
  y: number;
  scale: number;
  rotationDeg: number;
  locked: boolean;
}

export interface PerspectiveState {
  vp1: { x: number; y: number };
  vp2: { x: number; y: number };
  vp3: { x: number; y: number };
  rulerAngle: number; // degrees
  rulerOrigin?: { x: number; y: number };
  symmetryCenter?: { x: number; y: number };
  gridSize: number; // px
  radialAxes: number; // 4 to 16
  snapToGuide: boolean;
}

export interface BrushSettings {
  size: number;
  opacity: number; // 0.05 to 1
  smoothing: number; // 0 to 1
  stabilizerRope: number; // 0 to 30 px
  pressureEnabled: boolean;
  pressureGamma: number; // 0.45 (soft) to 2.0 (firm), default 1.0
  taperEnabled: boolean; // colitas (entrada y salida)
  taperStart: number; // 0 to 100
  taperEnd: number; // 0 to 100
  strokePattern: StrokePattern;
  shapeFillMode: ShapeFillMode;
  polygonSides: number;
  polygonStar: boolean;
  fillMode: 'solid' | 'screentone';
  fillTolerance: number;
  fillExpand: number; // 0 to 3 px anti-halo expansion
  screentoneKind: ScreentoneKind;
  screentoneDensity: number; // 4 to 24 px spacing
  screentoneAngle: number; // degrees
  focusLineDensity: number;
  focusLineTaper: boolean;
  focusInnerRadius: number;
  speedLineAngle: number;
  speedLineMode: SpeedLineMode;
  speedLineGap: number; // 10 to 75 % center open gap for both-sides / radial-burst
  speedLineTaper: boolean;
  panelThickness: number; // 2 to 10 px
}

export interface HistoryEntry {
  id: string;
  label: string;
  layers: LayerMeta[];
  activeLayerId: string;
  layerImages: Record<string, ImageData>;
  speechItems: SpeechItem[];
}

export interface MangaPageData {
  id: string;
  name: string;
  layers: LayerMeta[];
  activeLayerId: string;
  layerPngs: Record<string, string>;
  speechItems: SpeechItem[];
}

export interface DailyChallengeProgress {
  completedIds: string[];
  streak: number;
  lastCompletedDate: string | null;
}

export interface CanvasDimensions {
  width: number;
  height: number;
}

export interface TransformBoxInfo {
  cx: number;
  cy: number;
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
  angleDeg: number;
}

export interface TransformControlInfo {
  active: boolean;
  scalePct: number;
  angleDeg: number;
}
