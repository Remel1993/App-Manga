import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Lock,
  Palette,
  PersonStanding,
  RotateCcw,
  Sliders,
  Trash2,
  Unlock,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  DailyChallengeProgress,
  ExerciseId,
  OverlayGuideTransform,
  ProportionGuideType,
  ToolId,
  TracingConfig,
} from '../types/studio';
import {
  COLOR_THEORY_LESSONS,
  DAILY_CHALLENGES,
  INTERACTIVE_TUTORIALS,
  MANNEQUIN_POSES,
} from '../utils/didacticData';

type DidacticTab = 'tutorials' | 'proportions' | 'tracing' | 'color' | 'challenges';

interface DidacticDrawerProps {
  open: boolean;
  onClose: () => void;
  proportionGuide: ProportionGuideType;
  proportionOpacity: number;
  proportionTransform: OverlayGuideTransform;
  onChangeProportionGuide: (g: ProportionGuideType) => void;
  onChangeProportionOpacity: (o: number) => void;
  onUpdateProportionTransform: (next: OverlayGuideTransform) => void;
  onResetProportionTransform: () => void;
  showMannequin: boolean;
  mannequinOpacity: number;
  mannequinLocked: boolean;
  onToggleMannequin: (show: boolean) => void;
  onToggleMannequinLock: () => void;
  onChangeMannequinOpacity: (o: number) => void;
  onScaleMannequin: (factor: number) => void;
  onApplyMannequinPose: (poseKey: string) => void;
  exerciseId: ExerciseId;
  exerciseTransform: OverlayGuideTransform;
  onChangeExercise: (id: ExerciseId) => void;
  onUpdateExerciseTransform: (next: OverlayGuideTransform) => void;
  onResetExerciseTransform: () => void;
  tracing: TracingConfig;
  onUpdateTracing: (patch: Partial<TracingConfig>) => void;
  onUploadTracingImage: (file: File) => void;
  onPickColor: (hex: string) => void;
  onSelectToolByName: (tool: ToolId) => void;
  challengeProgress: DailyChallengeProgress;
  onToggleChallengeComplete: (id: string) => void;
}

