import React from 'react';
import {
  Blend,
  Brush,
  Circle,
  Droplet,
  Droplets,
  Eraser,
  Feather,
  Grid2x2,
  Hand,
  Hexagon,
  Highlighter,
  Lasso,
  MessageSquare,
  Minus,
  Move,
  PaintBucket,
  Pen,
  PenLine,
  PenTool,
  Pencil,
  PencilRuler,
  Pipette,
  Sparkles,
  Spline,
  SprayCan,
  Square,
  Sun,
  Wand2,
  WandSparkles,
  Wind,
} from 'lucide-react';
import type { StudioMode, ToolId } from '../types/studio';

export interface ToolDef {
  id: ToolId;
  label: string;
  group: 'basic' | 'shapes' | 'manga';
  icon: React.ComponentType<{ className?: string }>;
}

export const STUDIO_TOOLS: ToolDef[] = [
  { id: 'pencil', label: 'Lápiz (P)', group: 'basic', icon: Pencil },
  { id: 'brush', label: 'Pincel (B)', group: 'basic', icon: Brush },
  { id: 'watercolor', label: 'Acuarela', group: 'basic', icon: Droplets },
  { id: 'marker', label: 'Marcador', group: 'basic', icon: Highlighter },
  { id: 'airbrush', label: 'Aerógrafo', group: 'basic', icon: SprayCan },
  { id: 'calligraphy', label: 'Caligrafía', group: 'basic', icon: Wand2 },
  { id: 'smudge', label: 'Difuminar', group: 'basic', icon: Blend },
  { id: 'eraser', label: 'Borrador (E)', group: 'basic', icon: Eraser },
  { id: 'fill', label: 'Cubeta (G)', group: 'basic', icon: PaintBucket },
  { id: 'eyedropper', label: 'Cuentagotas (I)', group: 'basic', icon: Pipette },
  { id: 'lasso', label: 'Lazo (L)', group: 'basic', icon: Lasso },
  { id: 'wand', label: 'Varita mágica (W)', group: 'basic', icon: WandSparkles },
  { id: 'transform', label: 'Transformar (T)', group: 'basic', icon: Move },
  { id: 'pan', label: 'Mover lienzo', group: 'basic', icon: Hand },

  { id: 'line', label: 'Línea', group: 'shapes', icon: Minus },
  { id: 'rect', label: 'Rectángulo', group: 'shapes', icon: Square },
  { id: 'circle', label: 'Círculo', group: 'shapes', icon: Circle },
  { id: 'polygon', label: 'Polígono', group: 'shapes', icon: Hexagon },
  { id: 'curve', label: 'Curva', group: 'shapes', icon: Spline },

  { id: 'bluepencil', label: 'Lápiz Azul (No-Foto)', group: 'manga', icon: Pencil },
  { id: 'mechpencil', label: 'Portaminas 0.5mm', group: 'manga', icon: PencilRuler },
  { id: 'gpen', label: 'Plumilla G-Pen', group: 'manga', icon: Feather },
  { id: 'marupen', label: 'Plumilla Maru-Pen', group: 'manga', icon: PenTool },
  { id: 'kabura', label: 'Plumilla Kabura (Spoon)', group: 'manga', icon: Highlighter },
  { id: 'schoolpen', label: 'Plumilla School-Pen', group: 'manga', icon: Pen },
  { id: 'fudepen', label: 'Fude Pen (Pincel Sumi)', group: 'manga', icon: Brush },
  { id: 'millipen', label: 'Estilógrafo Millipen', group: 'manga', icon: PenLine },
  { id: 'whiteink', label: 'Tinta Blanca (Corrector)', group: 'manga', icon: Droplet },
  { id: 'screentone', label: 'Trama (Screentone)', group: 'manga', icon: Grid2x2 },
  { id: 'focusLines', label: 'Líneas de enfoque', group: 'manga', icon: Sun },
  { id: 'speedLines', label: 'Líneas de velocidad', group: 'manga', icon: Wind },
  { id: 'speechBubble', label: 'Globo de texto', group: 'manga', icon: MessageSquare },
  { id: 'onomatopoeia', label: 'Onomatopeya', group: 'manga', icon: Sparkles },
];

interface ToolbarProps {
  activeTool: ToolId;
  mode: StudioMode;
  leftHanded?: boolean;
  onSelectTool: (t: ToolId) => void;
  variant?: 'rail' | 'grid';
}

export const Toolbar: React.FC<ToolbarProps> = ({
  activeTool,
  mode,
  leftHanded = false,
  onSelectTool,
  variant = 'rail',
}) => {
  const orderedGroups: Array<{ key: ToolDef['group']; title: string }> =
    mode === 'manga'
      ? [
          { key: 'manga', title: 'Manga' },
          { key: 'basic', title: 'Pintura' },
          { key: 'shapes', title: 'Formas' },
        ]
      : [
          { key: 'basic', title: 'Pintura' },
          { key: 'shapes', title: 'Formas' },
          { key: 'manga', title: 'Manga' },
        ];

  if (variant === 'grid') {
    return (
      <div className="space-y-4">
        {orderedGroups.map((g) => (
          <div key={g.key}>
            <h3 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-2">
              {g.title}
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {STUDIO_TOOLS.filter((t) => t.group === g.key).map((t) => {
                const Icon = t.icon;
                const active = activeTool === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTool(t.id)}
                    aria-label={t.label}
                    aria-pressed={active}
                    className={`min-h-[56px] flex flex-col items-center justify-center gap-1 px-1.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-neutral-50 dark:bg-neutral-800/70 text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="max-w-full text-[11px] leading-tight text-center break-words">
                      {t.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <aside
      aria-label="Barra de herramientas"
      className={`hidden md:flex flex-col w-[80px] shrink-0 ${
        leftHanded ? 'border-l' : 'border-r'
      } border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 py-2 px-1.5 overflow-y-auto studio-scroll gap-2`}
    >
      {orderedGroups.map((g, idx) => (
        <div key={g.key} className="space-y-1">
          {idx > 0 && <div className="w-full h-px bg-neutral-200 dark:bg-neutral-800 my-1" />}
          <div className="text-[10px] font-semibold text-center text-neutral-400 dark:text-neutral-500">
            {g.title}
          </div>
          <div className="grid grid-cols-2 gap-1">
            {STUDIO_TOOLS.filter((t) => t.group === g.key).map((t) => {
              const Icon = t.icon;
              const active = activeTool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  title={t.label}
                  aria-label={t.label}
                  aria-pressed={active}
                  onClick={() => onSelectTool(t.id)}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </aside>
  );
};
