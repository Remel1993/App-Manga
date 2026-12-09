import React from 'react';
import {
  Compass,
  FlipHorizontal2,
  Heart,
  LayoutGrid,
  Maximize2,
  RotateCcw,
  Scissors,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import type {
  BrushSettings,
  ColorFilterMode,
  GuideType,
  PanelLayoutId,
  PerspectiveState,
  ScreentoneKind,
  ShapeFillMode,
  SpeechBubbleStyle,
  SpeechItem,
  SpeedLineMode,
  StrokePattern,
  StudioMode,
  ToolId,
  TransformControlInfo,
} from '../types/studio';
import { STUDIO_TOOLS } from './Toolbar';

const PRESET_PALETTE = [
  '#111827', '#374151', '#6B7280', '#9CA3AF', '#FFFFFF',
  '#DC2626', '#EA580C', '#D97706', '#EAB308', '#16A34A',
  '#0D9488', '#0284C7', '#2563EB', '#4F46E5', '#7C3AED',
  '#DB2777', '#F43F5E', '#FB7185', '#93C5FD', '#FDE047',
];

const PANEL_LAYOUTS: Array<{ id: PanelLayoutId; label: string }> = [
  { id: 'single', label: '1 Cuadro' },
  { id: '2h', label: '2 Horizontales' },
  { id: '2v', label: '2 Verticales' },
  { id: '2x2', label: '2×2 Simétrica' },
  { id: '3dynamic', label: '3 Dinámicas' },
  { id: '4koma', label: '4-Koma (tira)' },
  { id: '5classic', label: '5 Clásicas' },
  { id: '2x3', label: 'Cuadrícula 2×3' },
  { id: 'shonen', label: 'Shonen diagonal' },
  { id: 'splash', label: 'Splash acción' },
  { id: 'webtoon', label: 'Tira Webtoon' },
];

const ONO_PRESETS = ['¡BOOM!', '¡ZAS!', '¡CRACK!', '¡FLASH!', 'ゴゴゴ', 'ドキドキ'];

const MANGAKA_TOOL_TIPS: Partial<Record<ToolId, string>> = {
  bluepencil:
    'Lápiz cian no-foto para boceto previo (shitagaki). Trazo seco y ligero para construir poses antes de entintar.',
  mechpencil:
    'Mina fina 0.5mm de alta precisión para definir ojos, anatomía y fondos detallados antes del entintado.',
  gpen:
    'Plumilla flexible estrella del manga: gran contraste entre líneas finas y gruesas según la presión.',
  marupen:
    'Plumilla ultrafina (mapping nib) para detalles de iris, pestañas, mechones y achurados finos.',
  kabura:
    'Plumilla Spoon/Kabura de punta firme: variación suave y controlada para contornos limpios y objetos.',
  schoolpen:
    'Plumilla japonesa dura intermedia: líneas nítidas y ligeras ideales para pliegues de ropa y fondos.',
  fudepen:
    'Pincel de tinta sumi japonesa con máximo rango de grosor y textura de cerdas para cabello, sombras (beta) y acción.',
  millipen:
    'Estilógrafo calibrado (tipo Pigma Micron) de grosor uniforme y borde técnico para viñetas, perspectiva y arquitectura.',
  whiteink:
    'Tinta blanca opaca (Deleter White): pinta siempre en blanco puro para brillos de ojos, cabello y correcciones.',
  smudge:
    'Difumina y mezcla los pigmentos existentes en la capa activa con suavidad orgánica.',
  wand:
    'Varita mágica: haz clic o toca un área cerrada para seleccionarla automáticamente y pintar o rellenar dentro.',
  transform:
    'Mueve, escala y rota la selección activa o todo el contenido de la capa actual.',
};

const ZOOM_PRESETS = [
  { label: '50%', value: 0.5 },
  { label: '100%', value: 1 },
  { label: '200%', value: 2 },
  { label: '400%', value: 4 },
  { label: '800%', value: 8 },
  { label: '1600%', value: 16 },
  { label: '3200%', value: 32 },
];

interface PropertiesPanelProps {
  mode: StudioMode;
  tool: ToolId;
  color: string;
  colorHistory: string[];
  favoriteColors: string[];
  onChangeColor: (hex: string) => void;
  onToggleFavoriteColor: (hex: string) => void;
  brush: BrushSettings;
  onChangeBrush: (patch: Partial<BrushSettings>) => void;
  guideType: GuideType;
  onChangeGuideType: (g: GuideType) => void;
  perspective: PerspectiveState;
  onUpdatePerspective: (p: PerspectiveState) => void;
  showPrintGuides: boolean;
  onTogglePrintGuides: (show: boolean) => void;
  colorFilter: ColorFilterMode;
  onChangeColorFilter: (m: ColorFilterMode) => void;
  bwThreshold: number;
  onChangeBwThreshold: (v: number) => void;
  zoom: number;
  rotationDeg: number;
  flippedH: boolean;
  onChangeZoom: (z: number) => void;
  onChangeRotation: (r: number) => void;
  onToggleFlipH: () => void;
  onFitView: () => void;
  onResetView: () => void;
  onApplyMangaPanels: (layoutId: PanelLayoutId) => void;
  onQuickApplySpeedLines: () => void;
  onQuickApplyFocusLines: () => void;
  selectedSpeech: SpeechItem | null;
  onUpdateSpeech: (id: string, patch: Partial<SpeechItem>) => void;
  onDeleteSpeech: (id: string) => void;
  onStampSpeechItems: () => void;
  speechCount: number;
  hasLassoSelection: boolean;
  hasMaskSelection: boolean;
  onFillSelectionSolid: () => void;
  onFillSelectionScreentone: () => void;
  onClearSelectionArea: () => void;
  onInvertSelection: () => void;
  onClearAllSelection: () => void;
  onStartTransform: () => void;
  transformInfo: TransformControlInfo | null;
  onUpdateTransformControls: (patch: { scalePct?: number; angleDeg?: number }) => void;
  onCommitTransform: () => void;
  onCancelTransform: () => void;
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  mode,
  tool,
  color,
  colorHistory,
  favoriteColors,
  onChangeColor,
  onToggleFavoriteColor,
  brush,
  onChangeBrush,
  guideType,
  onChangeGuideType,
  perspective,
  onUpdatePerspective,
  showPrintGuides,
  onTogglePrintGuides,
  colorFilter,
  onChangeColorFilter,
  bwThreshold,
  onChangeBwThreshold,
  zoom,
  rotationDeg,
  flippedH,
  onChangeZoom,
  onChangeRotation,
  onToggleFlipH,
  onFitView,
  onResetView,
  onApplyMangaPanels,
  onQuickApplySpeedLines,
  onQuickApplyFocusLines,
  selectedSpeech,
  onUpdateSpeech,
  onDeleteSpeech,
  onStampSpeechItems,
  speechCount,
  hasLassoSelection,
  hasMaskSelection,
  onFillSelectionSolid,
  onFillSelectionScreentone,
  onClearSelectionArea,
  onInvertSelection,
  onClearAllSelection,
  onStartTransform,
  transformInfo,
  onUpdateTransformControls,
  onCommitTransform,
  onCancelTransform,
}) => {
  const activeToolLabel = STUDIO_TOOLS.find((t) => t.id === tool)?.label ?? 'Herramienta';
  const isFav = favoriteColors.includes(color.toUpperCase());
  const isShapeWithFill = tool === 'rect' || tool === 'circle' || tool === 'polygon';

  return (
    <div className="space-y-5 pb-4 text-xs">
      <div className="pb-2 border-b border-neutral-200 dark:border-neutral-800 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-sm text-neutral-900 dark:text-neutral-100">
            {activeToolLabel}
          </span>
          <span className="font-mono text-neutral-500 dark:text-neutral-400 shrink-0">
            {mode === 'manga' ? 'Modo Manga' : 'Convencional'}
          </span>
        </div>
        {MANGAKA_TOOL_TIPS[tool] && (
          <p className="text-[11px] leading-snug text-neutral-600 dark:text-neutral-400 bg-neutral-50 dark:bg-neutral-900/70 border border-neutral-200 dark:border-neutral-800 rounded-md px-2 py-1.5">
            {MANGAKA_TOOL_TIPS[tool]}
          </p>
        )}
        {tool === 'bluepencil' && color.toUpperCase() !== '#38BDF8' && (
          <button
            type="button"
            onClick={() => onChangeColor('#38BDF8')}
            className="w-full py-1 px-2 rounded-md bg-sky-50 dark:bg-sky-950/40 border border-sky-300 dark:border-sky-800 text-sky-700 dark:text-sky-300 font-medium text-[11px] hover:bg-sky-100 dark:hover:bg-sky-900/50 transition-colors"
          >
            Usar Azul No-Foto clásico (#38BDF8)
          </button>
        )}
      </div>

      {/* Active Selection Contextual Actions (Lasso / Magic Wand) */}
      {(hasLassoSelection || hasMaskSelection) && (
        <div className="p-3 rounded-lg border border-blue-300 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/30 space-y-2">
          <div className="flex items-center justify-between font-semibold text-neutral-900 dark:text-neutral-100">
            <span className="inline-flex items-center gap-1.5">
              <Scissors className="w-3.5 h-3.5 text-blue-600" />
              <span>{hasMaskSelection ? 'Selección activa (Varita)' : 'Selección de lazo activa'}</span>
            </span>
            <button
              type="button"
              onClick={onClearAllSelection}
              className="text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
            >
              Deseleccionar
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onFillSelectionSolid}
              className="h-8 rounded-md bg-blue-600 text-white font-medium hover:bg-blue-700"
            >
              Rellenar color
            </button>
            <button
              type="button"
              onClick={onFillSelectionScreentone}
              className="h-8 rounded-md bg-indigo-600 text-white font-medium hover:bg-indigo-700"
            >
              Rellenar trama
            </button>
            <button
              type="button"
              onClick={onStartTransform}
              className="h-8 rounded-md border border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300 hover:bg-blue-100/70 dark:hover:bg-blue-900/40 font-medium"
            >
              Transformar
            </button>
            <button
              type="button"
              onClick={onClearSelectionArea}
              className="h-8 rounded-md border border-red-300 dark:border-red-800 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 font-medium"
            >
              Borrar contenido
            </button>
          </div>
          {hasMaskSelection && (
            <button
              type="button"
              onClick={onInvertSelection}
              className="w-full h-7 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium text-[11px]"
            >
              Invertir máscara de selección
            </button>
          )}
        </div>
      )}

      {/* Transform Tool Contextual Controls */}
      {(transformInfo?.active || tool === 'transform') && (
        <div className="p-3 rounded-lg border border-indigo-300 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30 space-y-2.5">
          <div className="font-semibold text-neutral-900 dark:text-neutral-100">
            Transformación libre
          </div>
          {transformInfo?.active ? (
            <>
              <div>
                <div className="flex justify-between mb-1">
                  <span>Escala</span>
                  <span className="font-mono">{transformInfo.scalePct}%</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={300}
                  value={transformInfo.scalePct}
                  onChange={(e) =>
                    onUpdateTransformControls({ scalePct: Number(e.target.value) })
                  }
                  className="w-full accent-indigo-600"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span>Rotación</span>
                  <span className="font-mono">{transformInfo.angleDeg}°</span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={transformInfo.angleDeg}
                  onChange={(e) =>
                    onUpdateTransformControls({ angleDeg: Number(e.target.value) })
                  }
                  className="w-full accent-indigo-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={onCommitTransform}
                  className="h-8 rounded-md bg-indigo-600 text-white font-semibold hover:bg-indigo-700"
                >
                  Aplicar (Enter)
                </button>
                <button
                  type="button"
                  onClick={onCancelTransform}
                  className="h-8 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium"
                >
                  Cancelar (Esc)
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={onStartTransform}
              className="w-full h-8 rounded-md bg-indigo-600 text-white font-semibold hover:bg-indigo-700"
            >
              Transformar capa / selección
            </button>
          )}
        </div>
      )}

      {/* Selected Speech Bubble / Onomatopoeia Inspector */}
      {selectedSpeech && (
        <div className="p-3 rounded-lg border border-blue-300 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/30 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-neutral-900 dark:text-neutral-100">
              {selectedSpeech.kind === 'bubble' ? 'Editar globo de texto' : 'Editar onomatopeya'}
            </span>
            <button
              type="button"
              onClick={() => onDeleteSpeech(selectedSpeech.id)}
              aria-label="Eliminar elemento de texto"
              className="text-red-600 hover:underline inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Borrar</span>
            </button>
          </div>

          <div>
            <label htmlFor="speech-text-input" className="block mb-1 text-neutral-600 dark:text-neutral-300">
              Texto (multilínea con Enter)
            </label>
            <textarea
              id="speech-text-input"
              rows={3}
              value={selectedSpeech.text}
              onChange={(e) => onUpdateSpeech(selectedSpeech.id, { text: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 resize-y"
            />
          </div>

          {selectedSpeech.kind === 'onomatopoeia' && (
            <div className="flex flex-wrap gap-1">
              {ONO_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onUpdateSpeech(selectedSpeech.id, { text: preset })}
                  className="px-2 py-0.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:border-blue-500 text-[11px] font-bold"
                >
                  {preset}
                </button>
              ))}
            </div>
          )}

          {selectedSpeech.kind === 'bubble' && (
            <div>
              <label htmlFor="speech-style-select" className="block mb-1 text-neutral-600 dark:text-neutral-300">
                Estilo de globo
              </label>
              <select
                id="speech-style-select"
                value={selectedSpeech.style}
                onChange={(e) =>
                  onUpdateSpeech(selectedSpeech.id, { style: e.target.value as SpeechBubbleStyle })
                }
                className="w-full h-8 px-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100"
              >
                <option value="classic">Globo clásico (cola móvil)</option>
                <option value="thought">Globo de pensamiento</option>
                <option value="shout">Globo de grito / acción</option>
                <option value="caption">Cartela narrativa</option>
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <label className="flex items-center justify-between px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900">
              <span>Color texto</span>
              <input
                type="color"
                value={selectedSpeech.color}
                onChange={(e) => onUpdateSpeech(selectedSpeech.id, { color: e.target.value })}
                className="w-5 h-5 border-0 p-0 bg-transparent cursor-pointer"
              />
            </label>
            {selectedSpeech.kind === 'bubble' && (
              <label className="flex items-center justify-between px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900">
                <span>Fondo</span>
                <input
                  type="color"
                  value={selectedSpeech.bgColor}
                  onChange={(e) => onUpdateSpeech(selectedSpeech.id, { bgColor: e.target.value })}
                  className="w-5 h-5 border-0 p-0 bg-transparent cursor-pointer"
                />
              </label>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex justify-between mb-1">
                <span>Tamaño letra</span>
                <span className="font-mono">{selectedSpeech.fontSize}px</span>
              </div>
              <input
                type="range"
                min={12}
                max={54}
                value={selectedSpeech.fontSize}
                onChange={(e) =>
                  onUpdateSpeech(selectedSpeech.id, { fontSize: Number(e.target.value) })
                }
                className="w-full accent-blue-600"
              />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span>Rotación</span>
                <span className="font-mono">{selectedSpeech.rotation}°</span>
              </div>
              <input
                type="range"
                min={-45}
                max={45}
                value={selectedSpeech.rotation}
                onChange={(e) =>
                  onUpdateSpeech(selectedSpeech.id, { rotation: Number(e.target.value) })
                }
                className="w-full accent-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex justify-between mb-1">
                <span>Ancho</span>
                <span className="font-mono">{selectedSpeech.width}px</span>
              </div>
              <input
                type="range"
                min={80}
                max={540}
                value={selectedSpeech.width}
                onChange={(e) =>
                  onUpdateSpeech(selectedSpeech.id, { width: Number(e.target.value) })
                }
                className="w-full accent-blue-600"
              />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span>Alto</span>
                <span className="font-mono">{selectedSpeech.height}px</span>
              </div>
              <input
                type="range"
                min={44}
                max={400}
                value={selectedSpeech.height}
                onChange={(e) =>
                  onUpdateSpeech(selectedSpeech.id, { height: Number(e.target.value) })
                }
                className="w-full accent-blue-600"
              />
            </div>
          </div>

          <label className="flex items-center justify-between cursor-pointer pt-0.5">
            <span>Texto vertical (estilo manga)</span>
            <input
              type="checkbox"
              checked={Boolean(selectedSpeech.vertical)}
              onChange={(e) =>
                onUpdateSpeech(selectedSpeech.id, { vertical: e.target.checked })
              }
              className="w-4 h-4 accent-blue-600 rounded"
            />
          </label>
        </div>
      )}

      {speechCount > 0 && (
        <button
          type="button"
          onClick={onStampSpeechItems}
          className="w-full min-h-[36px] px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium text-neutral-800 dark:text-neutral-200 transition-colors"
        >
          Estampar globos ({speechCount}) en capa actual
        </button>
      )}

      {/* Stroke & Stabilizer Controls */}
      <div className="space-y-3">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="brush-size" className="font-medium text-neutral-700 dark:text-neutral-300">
              Tamaño
            </label>
            <span className="font-mono text-neutral-900 dark:text-neutral-100">{brush.size} px</span>
          </div>
          <input
            id="brush-size"
            type="range"
            min={1}
            max={90}
            value={brush.size}
            onChange={(e) => onChangeBrush({ size: Number(e.target.value) })}
            className="w-full accent-blue-600"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="brush-opacity" className="font-medium text-neutral-700 dark:text-neutral-300">
              Opacidad
            </label>
            <span className="font-mono text-neutral-900 dark:text-neutral-100">
              {Math.round(brush.opacity * 100)}%
            </span>
          </div>
          <input
            id="brush-opacity"
            type="range"
            min={5}
            max={100}
            value={Math.round(brush.opacity * 100)}
            onChange={(e) => onChangeBrush({ opacity: Number(e.target.value) / 100 })}
            className="w-full accent-blue-600"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="brush-smoothing" className="font-medium text-neutral-700 dark:text-neutral-300">
              Suavizado del trazo
            </label>
            <span className="font-mono text-neutral-900 dark:text-neutral-100">
              {Math.round(brush.smoothing * 100)}%
            </span>
          </div>
          <input
            id="brush-smoothing"
            type="range"
            min={0}
            max={95}
            value={Math.round(brush.smoothing * 100)}
            onChange={(e) => onChangeBrush({ smoothing: Number(e.target.value) / 100 })}
            className="w-full accent-blue-600"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="brush-rope" className="font-medium text-neutral-700 dark:text-neutral-300">
              Estabilizador (cuerda)
            </label>
            <span className="font-mono text-neutral-900 dark:text-neutral-100">
              {brush.stabilizerRope} px
            </span>
          </div>
          <input
            id="brush-rope"
            type="range"
            min={0}
            max={28}
            value={brush.stabilizerRope}
            onChange={(e) => onChangeBrush({ stabilizerRope: Number(e.target.value) })}
            className="w-full accent-blue-600"
          />
        </div>

        <div>
          <span className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">
            Estilo de línea
          </span>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'solid', label: 'Continuo' },
                { id: 'dashed', label: 'Guiones' },
                { id: 'dotted', label: 'Punteado' },
              ] as Array<{ id: StrokePattern; label: string }>
            ).map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => onChangeBrush({ strokePattern: sp.id })}
                className={`py-1 rounded-md border font-medium transition-colors ${
                  brush.strokePattern === sp.id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
              >
                {sp.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between gap-2 pt-1 cursor-pointer">
          <span className="text-neutral-700 dark:text-neutral-300 font-medium">
            Presión e inclinación (lápiz)
          </span>
          <input
            type="checkbox"
            checked={brush.pressureEnabled}
            onChange={(e) => onChangeBrush({ pressureEnabled: e.target.checked })}
            className="w-4 h-4 accent-blue-600 rounded"
          />
        </label>

        {brush.pressureEnabled && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="pressure-gamma" className="text-neutral-600 dark:text-neutral-400">
                Curva de presión ({brush.pressureGamma < 0.9 ? 'Suave' : brush.pressureGamma > 1.15 ? 'Firme' : 'Lineal'})
              </label>
              <span className="font-mono text-neutral-900 dark:text-neutral-100">
                {brush.pressureGamma.toFixed(2)}
              </span>
            </div>
            <input
              id="pressure-gamma"
              type="range"
              min={0.45}
              max={2.0}
              step={0.05}
              value={brush.pressureGamma}
              onChange={(e) => onChangeBrush({ pressureGamma: Number(e.target.value) })}
              className="w-full accent-blue-600"
            />
          </div>
        )}

        <div className="pt-2 border-t border-neutral-200/70 dark:border-neutral-800 space-y-2">
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-neutral-700 dark:text-neutral-300 font-medium">
              Colitas en trazos (afilado)
            </span>
            <input
              type="checkbox"
              checked={brush.taperEnabled}
              onChange={(e) => onChangeBrush({ taperEnabled: e.target.checked })}
              className="w-4 h-4 accent-blue-600 rounded"
            />
          </label>

          {brush.taperEnabled && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="flex justify-between mb-1">
                  <label htmlFor="taper-start" className="text-neutral-600 dark:text-neutral-400">
                    Colita inicial
                  </label>
                  <span className="font-mono text-neutral-900 dark:text-neutral-100">
                    {brush.taperStart}%
                  </span>
                </div>
                <input
                  id="taper-start"
                  type="range"
                  min={0}
                  max={100}
                  value={brush.taperStart}
                  onChange={(e) => onChangeBrush({ taperStart: Number(e.target.value) })}
                  className="w-full accent-blue-600"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <label htmlFor="taper-end" className="text-neutral-600 dark:text-neutral-400">
                    Colita final
                  </label>
                  <span className="font-mono text-neutral-900 dark:text-neutral-100">
                    {brush.taperEnd}%
                  </span>
                </div>
                <input
                  id="taper-end"
                  type="range"
                  min={0}
                  max={100}
                  value={brush.taperEnd}
                  onChange={(e) => onChangeBrush({ taperEnd: Number(e.target.value) })}
                  className="w-full accent-blue-600"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Contextual Shape Fill & Polygon/Star Controls */}
      {isShapeWithFill && (
        <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
          <div className="font-semibold text-neutral-800 dark:text-neutral-200">
            Opciones de forma
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'stroke', label: 'Contorno' },
                { id: 'fill', label: 'Relleno' },
                { id: 'both', label: 'Ambos' },
              ] as Array<{ id: ShapeFillMode; label: string }>
            ).map((fm) => (
              <button
                key={fm.id}
                type="button"
                onClick={() => onChangeBrush({ shapeFillMode: fm.id })}
                className={`py-1.5 rounded-md border font-medium transition-colors ${
                  brush.shapeFillMode === fm.id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                }`}
              >
                {fm.label}
              </button>
            ))}
          </div>

          {tool === 'polygon' && (
            <>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => onChangeBrush({ polygonStar: false })}
                  className={`py-1 rounded-md border font-medium ${
                    !brush.polygonStar
                      ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 border-neutral-900 dark:border-white'
                      : 'border-neutral-200 dark:border-neutral-700'
                  }`}
                >
                  Polígono
                </button>
                <button
                  type="button"
                  onClick={() => onChangeBrush({ polygonStar: true })}
                  className={`py-1 rounded-md border font-medium ${
                    brush.polygonStar
                      ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 border-neutral-900 dark:border-white'
                      : 'border-neutral-200 dark:border-neutral-700'
                  }`}
                >
                  Estrella
                </button>
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <label htmlFor="polygon-sides" className="font-medium">
                    {brush.polygonStar ? 'Puntas de estrella' : 'Lados del polígono'}
                  </label>
                  <span className="font-mono">{brush.polygonSides}</span>
                </div>
                <input
                  id="polygon-sides"
                  type="range"
                  min={3}
                  max={12}
                  value={brush.polygonSides}
                  onChange={(e) => onChangeBrush({ polygonSides: Number(e.target.value) })}
                  className="w-full accent-blue-600"
                />
              </div>
            </>
          )}
        </div>
      )}

      {/* Contextual Fill & Magic Wand Tolerance Controls */}
      {(tool === 'fill' || tool === 'wand') && (
        <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
          {tool === 'fill' && (
            <div>
              <span className="block font-semibold text-neutral-800 dark:text-neutral-200 mb-1">
                Tipo de relleno
              </span>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => onChangeBrush({ fillMode: 'solid' })}
                  className={`py-1.5 rounded-md border font-medium transition-colors ${
                    brush.fillMode === 'solid'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  Color sólido
                </button>
                <button
                  type="button"
                  onClick={() => onChangeBrush({ fillMode: 'screentone' })}
                  className={`py-1.5 rounded-md border font-medium transition-colors ${
                    brush.fillMode === 'screentone'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  Trama (Screentone)
                </button>
              </div>
            </div>
          )}
          <div>
            <div className="flex justify-between mb-1">
              <span>{tool === 'wand' ? 'Tolerancia varita mágica' : 'Tolerancia de relleno'}</span>
              <span className="font-mono">{brush.fillTolerance}</span>
            </div>
            <input
              type="range"
              min={0}
              max={90}
              value={brush.fillTolerance}
              onChange={(e) => onChangeBrush({ fillTolerance: Number(e.target.value) })}
              className="w-full accent-blue-600"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span>Expansión anti-halo</span>
              <span className="font-mono">{brush.fillExpand} px</span>
            </div>
            <input
              type="range"
              min={0}
              max={3}
              value={brush.fillExpand}
              onChange={(e) => onChangeBrush({ fillExpand: Number(e.target.value) })}
              className="w-full accent-blue-600"
            />
          </div>
        </div>
      )}

      {/* Screentone Controls */}
      {(tool === 'screentone' || (tool === 'fill' && brush.fillMode === 'screentone')) && (
        <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
          <div className="font-semibold text-neutral-800 dark:text-neutral-200">
            Trama (Screentone)
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'dots', label: 'Puntos' },
                { id: 'lines', label: 'Líneas' },
                { id: 'crosshatch', label: 'Cruzada' },
                { id: 'noise', label: 'Grano' },
                { id: 'gradient', label: 'Degradado' },
              ] as Array<{ id: ScreentoneKind; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeBrush({ screentoneKind: opt.id })}
                className={`py-1.5 rounded-md font-medium border transition-colors ${
                  brush.screentoneKind === opt.id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-1">
            {[
              { label: '10%', density: 18 },
              { label: '30%', density: 12 },
              { label: '50%', density: 8 },
              { label: '70%', density: 5 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onChangeBrush({ screentoneDensity: p.density })}
                className={`py-1 rounded font-mono border text-[11px] ${
                  brush.screentoneDensity === p.density
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-neutral-200 dark:border-neutral-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span>Separación</span>
              <span className="font-mono">{brush.screentoneDensity} px</span>
            </div>
            <input
              type="range"
              min={5}
              max={24}
              value={brush.screentoneDensity}
              onChange={(e) => onChangeBrush({ screentoneDensity: Number(e.target.value) })}
              className="w-full accent-blue-600"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span>Ángulo trama</span>
              <span className="font-mono">{brush.screentoneAngle}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={90}
              value={brush.screentoneAngle}
              onChange={(e) => onChangeBrush({ screentoneAngle: Number(e.target.value) })}
              className="w-full accent-blue-600"
            />
          </div>
        </div>
      )}

      {/* Focus Lines & Speed Lines Pro Controls */}
      {(tool === 'focusLines' || tool === 'speedLines') && (
        <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-neutral-800 dark:text-neutral-200 inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>{tool === 'speedLines' ? 'Líneas de velocidad' : 'Líneas de enfoque'}</span>
            </span>
          </div>

          {tool === 'speedLines' && (
            <>
              <div>
                <span className="block text-neutral-600 dark:text-neutral-400 mb-1">
                  Dirección / Lados
                </span>
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'both-sides', label: 'Ambos lados' },
                      { id: 'one-side', label: 'Un lado' },
                      { id: 'full', label: 'Completas' },
                      { id: 'radial-burst', label: 'Explosión 360°' },
                    ] as Array<{ id: SpeedLineMode; label: string }>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChangeBrush({ speedLineMode: m.id })}
                      className={`py-1.5 px-2 rounded-md border font-medium transition-colors ${
                        brush.speedLineMode === m.id
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {brush.speedLineMode !== 'radial-burst' && (
                <>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>Ángulo de movimiento</span>
                      <span className="font-mono">{brush.speedLineAngle}°</span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      value={brush.speedLineAngle}
                      onChange={(e) => onChangeBrush({ speedLineAngle: Number(e.target.value) })}
                      className="w-full accent-blue-600"
                    />
                    <div className="grid grid-cols-5 gap-1 mt-1.5">
                      {[
                        { label: '0° ↔', angle: 0 },
                        { label: '90° ↕', angle: 90 },
                        { label: '45° ↘', angle: 45 },
                        { label: '-45° ↗', angle: -45 },
                        { label: '180°', angle: 180 },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => onChangeBrush({ speedLineAngle: preset.angle })}
                          className={`py-1 rounded border text-[10px] font-mono ${
                            brush.speedLineAngle === preset.angle
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                              : 'border-neutral-200 dark:border-neutral-700'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {(brush.speedLineMode === 'both-sides' || brush.speedLineMode === 'radial-burst') && (
                <div>
                  <div className="flex justify-between mb-1">
                    <span>Zona libre central</span>
                    <span className="font-mono">{brush.speedLineGap}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={75}
                    value={brush.speedLineGap}
                    onChange={(e) => onChangeBrush({ speedLineGap: Number(e.target.value) })}
                    className="w-full accent-blue-600"
                  />
                </div>
              )}

              <label className="flex items-center justify-between cursor-pointer">
                <span>Puntas afiladas (manga)</span>
                <input
                  type="checkbox"
                  checked={brush.speedLineTaper}
                  onChange={(e) => onChangeBrush({ speedLineTaper: e.target.checked })}
                  className="w-4 h-4 accent-blue-600"
                />
              </label>
            </>
          )}

          <div>
            <div className="flex justify-between mb-1">
              <span>Densidad de líneas</span>
              <span className="font-mono">{brush.focusLineDensity}</span>
            </div>
            <input
              type="range"
              min={16}
              max={200}
              value={brush.focusLineDensity}
              onChange={(e) => onChangeBrush({ focusLineDensity: Number(e.target.value) })}
              className="w-full accent-blue-600"
            />
          </div>

          {tool === 'focusLines' && (
            <>
              <div>
                <div className="flex justify-between mb-1">
                  <span>Apertura central (clic rápido)</span>
                  <span className="font-mono">{brush.focusInnerRadius} px</span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={320}
                  value={brush.focusInnerRadius}
                  onChange={(e) => onChangeBrush({ focusInnerRadius: Number(e.target.value) })}
                  className="w-full accent-blue-600"
                />
              </div>
              <label className="flex items-center justify-between cursor-pointer">
                <span>Puntas afiladas (manga)</span>
                <input
                  type="checkbox"
                  checked={brush.focusLineTaper}
                  onChange={(e) => onChangeBrush({ focusLineTaper: e.target.checked })}
                  className="w-4 h-4 accent-blue-600"
                />
              </label>
            </>
          )}

          <button
            type="button"
            onClick={tool === 'speedLines' ? onQuickApplySpeedLines : onQuickApplyFocusLines}
            className="w-full min-h-[34px] px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors"
          >
            {tool === 'speedLines'
              ? 'Aplicar líneas a toda la página'
              : 'Aplicar enfoque al centro'}
          </button>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Consejo: haz clic rápido para cubrir toda la página o arrastra un área para encuadrar una viñeta.
          </p>
        </div>
      )}

      {/* Color Picker, Favorites & History */}
      <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-neutral-800 dark:text-neutral-200">Color</span>
          <div className="flex items-center gap-1.5">
            <input
              type="color"
              aria-label="Selector de color"
              value={color}
              onChange={(e) => onChangeColor(e.target.value.toUpperCase())}
              className="w-7 h-7 rounded cursor-pointer border border-neutral-300 dark:border-neutral-700 bg-transparent p-0"
            />
            <span className="font-mono text-neutral-700 dark:text-neutral-300">{color}</span>
            <button
              type="button"
              onClick={() => onToggleFavoriteColor(color.toUpperCase())}
              aria-label={isFav ? 'Quitar de favoritos' : 'Guardar color en favoritos'}
              title={isFav ? 'Quitar de favoritos' : 'Guardar en favoritos'}
              className={`w-7 h-7 rounded flex items-center justify-center border transition-colors ${
                isFav
                  ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-500'
                  : 'border-neutral-200 dark:border-neutral-700 text-neutral-400 hover:text-amber-500'
              }`}
            >
              <Star className="w-3.5 h-3.5 fill-current" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-10 gap-1">
          {PRESET_PALETTE.map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={`Color ${hex}`}
              onClick={() => onChangeColor(hex)}
              style={{ backgroundColor: hex }}
              className={`w-full aspect-square rounded-sm border transition-transform hover:scale-110 ${
                color.toUpperCase() === hex
                  ? 'ring-2 ring-blue-600 ring-offset-1 border-white'
                  : 'border-neutral-300 dark:border-neutral-700'
              }`}
            />
          ))}
        </div>

        {favoriteColors.length > 0 && (
          <div>
            <div className="flex items-center gap-1 text-[11px] text-neutral-500 dark:text-neutral-400 mb-1">
              <Heart className="w-3 h-3" />
              <span>Favoritos</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {favoriteColors.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Color favorito ${hex}`}
                  onClick={() => onChangeColor(hex)}
                  style={{ backgroundColor: hex }}
                  className="w-6 h-6 rounded border border-neutral-300 dark:border-neutral-700"
                />
              ))}
            </div>
          </div>
        )}

        {colorHistory.length > 0 && (
          <div>
            <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mb-1">
              Historial reciente
            </div>
            <div className="flex flex-wrap gap-1.5">
              {colorHistory.map((hex, i) => (
                <button
                  key={`${hex}-${i}`}
                  type="button"
                  aria-label={`Color reciente ${hex}`}
                  onClick={() => onChangeColor(hex)}
                  style={{ backgroundColor: hex }}
                  className="w-5 h-5 rounded-sm border border-neutral-300 dark:border-neutral-700"
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Manga Panel Generator */}
      <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-semibold text-neutral-800 dark:text-neutral-200">
            <LayoutGrid className="w-3.5 h-3.5 text-blue-600" />
            <span>Generador de viñetas</span>
          </div>
          <span className="font-mono text-[11px] text-neutral-500">{brush.panelThickness}px</span>
        </div>
        <input
          type="range"
          aria-label="Grosor de marco de viñeta"
          min={2}
          max={10}
          value={brush.panelThickness}
          onChange={(e) => onChangeBrush({ panelThickness: Number(e.target.value) })}
          className="w-full accent-blue-600"
        />
        <div className="grid grid-cols-2 gap-1.5">
          {PANEL_LAYOUTS.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => onApplyMangaPanels(pl.id)}
              className="px-2 py-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 text-left hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200 transition-colors"
            >
              {pl.label}
            </button>
          ))}
        </div>
        <label className="flex items-center justify-between pt-1 cursor-pointer">
          <span className="text-neutral-700 dark:text-neutral-300">Márgenes de corte / sangrado</span>
          <input
            type="checkbox"
            checked={showPrintGuides}
            onChange={(e) => onTogglePrintGuides(e.target.checked)}
            className="w-4 h-4 accent-blue-600"
          />
        </label>
      </div>

      {/* Symmetry, Guides & Perspective */}
      <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
        <div className="flex items-center gap-1.5 font-semibold text-neutral-800 dark:text-neutral-200">
          <Compass className="w-3.5 h-3.5 text-blue-600" />
          <span>Simetría, reglas y perspectiva</span>
        </div>
        <select
          aria-label="Tipo de guía o perspectiva"
          value={guideType}
          onChange={(e) => onChangeGuideType(e.target.value as GuideType)}
          className="w-full h-8 px-2 rounded-md border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100"
        >
          <option value="none">Sin guía</option>
          <option value="symmetry-v">Simetría espejo vertical</option>
          <option value="symmetry-h">Simetría espejo horizontal</option>
          <option value="symmetry-quad">Simetría 4 cuadrantes</option>
          <option value="symmetry-radial">Simetría radial (mandala)</option>
          <option value="grid">Cuadrícula</option>
          <option value="ruler">Regla recta</option>
          <option value="perspective1">Perspectiva 1 punto</option>
          <option value="perspective2">Perspectiva 2 puntos</option>
          <option value="perspective3">Perspectiva 3 puntos</option>
        </select>

        {guideType === 'symmetry-radial' && (
          <div>
            <div className="flex justify-between mb-1">
              <span>Ejes radiales</span>
              <span className="font-mono">{perspective.radialAxes}</span>
            </div>
            <input
              type="range"
              min={4}
              max={16}
              value={perspective.radialAxes}
              onChange={(e) =>
                onUpdatePerspective({ ...perspective, radialAxes: Number(e.target.value) })
              }
              className="w-full accent-purple-600"
            />
          </div>
        )}

        {guideType === 'grid' && (
          <div>
            <div className="flex justify-between mb-1">
              <span>Tamaño cuadrícula</span>
              <span className="font-mono">{perspective.gridSize} px</span>
            </div>
            <input
              type="range"
              min={16}
              max={120}
              value={perspective.gridSize}
              onChange={(e) =>
                onUpdatePerspective({ ...perspective, gridSize: Number(e.target.value) })
              }
              className="w-full accent-blue-600"
            />
          </div>
        )}

        {guideType === 'ruler' && (
          <div>
            <div className="flex justify-between mb-1">
              <span>Ángulo de regla</span>
              <span className="font-mono">{perspective.rulerAngle}°</span>
            </div>
            <input
              type="range"
              min={-90}
              max={90}
              value={perspective.rulerAngle}
              onChange={(e) =>
                onUpdatePerspective({ ...perspective, rulerAngle: Number(e.target.value) })
              }
              className="w-full accent-blue-600"
            />
          </div>
        )}

        {(guideType === 'ruler' ||
          guideType === 'perspective1' ||
          guideType === 'perspective2' ||
          guideType === 'perspective3') && (
          <label className="flex items-center justify-between cursor-pointer">
            <span>Ajustar trazo a la guía</span>
            <input
              type="checkbox"
              checked={perspective.snapToGuide}
              onChange={(e) =>
                onUpdatePerspective({ ...perspective, snapToGuide: e.target.checked })
              }
              className="w-4 h-4 accent-blue-600"
            />
          </label>
        )}
      </div>

      {/* Color Mode Filter */}
      <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
        <span className="font-semibold text-neutral-800 dark:text-neutral-200 block">
          Modo de color del lienzo
        </span>
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { id: 'color', label: 'Color' },
              { id: 'grayscale', label: 'Grises' },
              { id: 'bw', label: 'B/N Manga' },
            ] as Array<{ id: ColorFilterMode; label: string }>
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onChangeColorFilter(f.id)}
              className={`py-1.5 rounded-md font-medium border transition-colors ${
                colorFilter === f.id
                  ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 border-neutral-900 dark:border-white'
                  : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        {colorFilter === 'bw' && (
          <div className="pt-1">
            <div className="flex justify-between mb-1">
              <span>Umbral B/N Manga</span>
              <span className="font-mono">{bwThreshold}</span>
            </div>
            <input
              type="range"
              aria-label="Umbral B/N Manga"
              min={40}
              max={220}
              value={bwThreshold}
              onChange={(e) => onChangeBwThreshold(Number(e.target.value))}
              className="w-full accent-neutral-900 dark:accent-white"
            />
          </div>
        )}
      </div>

      {/* Canvas Zoom, Flip & Rotation */}
      <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
        <div className="flex items-center justify-between gap-1">
          <span className="font-semibold text-neutral-800 dark:text-neutral-200">Vista</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleFlipH}
              aria-pressed={flippedH}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] ${
                flippedH
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'border-neutral-300 dark:border-neutral-700'
              }`}
            >
              <FlipHorizontal2 className="w-3 h-3" />
              <span>Espejo</span>
            </button>
            <button
              type="button"
              onClick={onFitView}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-neutral-300 dark:border-neutral-700 text-[11px] hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Ajustar</span>
            </button>
            <button
              type="button"
              onClick={onResetView}
              className="inline-flex items-center gap-1 text-blue-600 hover:underline text-[11px]"
            >
              <RotateCcw className="w-3 h-3" />
              <span>100%</span>
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between mb-1">
            <span>Zoom (hasta 3200%)</span>
            <span className="font-mono">{Math.round(zoom * 100)}%</span>
          </div>
          <input
            type="range"
            aria-label="Zoom del lienzo"
            min={10}
            max={3200}
            step={5}
            value={Math.round(zoom * 100)}
            onChange={(e) => onChangeZoom(Number(e.target.value) / 100)}
            className="w-full accent-blue-600"
          />
          <div className="grid grid-cols-4 gap-1 pt-0.5">
            {ZOOM_PRESETS.map((zp) => {
              const isNear = Math.abs(zoom - zp.value) < 0.05;
              return (
                <button
                  key={zp.label}
                  type="button"
                  onClick={() => onChangeZoom(zp.value)}
                  className={`py-1 rounded border font-mono text-[10px] transition-colors ${
                    isNear
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  {zp.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex justify-between mb-1">
            <span>Rotación</span>
            <span className="font-mono">{rotationDeg}°</span>
          </div>
          <input
            type="range"
            min={-180}
            max={180}
            value={rotationDeg}
            onChange={(e) => onChangeRotation(Number(e.target.value))}
            className="w-full accent-blue-600"
          />
        </div>
      </div>
    </div>
  );
};
