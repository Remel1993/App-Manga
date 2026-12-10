import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Contrast,
  Copy,
  CornerDownRight,
  Edit2,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  Grid,
  Layers,
  Lock,
  Merge,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { BlendMode, LayerMeta } from '../types/studio';

const BLEND_MODES: Array<{ value: BlendMode; label: string }> = [
  { value: 'source-over', label: 'Normal' },
  { value: 'multiply', label: 'Multiplicar' },
  { value: 'screen', label: 'Trama' },
  { value: 'overlay', label: 'Superponer' },
  { value: 'darken', label: 'Oscurecer' },
  { value: 'lighten', label: 'Aclarar' },
  { value: 'soft-light', label: 'Luz suave' },
  { value: 'difference', label: 'Diferencia' },
];

interface LayersPanelProps {
  layers: LayerMeta[];
  activeLayerId: string;
  onSelectLayer: (id: string) => void;
  onAddLayer: () => void;
  onDeleteLayer: (id: string) => void;
  onDuplicateLayer: (id: string) => void;
  onMergeDown: (id: string) => void;
  onMoveLayer: (id: string, dir: 'up' | 'down') => void;
  onFlipLayerH: (id: string) => void;
  onFlipLayerV: (id: string) => void;
  onInvertLayer: (id: string) => void;
  onClearLayer: (id: string) => void;
  onUpdateLayer: (id: string, patch: Partial<LayerMeta>) => void;
  onRenameLayer: (id: string, name: string) => void;
}

