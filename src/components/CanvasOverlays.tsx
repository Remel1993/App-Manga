import React from 'react';
import type {
  ExerciseId,
  GuideType,
  MannequinJoints,
  PerspectiveState,
  ProportionGuideType,
  SpeechItem,
  TracingConfig,
  TransformBoxInfo,
} from '../types/studio';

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
  exerciseId: ExerciseId;
  tracing: TracingConfig;
  showMannequin: boolean;
  mannequin: MannequinJoints;
  mannequinOpacity: number;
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
  exerciseId,
  tracing,
  showMannequin,
  mannequin,
  mannequinOpacity,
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
}) => {
  const startDrag = (
    e: React.PointerEvent,
    onMoveTotalDelta: (totalDxCanvas: number, totalDyCanvas: number) => void
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const target = e.currentTarget as Element;
    try {
      target.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore synthetic capture error
    }
    const startX = e.clientX;
    const startY = e.clientY;
    const rad = (-rotationDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    const handleMove = (ev: PointerEvent) => {
      const sx = (ev.clientX - startX) / zoom;
      const sy = (ev.clientY - startY) / zoom;
      const rx = sx * cos - sy * sin;
      const ry = sx * sin + sy * cos;
      const dx = flippedH ? -rx : rx;
      const dy = ry;
      onMoveTotalDelta(dx, dy);
    };
    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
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

  return (
    <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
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
        className="absolute inset-0 w-full h-full overflow-visible"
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

        {/* Straight Ruler */}
        {guideType === 'ruler' && (
          <g opacity={0.7}>
            {(() => {
              const rad = (perspective.rulerAngle * Math.PI) / 180;
              const cx = width / 2;
              const cy = height / 2;
              const len = Math.hypot(width, height);
              return (
                <line
                  x1={cx - Math.cos(rad) * len}
                  y1={cy - Math.sin(rad) * len}
                  x2={cx + Math.cos(rad) * len}
                  y2={cy + Math.sin(rad) * len}
                  stroke="#2563EB"
                  strokeWidth={2 / zoom}
                  strokeDasharray={`${8 / zoom} ${4 / zoom}`}
                />
              );
            })()}
          </g>
        )}

        {/* Symmetry Rulers */}
        {(guideType === 'symmetry-v' || guideType === 'symmetry-quad') && (
          <line
            x1={width / 2}
            y1={0}
            x2={width / 2}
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
            y1={height / 2}
            x2={width}
            y2={height / 2}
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
              const len = Math.hypot(width, height);
              return (
                <line
                  key={i}
                  x1={width / 2}
                  y1={height / 2}
                  x2={width / 2 + Math.cos(theta) * len}
                  y2={height / 2 + Math.sin(theta) * len}
                />
              );
            })}
            <circle cx={width / 2} cy={height / 2} r={5 / zoom} fill="#7C3AED" />
          </g>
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

        {/* Proportion Guides */}
        {proportionGuide !== 'none' && (
          <g opacity={proportionOpacity} stroke="#0EA5E9" fill="none" strokeWidth={1.6}>
            {proportionGuide === 'face-front' && (
              <g transform={`translate(${width * 0.5}, ${height * 0.45})`}>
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

            {proportionGuide === 'face-34' && (
              <g transform={`translate(${width * 0.5}, ${height * 0.45})`}>
                <circle cx={0} cy={-35} r={108} />
                <path d="M -30 -143 Q 45 -30 22 135" strokeDasharray="5 4" />
                <path d="M -108 -35 Q -90 65 -40 112 L 22 135 L 82 70 L 105 -20" />
                <path d="M -102 -15 Q 0 12 104 -18" strokeDasharray="4 4" />
                <path d="M -94 20 Q 10 38 96 14" />
                <ellipse cx={-12} cy={18} rx={19} ry={11} />
                <ellipse cx={58} cy={12} rx={16} ry={10} />
              </g>
            )}

            {proportionGuide === 'body-8heads' && (
              <g>
                {Array.from({ length: 9 }).map((_, idx) => {
                  const top = height * 0.08;
                  const step = (height * 0.84) / 8;
                  const y = top + idx * step;
                  return (
                    <g key={idx}>
                      <line
                        x1={width * 0.28}
                        y1={y}
                        x2={width * 0.72}
                        y2={y}
                        strokeDasharray={idx === 0 || idx === 8 ? undefined : '4 4'}
                      />
                      <text
                        x={width * 0.25}
                        y={y + 4}
                        fill="#0284C7"
                        stroke="none"
                        fontSize={12}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {idx}
                      </text>
                    </g>
                  );
                })}
                <line x1={width * 0.5} y1={height * 0.08} x2={width * 0.5} y2={height * 0.92} />
                <ellipse cx={width * 0.5} cy={height * 0.132} rx={28} ry={(height * 0.84) / 16} />
                <line x1={width * 0.39} y1={height * 0.24} x2={width * 0.61} y2={height * 0.24} strokeWidth={2.5} />
                <line x1={width * 0.43} y1={height * 0.5} x2={width * 0.57} y2={height * 0.5} strokeWidth={2.5} />
              </g>
            )}

            {proportionGuide === 'body-manga' && (
              <g>
                {Array.from({ length: 7 }).map((_, idx) => {
                  const top = height * 0.1;
                  const step = (height * 0.8) / 6.5;
                  const y = top + idx * step;
                  return (
                    <line
                      key={idx}
                      x1={width * 0.3}
                      y1={y}
                      x2={width * 0.7}
                      y2={y}
                      strokeDasharray="4 4"
                    />
                  );
                })}
                <line x1={width * 0.5} y1={height * 0.1} x2={width * 0.5} y2={height * 0.9} />
                <ellipse cx={width * 0.5} cy={height * 0.16} rx={34} ry={44} />
                <polygon
                  points={`${width * 0.41},${height * 0.27} ${width * 0.59},${height * 0.27} ${width * 0.55},${height * 0.44} ${width * 0.45},${height * 0.44}`}
                />
                <polygon
                  points={`${width * 0.44},${height * 0.45} ${width * 0.56},${height * 0.45} ${width * 0.57},${height * 0.53} ${width * 0.43},${height * 0.53}`}
                />
              </g>
            )}
          </g>
        )}

        {/* Guided Practice Exercises */}
        {exerciseId !== 'none' && (
          <g opacity={0.55} stroke="#059669" fill="none" strokeWidth={1.6}>
            {exerciseId === 'lines-curves' && (
              <g>
                {[0.2, 0.32, 0.44].map((ry, i) => (
                  <g key={i}>
                    <line
                      x1={width * 0.12}
                      y1={height * ry}
                      x2={width * 0.88}
                      y2={height * ry}
                      strokeDasharray="6 6"
                    />
                    <circle cx={width * 0.12} cy={height * ry} r={5} fill="#059669" />
                    <circle cx={width * 0.88} cy={height * ry} r={5} fill="#059669" />
                  </g>
                ))}
                <path
                  d={`M ${width * 0.12} ${height * 0.62} Q ${width * 0.3} ${height * 0.5} ${width * 0.5} ${height * 0.62} T ${width * 0.88} ${height * 0.62}`}
                  strokeDasharray="6 6"
                />
                <path
                  d={`M ${width * 0.12} ${height * 0.78} C ${width * 0.35} ${height * 0.65}, ${width * 0.65} ${height * 0.9}, ${width * 0.88} ${height * 0.75}`}
                  strokeDasharray="6 6"
                />
              </g>
            )}

            {exerciseId === 'shapes-3d' && (
              <g>
                <rect x={width * 0.14} y={height * 0.25} width={130} height={130} strokeDasharray="5 4" />
                <rect x={width * 0.19} y={height * 0.2} width={130} height={130} strokeDasharray="5 4" />
                <line x1={width * 0.14} y1={height * 0.25} x2={width * 0.19} y2={height * 0.2} strokeDasharray="5 4" />
                <line x1={width * 0.14 + 130} y1={height * 0.25} x2={width * 0.19 + 130} y2={height * 0.2} strokeDasharray="5 4" />
                <ellipse cx={width * 0.52} cy={height * 0.26} rx={65} ry={24} strokeDasharray="5 4" />
                <ellipse cx={width * 0.52} cy={height * 0.44} rx={65} ry={24} strokeDasharray="5 4" />
                <line x1={width * 0.52 - 65} y1={height * 0.26} x2={width * 0.52 - 65} y2={height * 0.44} strokeDasharray="5 4" />
                <line x1={width * 0.52 + 65} y1={height * 0.26} x2={width * 0.52 + 65} y2={height * 0.44} strokeDasharray="5 4" />
                <circle cx={width * 0.78} cy={height * 0.35} r={75} strokeDasharray="5 4" />
                <ellipse cx={width * 0.78} cy={height * 0.35} rx={75} ry={24} strokeDasharray="3 3" />
              </g>
            )}

            {exerciseId === 'light-sphere' && (
              <g>
                <circle cx={width * 0.5} cy={height * 0.48} r={140} strokeDasharray="6 4" />
                <ellipse cx={width * 0.56} cy={height * 0.67} rx={155} ry={34} strokeDasharray="4 4" />
                <line x1={width * 0.22} y1={height * 0.2} x2={width * 0.36} y2={height * 0.34} stroke="#D97706" strokeWidth={2.5} />
                <circle cx={width * 0.22} cy={height * 0.2} r={14} fill="#F59E0B" stroke="none" />
                <text x={width * 0.17} y={height * 0.16} fill="#D97706" stroke="none" fontSize={13}>
                  Luz principal
                </text>
              </g>
            )}

            {exerciseId === 'manga-expressions' && (
              <g>
                {[
                  { cx: width * 0.28, cy: height * 0.32, label: 'Alegría' },
                  { cx: width * 0.72, cy: height * 0.32, label: 'Enojo' },
                  { cx: width * 0.28, cy: height * 0.7, label: 'Sorpresa' },
                  { cx: width * 0.72, cy: height * 0.7, label: 'Tristeza' },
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
                opacity={0.75}
              />
            ))}
            <circle
              cx={mannequin.head.x}
              cy={mannequin.head.y}
              r={Math.max(18, Math.hypot(mannequin.neck.x - mannequin.head.x, mannequin.neck.y - mannequin.head.y) * 0.48)}
              fill="rgba(79, 70, 229, 0.14)"
              stroke="#4F46E5"
              strokeWidth={2 / zoom}
            />
            {!isDrawing &&
              (Object.keys(mannequin) as Array<keyof MannequinJoints>).map((jointKey) => {
                const pt = mannequin[jointKey];
                return (
                  <circle
                    key={jointKey}
                    cx={pt.x}
                    cy={pt.y}
                    r={7 / zoom}
                    fill="#FFFFFF"
                    stroke="#4F46E5"
                    strokeWidth={2.5 / zoom}
                    className="pointer-events-auto cursor-grab active:cursor-grabbing"
                    onPointerDown={(e) => {
                      const initJoint = { ...pt };
                      const baseMannequin = mannequin;
                      startDrag(e, (dx, dy) =>
                        onUpdateMannequin({
                          ...baseMannequin,
                          [jointKey]: {
                            x: initJoint.x + dx,
                            y: initJoint.y + dy,
                          },
                        })
                      );
                    }}
                  />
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

