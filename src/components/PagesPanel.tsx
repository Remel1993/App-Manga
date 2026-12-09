import React, { useState } from 'react';
import { ArrowDown, ArrowUp, BookOpen, Check, Copy, Edit2, Eraser, Plus, Trash2 } from 'lucide-react';
import type { MangaPageData } from '../types/studio';

interface PagesPanelProps {
  pages: MangaPageData[];
  activePageId: string;
  onSelectPage: (id: string) => void;
  onAddPage: () => void;
  onDuplicatePage: (id: string) => void;
  onDeletePage: (id: string) => void;
  onClearPage: (id: string) => void;
  onMovePage: (id: string, dir: 'up' | 'down') => void;
  onRenamePage: (id: string, name: string) => void;
}

export const PagesPanel: React.FC<PagesPanelProps> = ({
  pages,
  activePageId,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  onDeletePage,
  onClearPage,
  onMovePage,
  onRenamePage,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const commitRename = (id: string) => {
    const trimmed = draftName.trim();
    if (trimmed) onRenamePage(id, trimmed);
    setEditingId(null);
  };
  return (
    <div className="flex flex-col h-full text-xs">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-1.5 font-semibold text-neutral-700 dark:text-neutral-200">
          <BookOpen className="w-4 h-4 text-blue-600" />
          <span>Páginas ({pages.length})</span>
        </div>
        <button
          type="button"
          onClick={onAddPage}
          className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Nueva página</span>
        </button>
      </div>

      <div className="py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800">
        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-snug">
          Crea, duplica, vacía o elimina páginas independientes para tu manga.
        </p>
        <button
          type="button"
          onClick={() => onClearPage(activePageId)}
          title="Vaciar todo el dibujo y globos de la página actual"
          className="min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-300 dark:border-red-800 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 font-medium whitespace-nowrap shrink-0"
        >
          <Eraser className="w-3.5 h-3.5" />
          <span>Vaciar página</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll space-y-2 py-2.5 pb-4">
        {pages.map((page, index) => {
          const isActive = page.id === activePageId;
          const canUp = index > 0;
          const canDown = index < pages.length - 1;
          return (
            <div
              key={page.id}
              className={`rounded-lg border p-2.5 transition-colors space-y-2 ${
                isActive
                  ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                  : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800/60'
              }`}
            >
              <div className="flex items-start justify-between gap-1.5">
                {editingId === page.id ? (
                  <div className="flex-1 flex items-center gap-1 min-w-0">
                    <input
                      type="text"
                      value={draftName}
                      autoFocus
                      onChange={(e) => setDraftName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename(page.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      onBlur={() => commitRename(page.id)}
                      className="flex-1 min-w-0 h-7 px-1.5 rounded border border-blue-500 bg-white dark:bg-neutral-950 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => commitRename(page.id)}
                      aria-label="Guardar nombre de página"
                      className="w-6 h-6 rounded bg-blue-600 text-white flex items-center justify-center shrink-0"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectPage(page.id)}
                    onDoubleClick={() => {
                      setEditingId(page.id);
                      setDraftName(page.name);
                    }}
                    className="flex-1 text-left min-w-0"
                  >
                    <div className="font-semibold text-neutral-900 dark:text-neutral-100 break-words leading-snug">
                      {index + 1}. {page.name}
                    </div>
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono">
                      {page.layers.length} capas · {page.speechItems.length} globos
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setEditingId(page.id);
                    setDraftName(page.name);
                  }}
                  aria-label={`Renombrar ${page.name}`}
                  title="Renombrar página"
                  className="w-7 h-7 rounded flex items-center justify-center text-neutral-500 hover:bg-neutral-200/70 dark:hover:bg-neutral-700 shrink-0"
                >
                  <Edit2 className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-neutral-200/70 dark:border-neutral-800">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={!canUp}
                    onClick={() => onMovePage(page.id, 'up')}
                    aria-label={`Subir ${page.name}`}
                    title="Mover página arriba"
                    className="w-7 h-7 rounded flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-700 disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!canDown}
                    onClick={() => onMovePage(page.id, 'down')}
                    aria-label={`Bajar ${page.name}`}
                    title="Mover página abajo"
                    className="w-7 h-7 rounded flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-700 disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicatePage(page.id)}
                    aria-label={`Duplicar ${page.name}`}
                    title="Duplicar página"
                    className="w-7 h-7 rounded flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-700"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onClearPage(page.id)}
                    aria-label={`Vaciar ${page.name}`}
                    title="Vaciar contenido de esta página"
                    className="w-7 h-7 rounded flex items-center justify-center text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onDeletePage(page.id)}
                  aria-label={`Eliminar ${page.name}`}
                  title={pages.length <= 1 ? 'Eliminar y reiniciar página en blanco' : 'Eliminar página'}
                  className="inline-flex items-center gap-1 px-2 h-7 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 font-medium"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{pages.length <= 1 ? 'Reiniciar' : 'Eliminar'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
