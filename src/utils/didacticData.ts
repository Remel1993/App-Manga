import type {
  ExerciseId,
  MannequinJoints,
  ProportionGuideType,
} from '../types/studio';

export interface TutorialStep {
  title: string;
  instruction: string;
  tip: string;
  recommendedTool: string;
  guideOverlay?: ProportionGuideType;
  exerciseOverlay?: ExerciseId;
}

export interface InteractiveTutorial {
  id: string;
  title: string;
  level: 'Principiante' | 'Intermedio';
  duration: string;
  summary: string;
  steps: TutorialStep[];
}

export interface ColorTheoryLesson {
  id: string;
  title: string;
  concept: string;
  description: string;
  swatches: Array<{ name: string; hex: string }>;
}

export interface DailyChallenge {
  id: string;
  title: string;
  prompt: string;
  minutes: number;
  category: string;
}

export const INTERACTIVE_TUTORIALS: InteractiveTutorial[] = [
  {
    id: 'tut-warmup',
    title: 'Control del trazo y presión',
    level: 'Principiante',
    duration: '5 min',
    summary: 'Domina la estabilidad de la mano, trazos firmes de un solo movimiento y variación de grosor.',
    steps: [
      {
        title: '1. Trazos rectos de hombro a muñeca',
        instruction: 'Activa la plantilla de trazos y dibuja líneas rápidas conectando los puntos sin repasar dos veces.',
        tip: 'Usa el suavizado al 35% si dibujas con ratón o pantalla táctil.',
        recommendedTool: 'Lápiz',
        exerciseOverlay: 'lines-curves',
      },
      {
        title: '2. Curvas fluidas en S y C',
        instruction: 'Traza arcos continuos girando el lienzo si necesitas un ángulo más cómodo para tu muñeca.',
        tip: 'Mantén una velocidad constante en todo el recorrido.',
        recommendedTool: 'Pincel',
        exerciseOverlay: 'lines-curves',
      },
      {
        title: '3. Presión dinámica con plumilla',
        instruction: 'Cambia a G-Pen y alterna presión suave al iniciar, fuerte en el centro y suave al salir.',
        tip: 'Esta modulación da vida y volumen al entintado manga.',
        recommendedTool: 'G-Pen',
        exerciseOverlay: 'none',
      },
    ],
  },
  {
    id: 'tut-manga-head',
    title: 'Construcción de rostro Manga (Loomis)',
    level: 'Principiante',
    duration: '10 min',
    summary: 'Aprende a ubicar ojos, nariz, boca y mandíbula usando ejes proporcionales.',
    steps: [
      {
        title: '1. Esfera base y cruz central',
        instruction: 'Activa la guía de rostro frontal. Crea una capa llamada "Boceto" y traza el círculo craneal.',
        tip: 'Usa un lápiz azul claro o gris suave al 50% de opacidad para abocetar.',
        recommendedTool: 'Lápiz',
        guideOverlay: 'face-front',
      },
      {
        title: '2. Mandíbula y línea de ojos',
        instruction: 'Desciende las líneas laterales hacia el mentón siguiendo el eje de simetría vertical.',
        tip: 'En estilo manga los ojos se sitúan ligeramente por debajo de la mitad del rostro.',
        recommendedTool: 'Lápiz',
        guideOverlay: 'face-front',
      },
      {
        title: '3. Entintado final en nueva capa',
        instruction: 'Agrega una capa superior llamada "Tinta", selecciona G-Pen en negro puro y entinta el contorno limpio.',
        tip: 'Oculta la capa de boceto cuando termines para ver tu línea limpia.',
        recommendedTool: 'G-Pen',
        guideOverlay: 'face-front',
      },
    ],
  },
  {
    id: 'tut-ink-tones',
    title: 'Entintado, tramas y acción Manga',
    level: 'Intermedio',
    duration: '12 min',
    summary: 'Estructura una página con viñetas, añade tramas de puntos y globos de diálogo.',
    steps: [
      {
        title: '1. Crea la estructura de viñetas',
        instruction: 'Cambia al Modo Manga, elige un diseño de viñetas dinámicas y dibuja el personaje dentro del cuadro.',
        tip: 'Deja siempre un margen blanco limpio entre viñetas (calle).',
        recommendedTool: 'G-Pen',
      },
      {
        title: '2. Sombras con trama (Screentone)',
        instruction: 'Usa la herramienta Trama en una capa inferior con modo Multiplicar para sombrear ropa y fondo.',
        tip: 'Combina tramas de puntos para sombras suaves y líneas para textura.',
        recommendedTool: 'Trama',
      },
      {
        title: '3. Líneas de enfoque y globo',
        instruction: 'Coloca líneas de enfoque alrededor del punto de acción y añade un globo de texto con onomatopeya.',
        tip: 'Mantén el texto centrado y legible dentro del globo.',
        recommendedTool: 'Globo',
      },
    ],
  },
];

