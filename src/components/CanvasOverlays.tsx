import React, { useEffect, useRef } from 'react';
import type {
  ExerciseId,
  GuideType,
  MannequinJoints,
  OverlayGuideTransform,
  PerspectiveState,
  ProportionGuideType,
  SpeechItem,
  TracingConfig,
  TransformBoxInfo,
} from '../types/studio';
import { moveMannequinJoint } from '../utils/didacticData';

export type TransformHandleMode =
  | 'move'
  | 'scale-nw'
  | 'scale-ne'
  | 'scale-sw'
  | 'scale-se'
  | 'rotate';

interface CanvasOverlaysProps {
  width: number;
  height: number;
  guideType: GuideType;
  perspective: PerspectiveState;
  onUpdatePerspective: (next: PerspectiveState) => void;
  showPrintGuides: boolean;
  proportionGuide: ProportionGuideType;
  proportionOpacity: number;
  proportionTransform: OverlayGuideTransform;
  onUpdateProportionTransform: (next: OverlayGuideTransform) => void;
  exerciseId: ExerciseId;
  exerciseTransform: OverlayGuideTransform;
  onUpdateExerciseTransform: (next: OverlayGuideTransform) => void;
  tracing: TracingConfig;
  showMannequin: boolean;
  mannequin: MannequinJoints;
  mannequinOpacity: number;
  mannequinLocked: boolean;
  onUpdateMannequin: (next: MannequinJoints) => void;
  speechItems: SpeechItem[];
  selectedSpeechId: string | null;
  onSelectSpeech: (id: string | null) => void;
  onUpdateSpeech: (id: string, patch: Partial<SpeechItem>) => void;
  lassoPolygon: Array<{ x: number; y: number }>;
  zoom: number;
  rotationDeg: number;
  flippedH: boolean;
  isDrawing: boolean;
  transformBox?: TransformBoxInfo | null;
  onTransformHandleDown?: (mode: TransformHandleMode, e: React.PointerEvent) => void;
  cancelDragRef?: React.MutableRefObject<(() => void) | null>;
  canStartDrag?: (e: React.PointerEvent) => boolean;
  onOverlayDragActiveChange?: (active: boolean, pointerId?: number, pointerType?: string) => void;
}

const MANNEQUIN_BONES: Array<[keyof MannequinJoints, keyof MannequinJoints]> = [
  ['head', 'neck'],
  ['neck', 'pelvis'],
  ['neck', 'lShoulder'],
  ['lShoulder', 'lElbow'],
  ['lElbow', 'lHand'],
  ['neck', 'rShoulder'],
  ['rShoulder', 'rElbow'],
  ['rElbow', 'rHand'],
  ['pelvis', 'lHip'],
  ['lHip', 'lKnee'],
  ['lKnee', 'lFoot'],
  ['pelvis', 'rHip'],
  ['rHip', 'rKnee'],
  ['rKnee', 'rFoot'],
  ['lShoulder', 'rShoulder'],
  ['lHip', 'rHip'],
];