export const LayersPanel: React.FC<LayersPanelProps> = ({
  layers,
  activeLayerId,
  onSelectLayer,
  onAddLayer,
  onDeleteLayer,
  onDuplicateLayer,
  onMergeDown,
  onMoveLayer,
  onFlipLayerH,
  onFlipLayerV,
  onInvertLayer,
  onClearLayer,
  onUpdateLayer,
  onRenameLayer,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const activeLayer = layers.find((l) => l.id === activeLayerId) ?? layers[0];
  const displayLayers = [...layers].reverse();

  const commitRename = (id: string) => {
    const trimmed = draftName.trim();
    if (trimmed) onRenameLayer(id, trimmed);
    setEditingId(null);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header Controls */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200">
          <Layers className="w-4 h-4 text-blue-600" />
          <span>Capas ({layers.length})</span>
        </div>
        <button
          type="button"
          onClick={onAddLayer}
          aria-label="Nueva capa"
          className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Nueva capa</span>
        </button>
      </div>

      {/* Active Layer Controls */}
      {activeLayer && (
        <div className="py-3 space-y-3 border-b border-neutral-200 dark:border-neutral-800">
          <div>
            <label
              htmlFor="layer-blend-select"
              className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1"
            >
              Modo de mezcla
            </label>
            <select
              id="layer-blend-select"
              value={activeLayer.blendMode}
              onChange={(e) =>
                onUpdateLayer(activeLayer.id, { blendMode: e.target.value as BlendMode })
              }
              className="w-full h-9 px-2.5 rounded-lg text-xs bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100"
            >
              {BLEND_MODES.map((bm) => (
                <option key={bm.value} value={bm.value}>
                  {bm.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label
                htmlFor="layer-opacity-slider"
                className="font-medium text-neutral-600 dark:text-neutral-400"
              >
                Opacidad de capa
              </label>
              <span className="font-mono text-neutral-800 dark:text-neutral-200">
                {Math.round(activeLayer.opacity * 100)}%
              </span>
            </div>
            <input
              id="layer-opacity-slider"
              type="range"
              min={0}
              max={100}
              value={Math.round(activeLayer.opacity * 100)}
              onChange={(e) =>
                onUpdateLayer(activeLayer.id, { opacity: Number(e.target.value) / 100 })
              }
              className="w-full accent-blue-600"
            />
          </div>

          {/* Alpha Lock & Clipping Mask toggles */}
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => onUpdateLayer(activeLayer.id, { alphaLock: !activeLayer.alphaLock })}
              aria-pressed={Boolean(activeLayer.alphaLock)}
              className={`h-8 px-2 rounded-lg border inline-flex items-center justify-center gap-1 font-medium transition-colors ${
                activeLayer.alphaLock
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span>Bloqueo Alfa</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateLayer(activeLayer.id, { clipped: !activeLayer.clipped })}
              aria-pressed={Boolean(activeLayer.clipped)}
              className={`h-8 px-2 rounded-lg border inline-flex items-center justify-center gap-1 font-medium transition-colors ${
                activeLayer.clipped
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <CornerDownRight className="w-3.5 h-3.5" />
              <span>Recorte</span>
            </button>
          </div>
        </div>
      )}

      {/* Layer Stack */}
      <div className="flex-1 overflow-y-auto studio-scroll py-2 space-y-1.5">
        {displayLayers.map((layer) => {
          const isActive = layer.id === activeLayerId;
          const idxInArray = layers.findIndex((l) => l.id === layer.id);
          const canMoveUp = idxInArray < layers.length - 1;
          const canMoveDown = idxInArray > 0;

          return (
            <div
              key={layer.id}
              className={`rounded-lg border p-2 transition-colors ${
                layer.clipped ? 'ml-3' : ''
              } ${
                isActive
                  ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                  : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800/60'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateLayer(layer.id, { visible: !layer.visible })}
                  aria-label={layer.visible ? `Ocultar ${layer.name}` : `Mostrar ${layer.name}`}
                  className="w-8 h-8 rounded-md flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-700 shrink-0"
                >
                  {layer.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4 opacity-50" />}
                </button>

                {editingId === layer.id ? (
                  <div className="flex-1 flex items-center gap-1 min-w-0">
                    <input
                      type="text"
                      value={draftName}
                      autoFocus
                      onChange={(e) => setDraftName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename(layer.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      onBlur={() => commitRename(layer.id)}
                      className="flex-1 min-w-0 h-7 px-1.5 rounded border border-blue-500 bg-white dark:bg-neutral-950 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => commitRename(layer.id)}
                      aria-label="Guardar nombre"
                      className="w-6 h-6 rounded bg-blue-600 text-white flex items-center justify-center shrink-0"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectLayer(layer.id)}
                    onDoubleClick={() => {
                      setEditingId(layer.id);
                      setDraftName(layer.name);
                    }}
                    className="flex-1 text-left min-w-0 py-1 px-1"
                  >
                    <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-1">
                      {layer.clipped && <CornerDownRight className="w-3 h-3 text-indigo-500 shrink-0" />}
                      <span className="break-words leading-snug">{layer.name}</span>
                    </div>
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono">
                      {Math.round(layer.opacity * 100)}% ·{' '}
                      {BLEND_MODES.find((b) => b.value === layer.blendMode)?.label ?? 'Normal'}
                      {layer.alphaLock ? ' · Alfa' : ''}
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setEditingId(layer.id);
                    setDraftName(layer.name);
                  }}
                  aria-label={`Renombrar ${layer.name}`}
                  title="Renombrar capa"
                  className="w-7 h-7 rounded-md flex items-center justify-center text-neutral-500 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-700 shrink-0"
                >
                  <Edit2 className="w-3 h-3" />
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateLayer(layer.id, { locked: !layer.locked })}
                  aria-label={layer.locked ? `Desbloquear ${layer.name}` : `Bloquear ${layer.name}`}
                  className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${
                    layer.locked
                      ? 'text-amber-600 bg-amber-50 dark:bg-amber-950/40'
                      : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-700'
                  }`}
                >
                  {layer.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
              </div>

              {isActive && (
                <div className="flex items-center justify-between gap-1 mt-2 pt-2 border-t border-neutral-200/70 dark:border-neutral-800">
                  <div className="flex items-center gap-0.5 flex-wrap">
                    <button
                      type="button"
                      disabled={!canMoveUp}
                      onClick={() => onMoveLayer(layer.id, 'up')}
                      aria-label={`Subir ${layer.name}`}
                      title="Subir capa"
                      className="w-7 h-7 rounded flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-700 disabled:opacity-35"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!canMoveDown}
                      onClick={() => onMoveLayer(layer.id, 'down')}
                      aria-label={`Bajar ${layer.name}`}
                      title="Bajar capa"
                      className="w-7 h-7 rounded flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-700 disabled:opacity-35"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateLayer(layer.id)}
                      aria-label={`Duplicar ${layer.name}`}
                      title="Duplicar capa"
                      className="w-7 h-7 rounded flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-700"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onFlipLayerH(layer.id)}
                      aria-label={`Voltear horizontalmente ${layer.name}`}
                      title="Voltear horizontalmente"
                      className="w-7 h-7 rounded flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-700"
                    >
                      <FlipHorizontal2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onFlipLayerV(layer.id)}
                      aria-label={`Voltear verticalmente ${layer.name}`}
                      title="Voltear verticalmente"
                      className="w-7 h-7 rounded flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-700"
                    >
                      <FlipVertical2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onInvertLayer(layer.id)}
                      aria-label={`Invertir colores de ${layer.name}`}
                      title="Invertir colores (negativo)"
                      className="w-7 h-7 rounded flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-700"
                    >
                      <Contrast className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!canMoveDown}
                      onClick={() => onMergeDown(layer.id)}
                      aria-label={`Combinar ${layer.name} hacia abajo`}
                      title="Combinar hacia abajo"
                      className="w-7 h-7 rounded flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-700 disabled:opacity-35"
                    >
                      <Merge className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onClearLayer(layer.id)}
                      aria-label={`Limpiar ${layer.name}`}
                      title="Limpiar contenido de capa"
                      className="w-7 h-7 rounded flex items-center justify-center text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                    >
                      <Eraser className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteLayer(layer.id)}
                    aria-label={layers.length <= 1 ? `Borrar contenido de ${layer.name}` : `Eliminar ${layer.name}`}
                    title={layers.length <= 1 ? 'Borrar contenido de capa' : 'Eliminar capa'}
                    className="w-7 h-7 rounded flex items-center justify-center text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