export const COLOR_THEORY_LESSONS: ColorTheoryLesson[] = [
  {
    id: 'harmony-comp',
    title: 'Colores Complementarios',
    concept: 'Contraste máximo (180° en el círculo cromático)',
    description:
      'Los pares opuestos generan vibración visual y dirigen la mirada al punto focal. Úsalos con proporción 70% color dominante y 30% acento.',
    swatches: [
      { name: 'Azul Cobalto', hex: '#1D4ED8' },
      { name: 'Naranja Ámbar', hex: '#EA580C' },
      { name: 'Teal Profundo', hex: '#0F766E' },
      { name: 'Coral Vivo', hex: '#E11D48' },
    ],
  },
  {
    id: 'harmony-analog',
    title: 'Paleta Análoga y Temperatura',
    concept: 'Armonía serena (colores vecinos)',
    description:
      'Compartir un matiz común unifica escenas enteras. Combina luces cálidas con sombras frías para dar profundidad atmosférica.',
    swatches: [
      { name: 'Índigo Noche', hex: '#312E81' },
      { name: 'Azul Acero', hex: '#2563EB' },
      { name: 'Cian Hielo', hex: '#0891B2' },
      { name: 'Luz Solar', hex: '#F59E0B' },
    ],
  },
  {
    id: 'lighting-zones',
    title: 'Anatomía de Luz y Sombra',
    concept: '5 zonas de volumen sobre la forma',
    description:
      '1) Brillo especular · 2) Luz directa · 3) Medio tono · 4) Sombra propia (núcleo) · 5) Luz reflejada del entorno + sombra proyectada.',
    swatches: [
      { name: 'Brillo', hex: '#F8FAFC' },
      { name: 'Luz Directa', hex: '#93C5FD' },
      { name: 'Medio Tono', hex: '#3B82F6' },
      { name: 'Núcleo Sombra', hex: '#1E3A8A' },
      { name: 'Luz Reflejada', hex: '#60A5FA' },
    ],
  },
];

export const DAILY_CHALLENGES: DailyChallenge[] = [
  {
    id: 'ch-1',
    title: 'Expresión de sorpresa extrema',
    prompt: 'Dibuja un rostro en primer plano con ojos bien abiertos, líneas de enfoque y una onomatopeya de impacto.',
    minutes: 15,
    category: 'Manga',
  },
  {
    id: 'ch-2',
    title: 'Estudio de esfera con 5 valores',
    prompt: 'Ilumina una esfera desde arriba a la izquierda marcando brillo, medio tono, sombra propia, luz reflejada y sombra en el suelo.',
    minutes: 10,
    category: 'Luz y Sombra',
  },
  {
    id: 'ch-3',
    title: 'Pose de salto dinámico',
    prompt: 'Posiciona el maniquí 2D en el aire y dibuja encima un personaje con capa o chaqueta en movimiento.',
    minutes: 20,
    category: 'Anatomía',
  },
  {
    id: 'ch-4',
    title: 'Escena urbana en 1 punto de fuga',
    prompt: 'Activa la perspectiva de 1 punto y traza un callejón japonés con postes, carteles y tramas de atardecer.',
    minutes: 25,
    category: 'Perspectiva',
  },
  {
    id: 'ch-5',
    title: 'Tira cómica de 4 viñetas (4-Koma)',
    prompt: 'Genera una plantilla 4-Koma y narra una historia breve de humor visual con globos de diálogo.',
    minutes: 20,
    category: 'Narrativa',
  },
];