export const CanvasOverlays: React.FC<CanvasOverlaysProps> = ({
  width,
  height,
  guideType,
  perspective,
  onUpdatePerspective,
  showPrintGuides,
  proportionGuide,
  proportionOpacity,
  proportionTransform,
  onUpdateProportionTransform,
  exerciseId,
  exerciseTransform,
  onUpdateExerciseTransform,
  tracing,
  showMannequin,
  mannequin,
  mannequinOpacity,
  mannequinLocked,
  onUpdateMannequin,
  speechItems,
  selectedSpeechId,
  onSelectSpeech,
  onUpdateSpeech,
  lassoPolygon,
  zoom,
  rotationDeg,
  flippedH,
  isDrawing,
  transformBox,
  onTransformHandleDown,
  cancelDragRef,
  canStartDrag,
  onOverlayDragActiveChange,
}) => {
  const activeDragRef = useRef<{ pointerId: number; cleanup: () => void } | null>(null);

  useEffect(() => {
    if (cancelDragRef) {
      cancelDragRef.current = () => {
        activeDragRef.current?.cleanup();
      };
    }
    return () => {
      if (cancelDragRef) cancelDragRef.current = null;
      activeDragRef.current?.cleanup();
    };
  }, [cancelDragRef]);

  const startDrag = (
    e: React.PointerEvent,
    onMoveTotalDelta: (totalDxCanvas: number, totalDyCanvas: number) => void
  ) => {
    e.stopPropagation();
    e.preventDefault();
    if (e.pointerType === 'mouse' && e.button !== 0) {
      return;
    }
    if (activeDragRef.current !== null) {
      return;
    }
    if (canStartDrag && !canStartDrag(e)) {
      return;
    }

    const activePointerId = e.pointerId;
    const activePointerType = e.pointerType;
    const target = e.currentTarget as Element;
    try {
      target.setPointerCapture?.(activePointerId);
    } catch {
      // ignore synthetic capture error
    }
    const startX = e.clientX;
    const startY = e.clientY;
    const rad = (-rotationDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    let cleaned = false;
    const handleMove = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
      const sx = (ev.clientX - startX) / zoom;
      const sy = (ev.clientY - startY) / zoom;
      const rx = sx * cos - sy * sin;
      const ry = sx * sin + sy * cos;
      const dx = flippedH ? -rx : rx;
      const dy = ry;
      onMoveTotalDelta(dx, dy);
    };
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      try {
        if (target.hasPointerCapture?.(activePointerId)) {
          target.releasePointerCapture(activePointerId);
        }
      } catch {
        // ignore synthetic release error
      }
      if (activeDragRef.current?.pointerId === activePointerId) {
        activeDragRef.current = null;
        onOverlayDragActiveChange?.(false);
      }
    };
    const handleUp = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
      cleanup();
    };

    activeDragRef.current = { pointerId: activePointerId, cleanup };
    onOverlayDragActiveChange?.(true, activePointerId, activePointerType);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  const renderPerspectiveRays = (vp: { x: number; y: number }, color: string) => {
    const rays = [];
    const rayCount = 16;
    const maxLen = Math.hypot(width, height) * 1.5;
    for (let i = 0; i < rayCount; i++) {
      const angle = (i * Math.PI * 2) / rayCount;
      rays.push(
        <line
          key={`${color}-${i}`}
          x1={vp.x}
          y1={vp.y}
          x2={vp.x + Math.cos(angle) * maxLen}
          y2={vp.y + Math.sin(angle) * maxLen}
          stroke={color}
          strokeWidth={1 / zoom}
          strokeDasharray={`${5 / zoom} ${4 / zoom}`}
          opacity={0.5}
        />
      );
    }
    return rays;
  };

  const isPerspective =
    guideType === 'perspective1' ||
    guideType === 'perspective2' ||
    guideType === 'perspective3';

  const rulerCx = perspective.rulerOrigin?.x ?? width / 2;
  const rulerCy = perspective.rulerOrigin?.y ?? height / 2;
  const symCx = perspective.symmetryCenter?.x ?? width / 2;
  const symCy = perspective.symmetryCenter?.y ?? height / 2;

  const renderTransformableGuide = (
    tr: OverlayGuideTransform,
    onUpdate: (next: OverlayGuideTransform) => void,
    hw: number,
    hh: number,
    accentHex: string,
    children: React.ReactNode
  ) => {
    const safeScale = Math.max(0.2, tr.scale);
    const inv = 1 / Math.max(0.15, zoom * safeScale);
    const rotHandleY = -hh - 28 * inv;

    return (
      <g transform={`translate(${tr.x}, ${tr.y}) rotate(${tr.rotationDeg}) scale(${safeScale})`}>
        {children}

        {!isDrawing && !tr.locked && (
          <g>
            {/* Interactive Bounding Frame (drag anywhere inside to move) */}
            <rect
              x={-hw}
              y={-hh}
              width={hw * 2}
              height={hh * 2}
              fill="rgba(14, 165, 233, 0.03)"
              stroke={accentHex}
              strokeWidth={1.3 * inv}
              strokeDasharray={`${5 * inv} ${4 * inv}`}
              style={{ touchAction: 'none' }}
              className="pointer-events-auto touch-none cursor-move"
              onPointerDown={(e) => {
                const initX = tr.x;
                const initY = tr.y;
                const base = tr;
                startDrag(e, (dx, dy) =>
                  onUpdate({
                    ...base,
                    x: initX + dx,
                    y: initY + dy,
                  })
                );
              }}
            />

            {/* Center Move Handle */}
            <g
              style={{ touchAction: 'none' }}
              className="pointer-events-auto touch-none cursor-move"
              onPointerDown={(e) => {
                const initX = tr.x;
                const initY = tr.y;
                const base = tr;
                startDrag(e, (dx, dy) =>
                  onUpdate({
                    ...base,
                    x: initX + dx,
                    y: initY + dy,
                  })
                );
              }}
            >
              <circle cx={0} cy={0} r={18 * inv} fill="transparent" />
              <circle
                cx={0}
                cy={0}
                r={9.5 * inv}
                fill={accentHex}
                stroke="#FFFFFF"
                strokeWidth={2 * inv}
              />
              <line x1={-4.5 * inv} y1={0} x2={4.5 * inv} y2={0} stroke="#FFFFFF" strokeWidth={1.5 * inv} />
              <line x1={0} y1={-4.5 * inv} x2={0} y2={4.5 * inv} stroke="#FFFFFF" strokeWidth={1.5 * inv} />
            </g>

            {/* Top Rotation Handle */}
            <line
              x1={0}
              y1={-hh}
              x2={0}
              y2={rotHandleY}
              stroke={accentHex}
              strokeWidth={1.5 * inv}
            />
            <g
              style={{ touchAction: 'none' }}
              className="pointer-events-auto touch-none cursor-grab active:cursor-grabbing"
              onPointerDown={(e) => {
                const base = tr;
                const rad = (tr.rotationDeg * Math.PI) / 180;
                const rDist = rotHandleY * safeScale;
                const initDx = -rDist * Math.sin(rad);
                const initDy = rDist * Math.cos(rad);
                startDrag(e, (dx, dy) => {
                  const curX = initDx + dx;
                  const curY = initDy + dy;
                  let nextDeg = Math.round((Math.atan2(curY, curX) * 180) / Math.PI + 90);
                  while (nextDeg > 180) nextDeg -= 360;
                  while (nextDeg < -180) nextDeg += 360;
                  onUpdate({ ...base, rotationDeg: nextDeg });
                });
              }}
            >
              <circle cx={0} cy={rotHandleY} r={18 * inv} fill="transparent" />
              <circle
                cx={0}
                cy={rotHandleY}
                r={8 * inv}
                fill="#10B981"
                stroke="#FFFFFF"
                strokeWidth={2 * inv}
              />
            </g>

            {/* Bottom-Right Scale Handle */}
            <g
              style={{ touchAction: 'none' }}
              className="pointer-events-auto touch-none cursor-nwse-resize"
              onPointerDown={(e) => {
                const base = tr;
                const rad = (tr.rotationDeg * Math.PI) / 180;
                const cos = Math.cos(rad);
                const sin = Math.sin(rad);
                const initDx = (hw * cos - hh * sin) * safeScale;
                const initDy = (hw * sin + hh * cos) * safeScale;
                const baseDist = Math.max(20, Math.hypot(hw, hh));
                startDrag(e, (dx, dy) => {
                  const curDist = Math.hypot(initDx + dx, initDy + dy);
                  const nextScale = Math.max(
                    0.25,
                    Math.min(4.0, Number((curDist / baseDist).toFixed(3)))
                  );
                  onUpdate({ ...base, scale: nextScale });
                });
              }}
            >
              <rect
                x={hw - 15 * inv}
                y={hh - 15 * inv}
                width={30 * inv}
                height={30 * inv}
                fill="transparent"
              />
              <rect
                x={hw - 7.5 * inv}
                y={hh - 7.5 * inv}
                width={15 * inv}
                height={15 * inv}
                rx={3 * inv}
                fill="#FFFFFF"
                stroke={accentHex}
                strokeWidth={2 * inv}
              />
            </g>
          </g>
        )}
      </g>
    );
  };

  return (
    <div
      data-canvas-overlays="true"
      className="absolute inset-0 pointer-events-none select-none touch-none overflow-hidden"
    >
      {/* Tracing Reference Image */}
      {tracing.visible && tracing.imageDataUrl && (
        <img
          src={tracing.imageDataUrl}
          alt="Imagen de referencia para calco"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-contain pointer-events-none"
          style={{
            opacity: tracing.opacity,
            transform: `translate(${tracing.offsetX}px, ${tracing.offsetY}px) scale(${tracing.scale})`,
          }}
        />
      )}

      {/* Vector Guides SVG */}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="absolute inset-0 w-full h-full touch-none overflow-visible"
      >
        {/* Print Bleed & Safe Crop Guides */}
        {showPrintGuides && (
          <g stroke="#E11D48" fill="none" strokeWidth={1.2 / zoom} opacity={0.65}>
            {/* Outer cut / trim margin */}
            <rect x={24} y={24} width={width - 48} height={height - 48} strokeDasharray={`${6 / zoom} ${4 / zoom}`} />
            {/* Inner safe artwork frame */}
            <rect x={54} y={54} width={width - 108} height={height - 108} stroke="#0284C7" />
          </g>
        )}

        {/* Grid */}
        {guideType === 'grid' && (
          <g opacity={0.35}>
            <defs>
              <pattern
                id="studio-grid-pattern"
                width={perspective.gridSize}
                height={perspective.gridSize}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${perspective.gridSize} 0 L 0 0 0 ${perspective.gridSize}`}
                  fill="none"
                  stroke="#3B82F6"
                  strokeWidth={1 / zoom}
                />
              </pattern>
            </defs>
            <rect width={width} height={height} fill="url(#studio-grid-pattern)" />
          </g>
        )}

        {/* Straight Ruler (movable & rotatable) */}
        {guideType === 'ruler' && (
          <g opacity={0.78}>
            {(() => {
              const rad = (perspective.rulerAngle * Math.PI) / 180;
              const cos = Math.cos(rad);
              const sin = Math.sin(rad);
              const len = Math.hypot(width, height) * 1.5;
              const angleHandleX = rulerCx + cos * (110 / zoom);
              const angleHandleY = rulerCy + sin * (110 / zoom);
              return (
                <>
                  <line
                    x1={rulerCx - cos * len}
                    y1={rulerCy - sin * len}
                    x2={rulerCx + cos * len}
                    y2={rulerCy + sin * len}
                    stroke="#2563EB"
                    strokeWidth={2 / zoom}
                    strokeDasharray={`${8 / zoom} ${4 / zoom}`}
                  />
                  {!isDrawing && (
                    <g>
                      <circle
                        cx={rulerCx}
                        cy={rulerCy}
                        r={8.5 / zoom}
                        fill="#2563EB"
                        stroke="#FFFFFF"
                        strokeWidth={2 / zoom}
                        className="pointer-events-auto cursor-move"
                        onPointerDown={(e) => {
                          const initX = rulerCx;
                          const initY = rulerCy;
                          const baseP = perspective;
                          startDrag(e, (dx, dy) =>
                            onUpdatePerspective({
                              ...baseP,
                              rulerOrigin: { x: initX + dx, y: initY + dy },
                            })
                          );
                        }}
                      />
                      <circle
                        cx={angleHandleX}
                        cy={angleHandleY}
                        r={7 / zoom}
                        fill="#10B981"
                        stroke="#FFFFFF"
                        strokeWidth={2 / zoom}
                        className="pointer-events-auto cursor-grab active:cursor-grabbing"
                        onPointerDown={(e) => {
                          const baseP = perspective;
                          const initDx = cos * (110 / zoom);
                          const initDy = sin * (110 / zoom);
                          startDrag(e, (dx, dy) => {
                            const deg = Math.round(
                              (Math.atan2(initDy + dy, initDx + dx) * 180) / Math.PI
                            );
                            onUpdatePerspective({ ...baseP, rulerAngle: deg });
                          });
                        }}
                      />
                    </g>
                  )}
                </>
              );
            })()}
          </g>
        )}

        {/* Symmetry Rulers (movable center) */}
        {(guideType === 'symmetry-v' || guideType === 'symmetry-quad') && (
          <line
            x1={symCx}
            y1={0}
            x2={symCx}
            y2={height}
            stroke="#7C3AED"
            strokeWidth={1.8 / zoom}
            strokeDasharray={`${8 / zoom} ${4 / zoom}`}
            opacity={0.75}
          />
        )}
        {(guideType === 'symmetry-h' || guideType === 'symmetry-quad') && (
          <line
            x1={0}
            y1={symCy}
            x2={width}
            y2={symCy}
            stroke="#7C3AED"
            strokeWidth={1.8 / zoom}
            strokeDasharray={`${8 / zoom} ${4 / zoom}`}
            opacity={0.75}
          />
        )}
        {guideType === 'symmetry-radial' && (
          <g opacity={0.65} stroke="#7C3AED" strokeWidth={1.4 / zoom} strokeDasharray={`${6 / zoom} ${4 / zoom}`}>
            {Array.from({ length: perspective.radialAxes }).map((_, i) => {
              const theta = (i * 2 * Math.PI) / perspective.radialAxes;
              const len = Math.hypot(width, height) * 1.5;
              return (
                <line
                  key={i}
                  x1={symCx}
                  y1={symCy}
                  x2={symCx + Math.cos(theta) * len}
                  y2={symCy + Math.sin(theta) * len}
                />
              );
            })}
          </g>
        )}
        {(guideType === 'symmetry-v' ||
          guideType === 'symmetry-h' ||
          guideType === 'symmetry-quad' ||
          guideType === 'symmetry-radial') &&
          !isDrawing && (
            <circle
              cx={symCx}
              cy={symCy}
              r={8.5 / zoom}
              fill="#7C3AED"
              stroke="#FFFFFF"
              strokeWidth={2 / zoom}
              className="pointer-events-auto cursor-move"
              onPointerDown={(e) => {
                const initX = symCx;
                const initY = symCy;
                const baseP = perspective;
                startDrag(e, (dx, dy) =>
                  onUpdatePerspective({
                    ...baseP,
                    symmetryCenter: { x: initX + dx, y: initY + dy },
                  })
                );
              }}
            />
          )}

        {/* Perspective 1, 2 & 3 Points */}
        {isPerspective && (
          <g>
            <line
              x1={0}
              y1={perspective.vp1.y}
              x2={width}
              y2={guideType === 'perspective1' ? perspective.vp1.y : perspective.vp2.y}
              stroke="#0284C7"
              strokeWidth={1.5 / zoom}
              opacity={0.75}
            />
            {renderPerspectiveRays(perspective.vp1, '#2563EB')}
            {(guideType === 'perspective2' || guideType === 'perspective3') &&
              renderPerspectiveRays(perspective.vp2, '#DC2626')}
            {guideType === 'perspective3' &&
              renderPerspectiveRays(perspective.vp3, '#059669')}

            {!isDrawing && (
              <g className="pointer-events-auto cursor-move">
                <circle
                  cx={perspective.vp1.x}
                  cy={perspective.vp1.y}
                  r={9 / zoom}
                  fill="#2563EB"
                  stroke="#FFFFFF"
                  strokeWidth={2 / zoom}
                  onPointerDown={(e) => {
                    const initVp = { ...perspective.vp1 };
                    const baseP = perspective;
                    startDrag(e, (dx, dy) =>
                      onUpdatePerspective({
                        ...baseP,
                        vp1: { x: initVp.x + dx, y: initVp.y + dy },
                      })
                    );
                  }}
                />
                {(guideType === 'perspective2' || guideType === 'perspective3') && (
                  <circle
                    cx={perspective.vp2.x}
                    cy={perspective.vp2.y}
                    r={9 / zoom}
                    fill="#DC2626"
                    stroke="#FFFFFF"
                    strokeWidth={2 / zoom}
                    onPointerDown={(e) => {
                      const initVp = { ...perspective.vp2 };
                      const baseP = perspective;
                      startDrag(e, (dx, dy) =>
                        onUpdatePerspective({
                          ...baseP,
                          vp2: { x: initVp.x + dx, y: initVp.y + dy },
                        })
                      );
                    }}
                  />
                )}
                {guideType === 'perspective3' && (
                  <circle
                    cx={perspective.vp3.x}
                    cy={perspective.vp3.y}
                    r={9 / zoom}
                    fill="#059669"
                    stroke="#FFFFFF"
                    strokeWidth={2 / zoom}
                    onPointerDown={(e) => {
                      const initVp = { ...perspective.vp3 };
                      const baseP = perspective;
                      startDrag(e, (dx, dy) =>
                        onUpdatePerspective({
                          ...baseP,
                          vp3: { x: initVp.x + dx, y: initVp.y + dy },
                        })
                      );
                    }}
                  />
                )}
              </g>
            )}
          </g>
        )}

        {/* Proportion Guides (movable, scalable, rotatable & lockable) */}
        {proportionGuide !== 'none' && (
          <g opacity={proportionOpacity} stroke="#0EA5E9" fill="none" strokeWidth={1.6}>
            {proportionGuide === 'face-front' &&
              renderTransformableGuide(
                proportionTransform,
                onUpdateProportionTransform,
                140,
                170,
                '#0284C7',
                <g>
                  <circle cx={0} cy={-40} r={110} />
                  <path d="M -110 -40 L -95 75 L 0 135 L 95 75 L 110 -40" />
                  <line x1={0} y1={-165} x2={0} y2={150} strokeDasharray="5 4" />
                  <line x1={-125} y1={-40} x2={125} y2={-40} strokeDasharray="5 4" />
                  <line x1={-110} y1={5} x2={110} y2={5} />
                  <line x1={-75} y1={55} x2={75} y2={55} strokeDasharray="3 3" />
                  <line x1={-55} y1={90} x2={55} y2={90} strokeDasharray="3 3" />
                  <ellipse cx={-48} cy={5} rx={22} ry={12} />
                  <ellipse cx={48} cy={5} rx={22} ry={12} />
                </g>
              )}

            {proportionGuide === 'face-34' &&
              renderTransformableGuide(
                proportionTransform,
                onUpdateProportionTransform,
                130,
                155,
                '#0284C7',
                <g>
                  <circle cx={0} cy={-35} r={108} />
                  <path d="M -30 -143 Q 45 -30 22 135" strokeDasharray="5 4" />
                  <path d="M -108 -35 Q -90 65 -40 112 L 22 135 L 82 70 L 105 -20" />
                  <path d="M -102 -15 Q 0 12 104 -18" strokeDasharray="4 4" />
                  <path d="M -94 20 Q 10 38 96 14" />
                  <ellipse cx={-12} cy={18} rx={19} ry={11} />
                  <ellipse cx={58} cy={12} rx={16} ry={10} />
                </g>
              )}

            {proportionGuide === 'body-8heads' &&
              renderTransformableGuide(
                proportionTransform,
                onUpdateProportionTransform,
                210,
                500,
                '#0284C7',
                <g>
                  {Array.from({ length: 9 }).map((_, idx) => {
                    const top = -480;
                    const step = 120;
                    const y = top + idx * step;
                    return (
                      <g key={idx}>
                        <line
                          x1={-180}
                          y1={y}
                          x2={180}
                          y2={y}
                          strokeDasharray={idx === 0 || idx === 8 ? undefined : '4 4'}
                        />
                        <text
                          x={-202}
                          y={y + 4}
                          fill="#0284C7"
                          stroke="none"
                          fontSize={13}
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {idx}
                        </text>
                      </g>
                    );
                  })}
                  <line x1={0} y1={-480} x2={0} y2={480} />
                  <ellipse cx={0} cy={-420} rx={36} ry={60} />
                  <line x1={-105} y1={-300} x2={105} y2={-300} strokeWidth={2.5} />
                  <line x1={-70} y1={0} x2={70} y2={0} strokeWidth={2.5} />
                </g>
              )}

            {proportionGuide === 'body-manga' &&
              renderTransformableGuide(
                proportionTransform,
                onUpdateProportionTransform,
                190,
                450,
                '#0284C7',
                <g>
                  {Array.from({ length: 7 }).map((_, idx) => {
                    const top = -420;
                    const step = 130;
                    const y = top + idx * step;
                    return (
                      <line
                        key={idx}
                        x1={-165}
                        y1={y}
                        x2={165}
                        y2={y}
                        strokeDasharray="4 4"
                      />
                    );
                  })}
                  <line x1={0} y1={-420} x2={0} y2={420} />
                  <ellipse cx={0} cy={-355} rx={42} ry={56} />
                  <polygon points="-85,-225 85,-225 48,-40 -48,-40" />
                  <polygon points="-55,-25 55,-25 65,65 -65,65" />
                </g>
              )}
          </g>
        )}

        {/* Guided Practice Exercises (movable, scalable, rotatable & lockable) */}
        {exerciseId !== 'none' && (
          <g opacity={0.62} stroke="#059669" fill="none" strokeWidth={1.8}>
            {exerciseId === 'lines-curves' &&
              renderTransformableGuide(
                exerciseTransform,
                onUpdateExerciseTransform,
                340,
                250,
                '#059669',
                <g>
                  {[-180, -100, -20].map((yy, i) => (
                    <g key={i}>
                      <line x1={-310} y1={yy} x2={310} y2={yy} strokeDasharray="6 6" />
                      <circle cx={-310} cy={yy} r={5} fill="#059669" />
                      <circle cx={310} cy={yy} r={5} fill="#059669" />
                    </g>
                  ))}
                  <path d="M -310 90 Q -150 -10 0 90 T 310 90" strokeDasharray="6 6" />
                  <path d="M -310 195 C -120 105, 120 265, 310 180" strokeDasharray="6 6" />
                </g>
              )}

            {exerciseId === 'shapes-3d' &&
              renderTransformableGuide(
                exerciseTransform,
                onUpdateExerciseTransform,
                340,
                160,
                '#059669',
                <g>
                  <rect x={-310} y={-55} width={130} height={130} strokeDasharray="5 4" />
                  <rect x={-265} y={-100} width={130} height={130} strokeDasharray="5 4" />
                  <line x1={-310} y1={-55} x2={-265} y2={-100} strokeDasharray="5 4" />
                  <line x1={-180} y1={-55} x2={-135} y2={-100} strokeDasharray="5 4" />
                  <ellipse cx={-5} cy={-55} rx={65} ry={24} strokeDasharray="5 4" />
                  <ellipse cx={-5} cy={80} rx={65} ry={24} strokeDasharray="5 4" />
                  <line x1={-70} y1={-55} x2={-70} y2={80} strokeDasharray="5 4" />
                  <line x1={60} y1={-55} x2={60} y2={80} strokeDasharray="5 4" />
                  <circle cx={215} cy={0} r={80} strokeDasharray="5 4" />
                  <ellipse cx={215} cy={0} rx={80} ry={26} strokeDasharray="3 3" />
                </g>
              )}

            {exerciseId === 'light-sphere' &&
              renderTransformableGuide(
                exerciseTransform,
                onUpdateExerciseTransform,
                250,
                235,
                '#059669',
                <g>
                  <circle cx={10} cy={15} r={140} strokeDasharray="6 4" />
                  <ellipse cx={50} cy={175} rx={155} ry={34} strokeDasharray="4 4" />
                  <line x1={-190} y1={-155} x2={-90} y2={-75} stroke="#D97706" strokeWidth={2.5} />
                  <circle cx={-190} cy={-155} r={14} fill="#F59E0B" stroke="none" />
                  <text x={-230} y={-185} fill="#D97706" stroke="none" fontSize={14}>
                    Luz principal
                  </text>
                </g>
              )}

            {exerciseId === 'manga-expressions' &&
              renderTransformableGuide(
                exerciseTransform,
                onUpdateExerciseTransform,
                275,
                265,
                '#059669',
                <g>
                  {[
                    { cx: -145, cy: -135, label: 'Alegría' },
                    { cx: 145, cy: -135, label: 'Enojo' },
                    { cx: -145, cy: 115, label: 'Sorpresa' },
                    { cx: 145, cy: 115, label: 'Tristeza' },
                  ].map((cell) => (
                    <g key={cell.label}>
                      <circle cx={cell.cx} cy={cell.cy} r={85} strokeDasharray="5 4" />
                      <line x1={cell.cx - 85} y1={cell.cy + 10} x2={cell.cx + 85} y2={cell.cy + 10} strokeDasharray="3 3" />
                      <line x1={cell.cx} y1={cell.cy - 85} x2={cell.cx} y2={cell.cy + 95} strokeDasharray="3 3" />
                      <text x={cell.cx - 28} y={cell.cy + 115} fill="#059669" stroke="none" fontSize={13}>
                        {cell.label}
                      </text>
                    </g>
                  ))}
                </g>
              )}
          </g>
        )}

        {/* 2D Posable Mannequin */}
        {showMannequin && (
          <g opacity={mannequinOpacity}>
            {/* Anatomical Ribcage & Pelvis guides (drag torso/pelvis to translate whole mannequin) */}
            <polygon
              points={`${mannequin.lShoulder.x},${mannequin.lShoulder.y} ${mannequin.rShoulder.x},${mannequin.rShoulder.y} ${(mannequin.rHip.x + mannequin.pelvis.x) / 2},${(mannequin.rHip.y + mannequin.neck.y) / 2} ${(mannequin.lHip.x + mannequin.pelvis.x) / 2},${(mannequin.lHip.y + mannequin.neck.y) / 2}`}
              fill="rgba(79, 70, 229, 0.08)"
              stroke="#4F46E5"
              strokeWidth={1.5 / zoom}
              strokeLinejoin="round"
              style={!isDrawing && !mannequinLocked ? { touchAction: 'none' } : undefined}
              className={!isDrawing && !mannequinLocked ? 'pointer-events-auto touch-none cursor-move' : undefined}
              onPointerDown={
                !isDrawing && !mannequinLocked
                  ? (e) => {
                      const initPelvis = { ...mannequin.pelvis };
                      const baseMannequin = mannequin;
                      startDrag(e, (dx, dy) =>
                        onUpdateMannequin(
                          moveMannequinJoint(baseMannequin, 'pelvis', {
                            x: initPelvis.x + dx,
                            y: initPelvis.y + dy,
                          })
                        )
                      );
                    }
                  : undefined
              }
            />
            <polygon
              points={`${mannequin.lHip.x},${mannequin.lHip.y} ${mannequin.rHip.x},${mannequin.rHip.y} ${mannequin.pelvis.x},${mannequin.pelvis.y + 8}`}
              fill="rgba(79, 70, 229, 0.12)"
              stroke="#4F46E5"
              strokeWidth={1.5 / zoom}
              strokeLinejoin="round"
              style={!isDrawing && !mannequinLocked ? { touchAction: 'none' } : undefined}
              className={!isDrawing && !mannequinLocked ? 'pointer-events-auto touch-none cursor-move' : undefined}
              onPointerDown={
                !isDrawing && !mannequinLocked
                  ? (e) => {
                      const initPelvis = { ...mannequin.pelvis };
                      const baseMannequin = mannequin;
                      startDrag(e, (dx, dy) =>
                        onUpdateMannequin(
                          moveMannequinJoint(baseMannequin, 'pelvis', {
                            x: initPelvis.x + dx,
                            y: initPelvis.y + dy,
                          })
                        )
                      );
                    }
                  : undefined
              }
            />
            {MANNEQUIN_BONES.map(([a, b]) => (
              <line
                key={`${a}-${b}`}
                x1={mannequin[a].x}
                y1={mannequin[a].y}
                x2={mannequin[b].x}
                y2={mannequin[b].y}
                stroke="#4F46E5"
                strokeWidth={Math.max(4, 5 / zoom)}
                strokeLinecap="round"
                opacity={0.78}
              />
            ))}
            {(() => {
              const headRadius = Math.max(
                18,
                Math.hypot(mannequin.neck.x - mannequin.head.x, mannequin.neck.y - mannequin.head.y) * 0.48
              );
              return (
                <g>
                  <circle
                    cx={mannequin.head.x}
                    cy={mannequin.head.y}
                    r={headRadius}
                    fill="rgba(79, 70, 229, 0.14)"
                    stroke="#4F46E5"
                    strokeWidth={2 / zoom}
                    style={!isDrawing && !mannequinLocked ? { touchAction: 'none' } : undefined}
                    className={!isDrawing && !mannequinLocked ? 'pointer-events-auto touch-none cursor-move' : undefined}
                    onPointerDown={
                      !isDrawing && !mannequinLocked
                        ? (e) => {
                            const initPelvis = { ...mannequin.pelvis };
                            const baseMannequin = mannequin;
                            startDrag(e, (dx, dy) =>
                              onUpdateMannequin(
                                moveMannequinJoint(baseMannequin, 'pelvis', {
                                  x: initPelvis.x + dx,
                                  y: initPelvis.y + dy,
                                })
                              )
                            );
                          }
                        : undefined
                    }
                  />
                  <line
                    x1={mannequin.head.x - headRadius * 0.75}
                    y1={mannequin.head.y + headRadius * 0.1}
                    x2={mannequin.head.x + headRadius * 0.75}
                    y2={mannequin.head.y + headRadius * 0.1}
                    stroke="#4F46E5"
                    strokeWidth={1.2 / zoom}
                    strokeDasharray={`${3 / zoom} ${3 / zoom}`}
                    opacity={0.65}
                  />
                </g>
              );
            })()}
            {!isDrawing &&
              !mannequinLocked &&
              (Object.keys(mannequin) as Array<keyof MannequinJoints>).map((jointKey) => {
                const pt = mannequin[jointKey];
                const isPelvis = jointKey === 'pelvis';
                const hitRadius = (isPelvis ? 18 : jointKey === 'head' ? 12 : 15) / zoom;
                return (
                  <g
                    key={jointKey}
                    style={{ touchAction: 'none' }}
                    className="pointer-events-auto touch-none cursor-grab active:cursor-grabbing"
                    onPointerDown={(e) => {
                      const initJoint = { ...pt };
                      const baseMannequin = mannequin;
                      startDrag(e, (dx, dy) =>
                        onUpdateMannequin(
                          moveMannequinJoint(baseMannequin, jointKey, {
                            x: initJoint.x + dx,
                            y: initJoint.y + dy,
                          })
                        )
                      );
                    }}
                  >
                    <circle cx={pt.x} cy={pt.y} r={hitRadius} fill="transparent" />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={(isPelvis ? 9 : 6.5) / zoom}
                      fill={isPelvis ? '#4F46E5' : '#FFFFFF'}
                      stroke={isPelvis ? '#FFFFFF' : '#4F46E5'}
                      strokeWidth={2.2 / zoom}
                    />
                  </g>
                );
              })}
          </g>
        )}

        {/* Speech Bubble Articulated Tails */}
        {speechItems.map((item) => {
          if (item.kind !== 'bubble' || item.style === 'caption') return null;
          const tx = item.x + (item.tailX ?? 20);
          const ty = item.y + (item.tailY ?? item.height / 2 + 34);
          const isSelected = item.id === selectedSpeechId;

          return (
            <g key={`tail-${item.id}`}>
              {item.style === 'thought' ? (
                <g fill={item.bgColor} stroke="#111827" strokeWidth={2}>
                  <circle cx={(item.x + tx) / 2} cy={(item.y + item.height / 3 + ty) / 2} r={7} />
                  <circle cx={tx} cy={ty} r={4.5} />
                </g>
              ) : (
                <polygon
                  points={`${item.x - 12},${item.y + item.height * 0.25} ${item.x + 12},${item.y + item.height * 0.25} ${tx},${ty}`}
                  fill={item.bgColor}
                  stroke="#111827"
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
              )}
              {isSelected && !isDrawing && (
                <circle
                  cx={tx}
                  cy={ty}
                  r={7 / zoom}
                  fill="#2563EB"
                  stroke="#FFFFFF"
                  strokeWidth={2 / zoom}
                  className="pointer-events-auto cursor-move"
                  onPointerDown={(e) => {
                    const initTailX = item.tailX ?? 20;
                    const initTailY = item.tailY ?? item.height / 2 + 34;
                    startDrag(e, (dx, dy) =>
                      onUpdateSpeech(item.id, {
                        tailX: initTailX + dx,
                        tailY: initTailY + dy,
                      })
                    );
                  }}
                />
              )}
            </g>
          );
        })}

        {/* Lasso Selection Polygon */}
        {lassoPolygon.length > 2 && (
          <polygon
            points={lassoPolygon.map((p) => `${p.x},${p.y}`).join(' ')}
            fill="rgba(37, 99, 235, 0.08)"
            stroke="#2563EB"
            strokeWidth={1.8 / zoom}
            strokeDasharray={`${6 / zoom} ${4 / zoom}`}
          />
        )}
      </svg>

      {/* Floating Transform Bounding Box */}
      {transformBox && (
        <div
          style={{
            left: transformBox.cx,
            top: transformBox.cy,
            width: Math.max(16, transformBox.width * transformBox.scaleX),
            height: Math.max(16, transformBox.height * transformBox.scaleY),
            transform: `translate(-50%, -50%) rotate(${transformBox.angleDeg}deg)`,
          }}
          className="absolute pointer-events-auto cursor-move border-2 border-dashed border-blue-600 bg-blue-500/5"
          onPointerDown={(e) => {
            e.stopPropagation();
            onTransformHandleDown?.('move', e);
          }}
        >
          {/* Rotation Handle */}
          <div
            style={{
              left: '50%',
              top: -26 / zoom,
              width: 14 / zoom,
              height: 14 / zoom,
              borderWidth: 2 / zoom,
              transform: 'translate(-50%, -50%)',
            }}
            title="Rotar selección"
            className="absolute rounded-full bg-emerald-500 border-white shadow cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              e.stopPropagation();
              onTransformHandleDown?.('rotate', e);
            }}
          />
          <div
            style={{
              left: '50%',
              top: -19 / zoom,
              width: 1.5 / zoom,
              height: 19 / zoom,
              transform: 'translateX(-50%)',
            }}
            className="absolute bg-blue-600 pointer-events-none"
          />

          {/* Four Corner Scale Handles */}
          {(
            [
              { mode: 'scale-nw', pos: { left: 0, top: 0 }, cursor: 'nwse-resize' },
              { mode: 'scale-ne', pos: { left: '100%', top: 0 }, cursor: 'nesw-resize' },
              { mode: 'scale-sw', pos: { left: 0, top: '100%' }, cursor: 'nesw-resize' },
              { mode: 'scale-se', pos: { left: '100%', top: '100%' }, cursor: 'nwse-resize' },
            ] as Array<{ mode: TransformHandleMode; pos: React.CSSProperties; cursor: string }>
          ).map((h) => (
            <div
              key={h.mode}
              style={{
                ...h.pos,
                width: 12 / zoom,
                height: 12 / zoom,
                borderWidth: 2 / zoom,
                transform: 'translate(-50%, -50%)',
                cursor: h.cursor,
              }}
              className="absolute rounded-sm bg-white border-blue-600 shadow"
              onPointerDown={(e) => {
                e.stopPropagation();
                onTransformHandleDown?.(h.mode, e);
              }}
            />
          ))}
        </div>
      )}

      {/* Editable Manga Speech Bubbles & Onomatopoeias */}
      {speechItems.map((item) => {
        const isSelected = item.id === selectedSpeechId;
        const isShout = item.style === 'shout';
        const isThought = item.style === 'thought';
        const isCaption = item.style === 'caption';

        return (
          <div
            key={item.id}
            style={{
              left: item.x,
              top: item.y,
              width: item.width,
              minHeight: item.height,
              height: item.height,
              transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
            }}
            className={`absolute ${isDrawing ? 'pointer-events-none' : 'pointer-events-auto'} group`}
            onPointerDown={(e) => {
              onSelectSpeech(item.id);
              const initX = item.x;
              const initY = item.y;
              startDrag(e, (dx, dy) =>
                onUpdateSpeech(item.id, { x: initX + dx, y: initY + dy })
              );
            }}
          >
            {item.kind === 'bubble' ? (
              <div
                className={`w-full h-full flex items-center justify-center p-3 text-center leading-tight font-semibold cursor-move transition-shadow ${
                  isCaption
                    ? 'border-2 border-neutral-900 rounded-sm'
                    : isThought
                    ? 'border-2 border-dashed border-neutral-900 rounded-full'
                    : isShout
                    ? 'border-[3px] border-neutral-900 rounded-xl shadow-[3px_3px_0_#111827]'
                    : 'border-2 border-neutral-900 rounded-[999px]'
                } ${isSelected ? 'ring-2 ring-blue-500 ring-offset-1' : ''}`}
                style={{
                  backgroundColor: item.bgColor,
                  color: item.color,
                  fontSize: item.fontSize,
                }}
              >
                <span
                  className="break-words w-full whitespace-pre-wrap"
                  style={
                    item.vertical
                      ? { writingMode: 'vertical-rl', textOrientation: 'upright', margin: '0 auto' }
                      : undefined
                  }
                >
                  {item.text}
                </span>
              </div>
            ) : (
              <div
                className={`w-full h-full flex items-center justify-center text-center font-display font-extrabold tracking-tight cursor-move select-none whitespace-pre-wrap ${
                  isSelected ? 'ring-2 ring-blue-500 rounded-md' : ''
                }`}
                style={{
                  color: item.color,
                  fontSize: item.fontSize,
                  WebkitTextStroke: '1.5px #FFFFFF',
                  textShadow: '2px 2px 0px rgba(0,0,0,0.85)',
                  ...(item.vertical
                    ? { writingMode: 'vertical-rl', textOrientation: 'upright' }
                    : undefined),
                }}
              >
                {item.text}
              </div>
            )}

            {/* Corner Resize Handle */}
            {isSelected && !isDrawing && (
              <div
                title="Redimensionar globo"
                style={{
                  width: 13 / zoom,
                  height: 13 / zoom,
                  borderWidth: 2 / zoom,
                  right: -6 / zoom,
                  bottom: -6 / zoom,
                }}
                className="absolute rounded-sm bg-blue-600 border-white shadow cursor-nwse-resize pointer-events-auto"
                onPointerDown={(e) => {
                  const initW = item.width;
                  const initH = item.height;
                  const rad = (-item.rotation * Math.PI) / 180;
                  const c = Math.cos(rad);
                  const s = Math.sin(rad);
                  startDrag(e, (dx, dy) => {
                    const localDx = dx * c - dy * s;
                    const localDy = dx * s + dy * c;
                    onUpdateSpeech(item.id, {
                      width: Math.max(80, Math.min(640, Math.round(initW + localDx * 2))),
                      height: Math.max(44, Math.min(480, Math.round(initH + localDy * 2))),
                    });
                  });
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};

