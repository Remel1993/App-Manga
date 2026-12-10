import React from 'react';
import {
  BookOpen,
  Download,
  FileImage,
  FileJson,
  FileText,
  Film,
  Hand,
  PlusSquare,
  Upload,
  X,
} from 'lucide-react';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  canvasWidth: number;
  canvasHeight: number;
  pageCount: number;
  timelapseCount: number;
  leftHanded: boolean;
  onToggleLeftHanded: () => void;
  transparentPng: boolean;
  onToggleTransparentPng: () => void;
  onExportPng: () => void;
  onExportJpg: () => void;
  onExportPdf: () => void;
  onExportMultiPagePdf: () => void;
  onExportProjectJson: () => void;
  onImportProjectJson: (file: File) => void;
  onExportTimelapseWebm: () => void;
  onImportImageLayer: (file: File) => void;
  onNewCanvas: (width: number, height: number) => void;
}

const CANVAS_PRESETS = [
  { label: 'Página Manga B4 HD (1600 × 2240)', width: 1600, height: 2240 },
  { label: 'Ilustración Alta Res. (2400 × 1800)', width: 2400, height: 1800 },
  { label: 'Ilustración Full HD (1920 × 1080)', width: 1920, height: 1080 },
  { label: 'Cuadrado HD (1600 × 1600)', width: 1600, height: 1600 },
];

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  canvasWidth,
  canvasHeight,
  pageCount,
  timelapseCount,
  leftHanded,
  onToggleLeftHanded,
  transparentPng,
  onToggleTransparentPng,
  onExportPng,
  onExportJpg,
  onExportPdf,
  onExportMultiPagePdf,
  onExportProjectJson,
  onImportProjectJson,
  onExportTimelapseWebm,
  onImportImageLayer,
  onNewCanvas,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Archivo y Exportación"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800">
          <div>
            <h2 className="font-display font-bold text-base text-neutral-900 dark:text-neutral-100">
              Archivo, Proyecto y Exportación
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono">
              Lienzo: {canvasWidth} × {canvasHeight} px · {pageCount}{' '}
              {pageCount === 1 ? 'página' : 'páginas'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-xs overflow-y-auto studio-scroll">
          {/* Export formats */}
          <div className="space-y-2">
            <h3 className="font-semibold text-sm text-neutral-900 dark:text-neutral-100">
              Exportar página actual
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onExportPng}
                className="min-h-[48px] flex flex-col items-center justify-center gap-1 p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-semibold transition-colors"
              >
                <FileImage className="w-4 h-4 text-blue-600" />
                <span>PNG</span>
              </button>
              <button
                type="button"
                onClick={onExportJpg}
                className="min-h-[48px] flex flex-col items-center justify-center gap-1 p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-semibold transition-colors"
              >
                <Download className="w-4 h-4 text-emerald-600" />
                <span>JPG</span>
              </button>
              <button
                type="button"
                onClick={onExportPdf}
                className="min-h-[48px] flex flex-col items-center justify-center gap-1 p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-semibold transition-colors"
              >
                <FileText className="w-4 h-4 text-rose-600" />
                <span>PDF (1 pág.)</span>
              </button>
            </div>

            <label className="flex items-center justify-between pt-1 cursor-pointer text-neutral-700 dark:text-neutral-300">
              <span>Exportar PNG con fondo transparente (sin relleno blanco)</span>
              <input
                type="checkbox"
                checked={transparentPng}
                onChange={onToggleTransparentPng}
                className="w-4 h-4 accent-blue-600 rounded"
              />
            </label>

            {pageCount > 1 && (
              <button
                type="button"
                onClick={onExportMultiPagePdf}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-rose-600 text-white font-semibold hover:bg-rose-700 inline-flex items-center justify-center gap-2 transition-colors"
              >
                <BookOpen className="w-4 h-4" />
                <span>Exportar manga completo en PDF ({pageCount} páginas)</span>
              </button>
            )}
          </div>

          {/* Timelapse Video & Project JSON */}
          <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
            <h3 className="font-semibold text-sm text-neutral-900 dark:text-neutral-100">
              Timelapse y archivo de proyecto
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                disabled={timelapseCount < 2}
                onClick={onExportTimelapseWebm}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
              >
                <Film className="w-4 h-4 text-purple-600" />
                <span>Timelapse ({timelapseCount})</span>
              </button>

              <button
                type="button"
                onClick={onExportProjectJson}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium inline-flex items-center justify-center gap-1.5"
              >
                <FileJson className="w-4 h-4 text-amber-600" />
                <span>Guardar .JSON</span>
              </button>

              <label className="min-h-[44px] px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4 text-blue-600" />
                <span>Abrir .JSON</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      onImportProjectJson(file);
                      onClose();
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          {/* Import own image */}
          <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
            <h3 className="font-semibold text-sm text-neutral-900 dark:text-neutral-100">
              Cargar imagen propia
            </h3>
            <label className="flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium cursor-pointer transition-colors">
              <Upload className="w-4 h-4 text-blue-600" />
              <span>Importar imagen como nueva capa</span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImportImageLayer(file);
                    onClose();
                  }
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          {/* Workspace Ergonomics */}
          <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Hand className="w-4 h-4 text-neutral-500" />
              <div>
                <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                  Interfaz para zurdos
                </div>
                <div className="text-[11px] text-neutral-500">
                  Invierte la barra de herramientas y el panel de capas
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleLeftHanded}
              aria-pressed={leftHanded}
              className={`h-8 px-3 rounded-lg font-medium border transition-colors ${
                leftHanded
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'border-neutral-300 dark:border-neutral-700'
              }`}
            >
              {leftHanded ? 'Activado' : 'Desactivado'}
            </button>
          </div>

          {/* New Canvas */}
          <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
            <div className="flex items-center gap-1.5 font-semibold text-sm text-neutral-900 dark:text-neutral-100">
              <PlusSquare className="w-4 h-4 text-blue-600" />
              <span>Nuevo lienzo (reinicia proyecto)</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {CANVAS_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    onNewCanvas(preset.width, preset.height);
                    onClose();
                  }}
                  className="min-h-[38px] px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 text-left hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