export const MANNEQUIN_POSES: Record<string, { label: string; joints: MannequinJoints }> = {
  standing: {
    label: 'De pie (base)',
    joints: {
      head: { x: 0.5, y: 0.16 },
      neck: { x: 0.5, y: 0.24 },
      pelvis: { x: 0.5, y: 0.48 },
      lShoulder: { x: 0.41, y: 0.27 },
      lElbow: { x: 0.37, y: 0.4 },
      lHand: { x: 0.36, y: 0.53 },
      rShoulder: { x: 0.59, y: 0.27 },
      rElbow: { x: 0.63, y: 0.4 },
      rHand: { x: 0.64, y: 0.53 },
      lHip: { x: 0.44, y: 0.49 },
      lKnee: { x: 0.43, y: 0.68 },
      lFoot: { x: 0.42, y: 0.87 },
      rHip: { x: 0.56, y: 0.49 },
      rKnee: { x: 0.57, y: 0.68 },
      rFoot: { x: 0.58, y: 0.87 },
    },
  },
  running: {
    label: 'Corriendo',
    joints: {
      head: { x: 0.55, y: 0.19 },
      neck: { x: 0.52, y: 0.27 },
      pelvis: { x: 0.46, y: 0.5 },
      lShoulder: { x: 0.46, y: 0.29 },
      lElbow: { x: 0.36, y: 0.36 },
      lHand: { x: 0.32, y: 0.26 },
      rShoulder: { x: 0.57, y: 0.3 },
      rElbow: { x: 0.65, y: 0.4 },
      rHand: { x: 0.72, y: 0.33 },
      lHip: { x: 0.43, y: 0.51 },
      lKnee: { x: 0.58, y: 0.62 },
      lFoot: { x: 0.65, y: 0.79 },
      rHip: { x: 0.48, y: 0.52 },
      rKnee: { x: 0.34, y: 0.66 },
      rFoot: { x: 0.24, y: 0.81 },
    },
  },
  jump: {
    label: 'Salto de acción',
    joints: {
      head: { x: 0.52, y: 0.15 },
      neck: { x: 0.5, y: 0.23 },
      pelvis: { x: 0.48, y: 0.46 },
      lShoulder: { x: 0.42, y: 0.25 },
      lElbow: { x: 0.31, y: 0.19 },
      lHand: { x: 0.24, y: 0.11 },
      rShoulder: { x: 0.58, y: 0.25 },
      rElbow: { x: 0.68, y: 0.33 },
      rHand: { x: 0.76, y: 0.26 },
      lHip: { x: 0.43, y: 0.47 },
      lKnee: { x: 0.34, y: 0.58 },
      lFoot: { x: 0.41, y: 0.73 },
      rHip: { x: 0.54, y: 0.47 },
      rKnee: { x: 0.63, y: 0.63 },
      rFoot: { x: 0.57, y: 0.8 },
    },
  },
  guard: {
    label: 'Guardia de combate',
    joints: {
      head: { x: 0.47, y: 0.19 },
      neck: { x: 0.48, y: 0.27 },
      pelvis: { x: 0.5, y: 0.51 },
      lShoulder: { x: 0.4, y: 0.29 },
      lElbow: { x: 0.33, y: 0.41 },
      lHand: { x: 0.41, y: 0.31 },
      rShoulder: { x: 0.57, y: 0.29 },
      rElbow: { x: 0.62, y: 0.41 },
      rHand: { x: 0.55, y: 0.28 },
      lHip: { x: 0.43, y: 0.52 },
      lKnee: { x: 0.34, y: 0.68 },
      lFoot: { x: 0.31, y: 0.86 },
      rHip: { x: 0.57, y: 0.52 },
      rKnee: { x: 0.66, y: 0.69 },
      rFoot: { x: 0.72, y: 0.86 },
    },
  },
  seated: {
    label: 'Sentado',
    joints: {
      head: { x: 0.48, y: 0.22 },
      neck: { x: 0.48, y: 0.3 },
      pelvis: { x: 0.45, y: 0.56 },
      lShoulder: { x: 0.4, y: 0.33 },
      lElbow: { x: 0.36, y: 0.47 },
      lHand: { x: 0.43, y: 0.56 },
      rShoulder: { x: 0.56, y: 0.33 },
      rElbow: { x: 0.61, y: 0.47 },
      rHand: { x: 0.56, y: 0.57 },
      lHip: { x: 0.43, y: 0.57 },
      lKnee: { x: 0.6, y: 0.59 },
      lFoot: { x: 0.58, y: 0.81 },
      rHip: { x: 0.49, y: 0.58 },
      rKnee: { x: 0.66, y: 0.61 },
      rFoot: { x: 0.65, y: 0.83 },
    },
  },
};

