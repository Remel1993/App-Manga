import React, { useState } from 'react';
import { Eye, Palette, X } from 'lucide-react';
import type { TracingConfig } from '../types/studio';

interface SubViewWindowProps {
  tracing: TracingConfig;
  onClose: () => void;
  onPickColor: (hex: string) => void;
  onExtractPalette: () => void;
}

export const SubViewWindow: React.FC<SubViewWindowProps> = ({
  tracing,
  onClose,
  onPickColor,
  onExtractPalette,
}) => {
  const [pos, setPos] = useState({ x: 96, y: 68 });

  if (!tracing.showSubView || !tracing.imageDataUrl) return null;

  const startDrag = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const origin = { ...pos };
    const onMove = (ev: PointerEvent) => {
      setPos({
        x: Math.max(8, origin.x + (ev.clientX - startX)),
        y: Math.max(52, origin.y + (ev.clientY - startY)),
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div
      style={{ left: pos.x, top: pos.y }}
      className="fixed z-30 w-52 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 shadow-xl overflow-hidden select-none"
    >
      <div
        onPointerDown={startDrag}
        className="flex items-center justify-between px-2.5 py-1.5 bg-neutral-100 dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 cursor-move text-xs font-semibold"
      >
        <span className="inline-flex items-center gap-1">
          <Eye className="w-3.5 h-3.5 text-blue-600" />
          <span>Sub-vista</span>
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar sub-vista"
          className="w-6 h-6 rounded flex items-center justify-center hover:bg-neutral-200 dark:hover:bg-neutral-800"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-2 space-y-2">
        <div className="w-full h-36 rounded-lg overflow-hidden bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
          <img
            src={tracing.imageDataUrl}
            alt="Referencia flotante"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain"
          />
        </div>

        <button
          type="button"
          onClick={onExtractPalette}
          className="w-full h-7 rounded-md border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[11px] font-medium inline-flex items-center justify-center gap-1"
        >
          <Palette className="w-3 h-3 text-blue-600" />
          <span>Extraer paleta</span>
        </button>

        {tracing.extractedPalette && tracing.extractedPalette.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {tracing.extractedPalette.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Usar color ${hex}`}
                onClick={() => onPickColor(hex)}
                style={{ backgroundColor: hex }}
                className="w-6 h-6 rounded border border-neutral-300 dark:border-neutral-700"
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
