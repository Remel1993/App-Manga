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