export function createMannequinInCanvas(
  poseKey: string,
  canvasWidth: number,
  canvasHeight: number
): MannequinJoints {
  const base = MANNEQUIN_POSES[poseKey]?.joints ?? MANNEQUIN_POSES.standing.joints;
  const scaleJoint = (j: { x: number; y: number }) => ({
    x: Math.round(j.x * canvasWidth),
    y: Math.round(j.y * canvasHeight),
  });
  return {
    head: scaleJoint(base.head),
    neck: scaleJoint(base.neck),
    pelvis: scaleJoint(base.pelvis),
    lShoulder: scaleJoint(base.lShoulder),
    lElbow: scaleJoint(base.lElbow),
    lHand: scaleJoint(base.lHand),
    rShoulder: scaleJoint(base.rShoulder),
    rElbow: scaleJoint(base.rElbow),
    rHand: scaleJoint(base.rHand),
    lHip: scaleJoint(base.lHip),
    lKnee: scaleJoint(base.lKnee),
    lFoot: scaleJoint(base.lFoot),
    rHip: scaleJoint(base.rHip),
    rKnee: scaleJoint(base.rKnee),
    rFoot: scaleJoint(base.rFoot),
  };
}

interface Vec2 {
  x: number;
  y: number;
}

function cloneJoints(j: MannequinJoints): MannequinJoints {
  return {
    head: { ...j.head },
    neck: { ...j.neck },
    pelvis: { ...j.pelvis },
    lShoulder: { ...j.lShoulder },
    lElbow: { ...j.lElbow },
    lHand: { ...j.lHand },
    rShoulder: { ...j.rShoulder },
    rElbow: { ...j.rElbow },
    rHand: { ...j.rHand },
    lHip: { ...j.lHip },
    lKnee: { ...j.lKnee },
    lFoot: { ...j.lFoot },
    rHip: { ...j.rHip },
    rKnee: { ...j.rKnee },
    rFoot: { ...j.rFoot },
  };
}

function clampBonePoint(origin: Vec2, target: Vec2, length: number): Vec2 {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-5) {
    return { x: origin.x, y: origin.y - length };
  }
  const scale = length / dist;
  return {
    x: origin.x + dx * scale,
    y: origin.y + dy * scale,
  };
}

function rotatePointAround(pt: Vec2, pivot: Vec2, angleRad: number): Vec2 {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const dx = pt.x - pivot.x;
  const dy = pt.y - pivot.y;
  return {
    x: pivot.x + dx * cos - dy * sin,
    y: pivot.y + dx * sin + dy * cos,
  };
}

/**
 * Analytical 2-bone inverse kinematics solver that preserves exact segment lengths
 * `L1 = dist(root, mid)` and `L2 = dist(mid, end)` while maintaining the natural bend side.
 */
export function solveTwoBoneIK(
  root: Vec2,
  mid: Vec2,
  end: Vec2,
  target: Vec2
): { mid: Vec2; end: Vec2 } {
  const l1 = Math.max(4, Math.hypot(mid.x - root.x, mid.y - root.y));
  const l2 = Math.max(4, Math.hypot(end.x - mid.x, end.y - mid.y));

  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const rawDist = Math.hypot(dx, dy);
  const minDist = Math.abs(l1 - l2) + 0.5;
  const maxDist = l1 + l2 - 0.01;
  const dist = Math.max(minDist, Math.min(maxDist, rawDist));

  const baseAngle = rawDist > 1e-5 ? Math.atan2(dy, dx) : Math.atan2(end.y - root.y, end.x - root.x);

  // Preserve current bend chirality (cross product of (mid - root) and (end - root))
  const curCross = (mid.x - root.x) * (end.y - root.y) - (mid.y - root.y) * (end.x - root.x);
  const bendSign = curCross >= 0 ? 1 : -1;

  const cosAlpha = Math.max(-1, Math.min(1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)));
  const alpha = Math.acos(cosAlpha);
  const midAngle = baseAngle + bendSign * alpha;

  const nextMid: Vec2 = {
    x: root.x + Math.cos(midAngle) * l1,
    y: root.y + Math.sin(midAngle) * l1,
  };
  const nextEnd: Vec2 = {
    x: root.x + Math.cos(baseAngle) * dist,
    y: root.y + Math.sin(baseAngle) * dist,
  };
  // Re-project nextEnd to exact l2 from nextMid to avoid any floating drift at boundaries
  const ex = nextEnd.x - nextMid.x;
  const ey = nextEnd.y - nextMid.y;
  const eLen = Math.hypot(ex, ey) || 1;
  return {
    mid: nextMid,
    end: {
      x: nextMid.x + (ex / eLen) * l2,
      y: nextMid.y + (ey / eLen) * l2,
    },
  };
}