export const DidacticDrawer: React.FC<DidacticDrawerProps> = ({
  open,
  onClose,
  proportionGuide,
  proportionOpacity,
  proportionTransform,
  onChangeProportionGuide,
  onChangeProportionOpacity,
  onUpdateProportionTransform,
  onResetProportionTransform,
  showMannequin,
  mannequinOpacity,
  mannequinLocked,
  onToggleMannequin,
  onToggleMannequinLock,
  onChangeMannequinOpacity,
  onScaleMannequin,
  onApplyMannequinPose,
  exerciseId,
  exerciseTransform,
  onChangeExercise,
  onUpdateExerciseTransform,
  onResetExerciseTransform,
  tracing,
  onUpdateTracing,
  onUploadTracingImage,
  onPickColor,
  onSelectToolByName,
  challengeProgress,
  onToggleChallengeComplete,
}) => {
  const [tab, setTab] = useState<DidacticTab>('tutorials');
  const [activeTutId, setActiveTutId] = useState(INTERACTIVE_TUTORIALS[0].id);
  const [stepIdx, setStepIdx] = useState(0);
  const [lightAngle, setLightAngle] = useState(315);

  if (!open) return null;

  const activeTutorial =
    INTERACTIVE_TUTORIALS.find((t) => t.id === activeTutId) ?? INTERACTIVE_TUTORIALS[0];
  const currentStep = activeTutorial.steps[Math.min(stepIdx, activeTutorial.steps.length - 1)];

  const activateStepOverlays = (step: typeof currentStep) => {
    if (step.guideOverlay) {
      onChangeProportionGuide(step.guideOverlay);
    }
    if (step.exerciseOverlay) {
      onChangeExercise(step.exerciseOverlay);
    }
    const toolMap: Record<string, ToolId> = {
      Lápiz: 'pencil',
      Pincel: 'brush',
      'G-Pen': 'gpen',
      Trama: 'screentone',
      Globo: 'speechBubble',
    };
    const mapped = toolMap[step.recommendedTool];
    if (mapped) onSelectToolByName(mapped);
  };

  return (
    <aside
      aria-label="Academia de Dibujo"
      className="fixed inset-x-0 top-12 bottom-14 md:static md:inset-auto z-40 w-full md:w-[360px] md:shrink-0 bg-white dark:bg-neutral-950 border-r border-neutral-200 dark:border-neutral-800 shadow-xl md:shadow-none flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <h2 className="font-display font-bold text-base text-neutral-900 dark:text-neutral-100">
            Academia de Dibujo
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Guías interactivas directamente sobre tu lienzo
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar academia"
          className="w-9 h-9 rounded-lg flex items-center justify-center text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="grid grid-cols-5 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60">
        {(
          [
            { id: 'tutorials', label: 'Tutoriales', icon: BookOpen },
            { id: 'proportions', label: 'Maniquí', icon: PersonStanding },
            { id: 'tracing', label: 'Calco', icon: ImageIcon },
            { id: 'color', label: 'Color', icon: Palette },
            { id: 'challenges', label: 'Retos', icon: Award },
          ] as Array<{ id: DidacticTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium border-b-2 transition-colors ${
                active
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-white dark:bg-neutral-950'
                  : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-4 text-xs">
        {/* 1. TUTORIALES */}
        {tab === 'tutorials' && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="tutorial-select"
                className="block font-semibold text-neutral-700 dark:text-neutral-300"
              >
                Lección interactiva
              </label>
              <select
                id="tutorial-select"
                value={activeTutId}
                onChange={(e) => {
                  setActiveTutId(e.target.value);
                  setStepIdx(0);
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100"
              >
                {INTERACTIVE_TUTORIALS.map((tut) => (
                  <option key={tut.id} value={tut.id}>
                    {tut.title} ({tut.level} · {tut.duration})
                  </option>
                ))}
              </select>
            </div>

            <p className="text-neutral-600 dark:text-neutral-300 leading-relaxed">
              {activeTutorial.summary}
            </p>

            {/* Step Card */}
            <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 space-y-3">
              <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400 font-mono">
                <span>
                  Paso {stepIdx + 1} de {activeTutorial.steps.length}
                </span>
                <span>Herramienta: {currentStep.recommendedTool}</span>
              </div>

              <h3 className="font-display font-bold text-sm text-neutral-900 dark:text-neutral-100">
                {currentStep.title}
              </h3>

              <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed">
                {currentStep.instruction}
              </p>

              <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200">
                Consejo: {currentStep.tip}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={stepIdx === 0}
                  onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 inline-flex items-center gap-1 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Anterior</span>
                </button>

                <button
                  type="button"
                  onClick={() => activateStepOverlays(currentStep)}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors"
                >
                  Preparar lienzo
                </button>

                <button
                  type="button"
                  disabled={stepIdx >= activeTutorial.steps.length - 1}
                  onClick={() =>
                    setStepIdx((s) => Math.min(activeTutorial.steps.length - 1, s + 1))
                  }
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 inline-flex items-center gap-1 disabled:opacity-40"
                >
                  <span>Siguiente</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Guided Practice Exercises */}
            <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                  Ejercicios de práctica guiados (plantillas)
                </span>
                {(proportionGuide !== 'none' || exerciseId !== 'none') && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeProportionGuide('none');
                      onChangeExercise('none');
                    }}
                    className="text-[11px] font-medium text-red-600 hover:underline shrink-0"
                  >
                    Limpiar guías
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'none', label: 'Sin plantilla' },
                    { id: 'lines-curves', label: 'Líneas y curvas' },
                    { id: 'shapes-3d', label: 'Formas 3D' },
                    { id: 'light-sphere', label: 'Luz y sombra' },
                    { id: 'manga-expressions', label: 'Expresiones Manga' },
                  ] as Array<{ id: ExerciseId; label: string }>
                ).map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => onChangeExercise(ex.id)}
                    className={`min-h-[36px] px-2.5 py-1.5 rounded-lg border text-left font-medium transition-colors ${
                      exerciseId === ex.id
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {ex.label}
                  </button>
                ))}
              </div>

              {exerciseId !== 'none' && (
                <div className="space-y-2 pt-1">
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Arrastra el círculo central o las esquinas sobre el lienzo para mover, escalar o rotar la plantilla.
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateExerciseTransform({
                          ...exerciseTransform,
                          locked: !exerciseTransform.locked,
                        })
                      }
                      aria-pressed={exerciseTransform.locked}
                      className={`flex-1 min-h-[34px] px-2.5 py-1 rounded-lg border font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                        exerciseTransform.locked
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      }`}
                    >
                      {exerciseTransform.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      <span>{exerciseTransform.locked ? 'Fijada (dibujar encima)' : 'Movible'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateExerciseTransform({
                          ...exerciseTransform,
                          scale: Math.max(0.25, Number((exerciseTransform.scale * 0.88).toFixed(2))),
                        })
                      }
                      aria-label="Reducir plantilla"
                      title="Reducir tamaño"
                      className="w-8 h-8 rounded-lg border border-neutral-300 dark:border-neutral-700 flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateExerciseTransform({
                          ...exerciseTransform,
                          scale: Math.min(4.0, Number((exerciseTransform.scale * 1.12).toFixed(2))),
                        })
                      }
                      aria-label="Agrandar plantilla"
                      title="Aumentar tamaño"
                      className="w-8 h-8 rounded-lg border border-neutral-300 dark:border-neutral-700 flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={onResetExerciseTransform}
                      aria-label="Centrar plantilla"
                      title="Centrar y restablecer"
                      className="w-8 h-8 rounded-lg border border-neutral-300 dark:border-neutral-700 flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. PROPORTIONS & 2D POSABLE MANNEQUIN */}
        {tab === 'proportions' && (
          <div className="space-y-5">
            {/* Proportion Guides */}
            <div className="space-y-2.5">
              <h3 className="font-semibold text-sm text-neutral-900 dark:text-neutral-100">
                Guías de proporciones
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'none', label: 'Desactivada' },
                    { id: 'face-front', label: 'Rostro frontal' },
                    { id: 'face-34', label: 'Rostro 3/4' },
                    { id: 'body-8heads', label: 'Cuerpo (8 cabezas)' },
                    { id: 'body-manga', label: 'Cuerpo Manga' },
                  ] as Array<{ id: ProportionGuideType; label: string }>
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onChangeProportionGuide(g.id)}
                    className={`min-h-[36px] px-2.5 py-1.5 rounded-lg border text-left font-medium transition-colors ${
                      proportionGuide === g.id
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              {proportionGuide !== 'none' && (
                <div className="space-y-2.5">
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Arrastra el círculo central o los bordes sobre el lienzo para mover, escalar o rotar la guía.
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProportionTransform({
                          ...proportionTransform,
                          locked: !proportionTransform.locked,
                        })
                      }
                      aria-pressed={proportionTransform.locked}
                      className={`flex-1 min-h-[34px] px-2.5 py-1 rounded-lg border font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                        proportionTransform.locked
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      }`}
                    >
                      {proportionTransform.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      <span>{proportionTransform.locked ? 'Fijada (dibujar encima)' : 'Movible'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProportionTransform({
                          ...proportionTransform,
                          scale: Math.max(0.25, Number((proportionTransform.scale * 0.88).toFixed(2))),
                        })
                      }
                      aria-label="Reducir guía"
                      title="Reducir tamaño"
                      className="w-8 h-8 rounded-lg border border-neutral-300 dark:border-neutral-700 flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProportionTransform({
                          ...proportionTransform,
                          scale: Math.min(4.0, Number((proportionTransform.scale * 1.12).toFixed(2))),
                        })
                      }
                      aria-label="Agrandar guía"
                      title="Aumentar tamaño"
                      className="w-8 h-8 rounded-lg border border-neutral-300 dark:border-neutral-700 flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={onResetProportionTransform}
                      aria-label="Centrar guía"
                      title="Centrar y restablecer"
                      className="w-8 h-8 rounded-lg border border-neutral-300 dark:border-neutral-700 flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div>
                    <div className="flex justify-between mb-1">
                      <span>Opacidad de guía</span>
                      <span className="font-mono">{Math.round(proportionOpacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={100}
                      value={Math.round(proportionOpacity * 100)}
                      onChange={(e) => onChangeProportionOpacity(Number(e.target.value) / 100)}
                      className="w-full accent-sky-600"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 2D Posable Mannequin */}
            <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-sm text-neutral-900 dark:text-neutral-100">
                    Maniquí 2D posable
                  </h3>
                  <p className="text-neutral-500 dark:text-neutral-400">
                    Arrastra la pelvis (azul) para mover todo el cuerpo; manos y pies flexionan con proporciones fijas.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleMannequin(!showMannequin)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg font-medium shrink-0 transition-colors ${
                    showMannequin
                      ? 'bg-indigo-600 text-white'
                      : 'border border-neutral-300 dark:border-neutral-700'
                  }`}
                >
                  {showMannequin ? 'Ocultar' : 'Activar'}
                </button>
              </div>

              {showMannequin && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onToggleMannequinLock}
                    aria-pressed={mannequinLocked}
                    className={`flex-1 min-h-[36px] px-2.5 py-1.5 rounded-lg border font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                      mannequinLocked
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {mannequinLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    <span>{mannequinLocked ? 'Pose fijada (listo para dibujar)' : 'Fijar pose para dibujar'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onScaleMannequin(0.9)}
                    title="Reducir tamaño del maniquí"
                    aria-label="Reducir maniquí"
                    className="w-9 h-9 rounded-lg border border-neutral-300 dark:border-neutral-700 flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onScaleMannequin(1.1)}
                    title="Aumentar tamaño del maniquí"
                    aria-label="Agrandar maniquí"
                    className="w-9 h-9 rounded-lg border border-neutral-300 dark:border-neutral-700 flex items-center justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {Object.entries(MANNEQUIN_POSES).map(([key, pose]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      onApplyMannequinPose(key);
                      if (!showMannequin) onToggleMannequin(true);
                    }}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-left hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium"
                  >
                    Pose: {pose.label}
                  </button>
                ))}
              </div>

              {showMannequin && (
                <div>
                  <div className="flex justify-between mb-1">
                    <span>Opacidad del maniquí</span>
                    <span className="font-mono">{Math.round(mannequinOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={100}
                    value={Math.round(mannequinOpacity * 100)}
                    onChange={(e) => onChangeMannequinOpacity(Number(e.target.value) / 100)}
                    className="w-full accent-indigo-600"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3. TRACING MODE */}
        {tab === 'tracing' && (
          <div className="space-y-4">
            <div>
              <h3 className="font-semibold text-sm text-neutral-900 dark:text-neutral-100">
                Modo calco con imagen de referencia
              </h3>
              <p className="text-neutral-500 dark:text-neutral-400 mt-0.5">
                Carga una foto o boceto propio como capa guía semitransparente para practicar líneas y anatomía.
              </p>
            </div>

            <label className="flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-dashed border-blue-500 bg-blue-50/50 dark:bg-blue-950/20 text-blue-700 dark:text-blue-300 font-medium cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-950/40">
              <Upload className="w-4 h-4" />
              <span>Cargar imagen de referencia</span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadTracingImage(file);
                  e.target.value = '';
                }}
              />
            </label>

            {tracing.imageDataUrl ? (
              <div className="space-y-3 p-3 rounded-xl border border-neutral-200 dark:border-neutral-800">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => onUpdateTracing({ visible: !tracing.visible })}
                    className="inline-flex items-center gap-1.5 font-medium text-neutral-800 dark:text-neutral-200"
                  >
                    {tracing.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    <span>{tracing.visible ? 'Calco sobre lienzo' : 'Calco oculto'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTracing({
                        imageDataUrl: null,
                        visible: false,
                        showSubView: false,
                        extractedPalette: [],
                      })
                    }
                    className="inline-flex items-center gap-1 text-red-600 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Quitar</span>
                  </button>
                </div>

                <label className="flex items-center justify-between cursor-pointer pt-1">
                  <span className="font-medium text-neutral-700 dark:text-neutral-300">
                    Mostrar en Sub-vista flotante
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(tracing.showSubView)}
                    onChange={(e) => onUpdateTracing({ showSubView: e.target.checked })}
                    className="w-4 h-4 accent-blue-600"
                  />
                </label>

                <div>
                  <div className="flex justify-between mb-1">
                    <span>Opacidad</span>
                    <span className="font-mono">{Math.round(tracing.opacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={95}
                    value={Math.round(tracing.opacity * 100)}
                    onChange={(e) => onUpdateTracing({ opacity: Number(e.target.value) / 100 })}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span>Escala</span>
                    <span className="font-mono">{Math.round(tracing.scale * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={30}
                    max={250}
                    value={Math.round(tracing.scale * 100)}
                    onChange={(e) => onUpdateTracing({ scale: Number(e.target.value) / 100 })}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>Posición X</span>
                      <span className="font-mono">{tracing.offsetX}px</span>
                    </div>
                    <input
                      type="range"
                      min={-300}
                      max={300}
                      value={tracing.offsetX}
                      onChange={(e) => onUpdateTracing({ offsetX: Number(e.target.value) })}
                      className="w-full accent-blue-600"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>Posición Y</span>
                      <span className="font-mono">{tracing.offsetY}px</span>
                    </div>
                    <input
                      type="range"
                      min={-300}
                      max={300}
                      value={tracing.offsetY}
                      onChange={(e) => onUpdateTracing({ offsetY: Number(e.target.value) })}
                      className="w-full accent-blue-600"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-neutral-500 dark:text-neutral-400">
                Aún no has cargado ninguna imagen de referencia.
              </p>
            )}
          </div>
        )}

        {/* 4. COLOR THEORY & LIGHTING SIMULATOR */}
        {tab === 'color' && (
          <div className="space-y-4">
            {/* Interactive Lighting Sphere */}
            <div className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                  Simulador de luz y sombra
                </span>
                <span className="font-mono text-neutral-500">{lightAngle}°</span>
              </div>
              <div className="flex items-center gap-4">
                <div
                  className="w-24 h-24 rounded-full shrink-0 border border-neutral-300 dark:border-neutral-700"
                  style={{
                    background: `radial-gradient(circle at ${
                      50 + Math.cos((lightAngle * Math.PI) / 180) * 28
                    }% ${
                      50 + Math.sin((lightAngle * Math.PI) / 180) * 28
                    }%, #FFFFFF 0%, #60A5FA 28%, #1D4ED8 68%, #0F172A 100%)`,
                    boxShadow: `${-Math.cos((lightAngle * Math.PI) / 180) * 10}px ${
                      -Math.sin((lightAngle * Math.PI) / 180) * 10
                    }px 14px rgba(15, 23, 42, 0.35)`,
                  }}
                />
                <div className="flex-1 space-y-2">
                  <label htmlFor="light-angle-slider" className="block text-neutral-600 dark:text-neutral-300">
                    Dirección de la fuente de luz
                  </label>
                  <input
                    id="light-angle-slider"
                    type="range"
                    min={0}
                    max={360}
                    value={lightAngle}
                    onChange={(e) => setLightAngle(Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Observa cómo la sombra proyectada siempre apunta al lado opuesto de la luz.
                  </p>
                </div>
              </div>
            </div>

            {COLOR_THEORY_LESSONS.map((lesson) => (
              <div
                key={lesson.id}
                className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-2"
              >
                <div className="font-semibold text-sm text-neutral-900 dark:text-neutral-100">
                  {lesson.title}
                </div>
                <div className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                  {lesson.concept}
                </div>
                <p className="text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  {lesson.description}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {lesson.swatches.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => onPickColor(sw.hex)}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-neutral-300"
                        style={{ backgroundColor: sw.hex }}
                      />
                      <span>{sw.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 5. DAILY CHALLENGES */}
        {tab === 'challenges' && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 flex items-center justify-between">
              <div>
                <div className="font-semibold text-sm text-neutral-900 dark:text-neutral-100">
                  Progreso de retos diarios
                </div>
                <div className="text-neutral-500 dark:text-neutral-400">
                  Completados: {challengeProgress.completedIds.length} de {DAILY_CHALLENGES.length} · Racha:{' '}
                  {challengeProgress.streak} días
                </div>
              </div>
              <Sliders className="w-5 h-5 text-blue-600 shrink-0" />
            </div>

            <div className="space-y-2.5">
              {DAILY_CHALLENGES.map((ch) => {
                const done = challengeProgress.completedIds.includes(ch.id);
                return (
                  <div
                    key={ch.id}
                    className={`p-3 rounded-xl border transition-colors ${
                      done
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20'
                        : 'border-neutral-200 dark:border-neutral-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                          {ch.category} · {ch.minutes} min
                        </div>
                        <h4 className="font-semibold text-sm text-neutral-900 dark:text-neutral-100">
                          {ch.title}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleChallengeComplete(ch.id)}
                        aria-label={done ? `Desmarcar reto ${ch.title}` : `Completar reto ${ch.title}`}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 shrink-0 transition-colors ${
                          done
                            ? 'bg-emerald-600 text-white'
                            : 'border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{done ? 'Completado' : 'Completar'}</span>
                      </button>
                    </div>
                    <p className="mt-1.5 text-neutral-600 dark:text-neutral-300 leading-relaxed">
                      {ch.prompt}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