/**
 * Updates a mannequin joint using anatomical hierarchy & fixed bone lengths:
 * - Dragging `pelvis` translates the entire mannequin cleanly without distortion.
 * - Dragging `neck` rotates the entire upper torso + arms rigidly around `pelvis`.
 * - Dragging `head`, shoulders, hips, elbows, or knees rotates connected bones with fixed lengths.
 * - Dragging hands or feet solves 2-bone IK from the shoulder/hip so limbs flex naturally.
 */
export function moveMannequinJoint(
  joints: MannequinJoints,
  jointKey: keyof MannequinJoints,
  target: Vec2
): MannequinJoints {
  const next = cloneJoints(joints);

  if (jointKey === 'pelvis') {
    const dx = target.x - joints.pelvis.x;
    const dy = target.y - joints.pelvis.y;
    (Object.keys(next) as Array<keyof MannequinJoints>).forEach((k) => {
      next[k] = { x: joints[k].x + dx, y: joints[k].y + dy };
    });
    return next;
  }

  if (jointKey === 'neck') {
    const spineLen = Math.max(12, Math.hypot(joints.neck.x - joints.pelvis.x, joints.neck.y - joints.pelvis.y));
    const oldAngle = Math.atan2(joints.neck.y - joints.pelvis.y, joints.neck.x - joints.pelvis.x);
    const nextNeck = clampBonePoint(joints.pelvis, target, spineLen);
    const newAngle = Math.atan2(nextNeck.y - joints.pelvis.y, nextNeck.x - joints.pelvis.x);
    const deltaAngle = newAngle - oldAngle;

    const upperKeys: Array<keyof MannequinJoints> = [
      'neck',
      'head',
      'lShoulder',
      'lElbow',
      'lHand',
      'rShoulder',
      'rElbow',
      'rHand',
    ];
    for (const k of upperKeys) {
      next[k] = rotatePointAround(joints[k], joints.pelvis, deltaAngle);
    }
    return next;
  }

  if (jointKey === 'head') {
    const neckLen = Math.max(10, Math.hypot(joints.head.x - joints.neck.x, joints.head.y - joints.neck.y));
    next.head = clampBonePoint(joints.neck, target, neckLen);
    return next;
  }

  if (jointKey === 'lShoulder') {
    const len = Math.max(8, Math.hypot(joints.lShoulder.x - joints.neck.x, joints.lShoulder.y - joints.neck.y));
    const moved = clampBonePoint(joints.neck, target, len);
    const dx = moved.x - joints.lShoulder.x;
    const dy = moved.y - joints.lShoulder.y;
    next.lShoulder = moved;
    next.lElbow = { x: joints.lElbow.x + dx, y: joints.lElbow.y + dy };
    next.lHand = { x: joints.lHand.x + dx, y: joints.lHand.y + dy };
    return next;
  }

  if (jointKey === 'rShoulder') {
    const len = Math.max(8, Math.hypot(joints.rShoulder.x - joints.neck.x, joints.rShoulder.y - joints.neck.y));
    const moved = clampBonePoint(joints.neck, target, len);
    const dx = moved.x - joints.rShoulder.x;
    const dy = moved.y - joints.rShoulder.y;
    next.rShoulder = moved;
    next.rElbow = { x: joints.rElbow.x + dx, y: joints.rElbow.y + dy };
    next.rHand = { x: joints.rHand.x + dx, y: joints.rHand.y + dy };
    return next;
  }

  if (jointKey === 'lHip') {
    const len = Math.max(8, Math.hypot(joints.lHip.x - joints.pelvis.x, joints.lHip.y - joints.pelvis.y));
    const moved = clampBonePoint(joints.pelvis, target, len);
    const dx = moved.x - joints.lHip.x;
    const dy = moved.y - joints.lHip.y;
    next.lHip = moved;
    next.lKnee = { x: joints.lKnee.x + dx, y: joints.lKnee.y + dy };
    next.lFoot = { x: joints.lFoot.x + dx, y: joints.lFoot.y + dy };
    return next;
  }

  if (jointKey === 'rHip') {
    const len = Math.max(8, Math.hypot(joints.rHip.x - joints.pelvis.x, joints.rHip.y - joints.pelvis.y));
    const moved = clampBonePoint(joints.pelvis, target, len);
    const dx = moved.x - joints.rHip.x;
    const dy = moved.y - joints.rHip.y;
    next.rHip = moved;
    next.rKnee = { x: joints.rKnee.x + dx, y: joints.rKnee.y + dy };
    next.rFoot = { x: joints.rFoot.x + dx, y: joints.rFoot.y + dy };
    return next;
  }

  if (jointKey === 'lElbow') {
    const upperLen = Math.max(8, Math.hypot(joints.lElbow.x - joints.lShoulder.x, joints.lElbow.y - joints.lShoulder.y));
    const moved = clampBonePoint(joints.lShoulder, target, upperLen);
    const dx = moved.x - joints.lElbow.x;
    const dy = moved.y - joints.lElbow.y;
    next.lElbow = moved;
    next.lHand = { x: joints.lHand.x + dx, y: joints.lHand.y + dy };
    return next;
  }

  if (jointKey === 'rElbow') {
    const upperLen = Math.max(8, Math.hypot(joints.rElbow.x - joints.rShoulder.x, joints.rElbow.y - joints.rShoulder.y));
    const moved = clampBonePoint(joints.rShoulder, target, upperLen);
    const dx = moved.x - joints.rElbow.x;
    const dy = moved.y - joints.rElbow.y;
    next.rElbow = moved;
    next.rHand = { x: joints.rHand.x + dx, y: joints.rHand.y + dy };
    return next;
  }

  if (jointKey === 'lKnee') {
    const thighLen = Math.max(8, Math.hypot(joints.lKnee.x - joints.lHip.x, joints.lKnee.y - joints.lHip.y));
    const moved = clampBonePoint(joints.lHip, target, thighLen);
    const dx = moved.x - joints.lKnee.x;
    const dy = moved.y - joints.lKnee.y;
    next.lKnee = moved;
    next.lFoot = { x: joints.lFoot.x + dx, y: joints.lFoot.y + dy };
    return next;
  }

  if (jointKey === 'rKnee') {
    const thighLen = Math.max(8, Math.hypot(joints.rKnee.x - joints.rHip.x, joints.rKnee.y - joints.rHip.y));
    const moved = clampBonePoint(joints.rHip, target, thighLen);
    const dx = moved.x - joints.rKnee.x;
    const dy = moved.y - joints.rKnee.y;
    next.rKnee = moved;
    next.rFoot = { x: joints.rFoot.x + dx, y: joints.rFoot.y + dy };
    return next;
  }

  if (jointKey === 'lHand') {
    const solved = solveTwoBoneIK(joints.lShoulder, joints.lElbow, joints.lHand, target);
    next.lElbow = solved.mid;
    next.lHand = solved.end;
    return next;
  }

  if (jointKey === 'rHand') {
    const solved = solveTwoBoneIK(joints.rShoulder, joints.rElbow, joints.rHand, target);
    next.rElbow = solved.mid;
    next.rHand = solved.end;
    return next;
  }

  if (jointKey === 'lFoot') {
    const solved = solveTwoBoneIK(joints.lHip, joints.lKnee, joints.lFoot, target);
    next.lKnee = solved.mid;
    next.lFoot = solved.end;
    return next;
  }

  if (jointKey === 'rFoot') {
    const solved = solveTwoBoneIK(joints.rHip, joints.rKnee, joints.rFoot, target);
    next.rKnee = solved.mid;
    next.rFoot = solved.end;
    return next;
  }

  return next;
}

/**
 * Uniformly scales the mannequin around its pelvis while keeping proportions intact.
 */
export function scaleMannequin(joints: MannequinJoints, factor: number): MannequinJoints {
  const safeFactor = Math.max(0.5, Math.min(1.6, factor));
  const pivot = joints.pelvis;
  const next = cloneJoints(joints);
  (Object.keys(next) as Array<keyof MannequinJoints>).forEach((k) => {
    next[k] = {
      x: pivot.x + (joints[k].x - pivot.x) * safeFactor,
      y: pivot.y + (joints[k].y - pivot.y) * safeFactor,
    };
  });
  return next;
}

