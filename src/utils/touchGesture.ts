export interface TouchPointerPoint {
  x: number;
  y: number;
}

export interface TouchGestureState {
  pointers: Map<number, TouchPointerPoint>;
  maxCount: number;
  startTime: number;
  moved: boolean;
  pinchActive: boolean;
  pinchStartDist: number;
  pinchStartZoom: number;
  pinchLastZoom: number;
  pinchLastMid: TouchPointerPoint;
  pinchPan: TouchPointerPoint;
  pinchStartAngle: number;
  pinchStartRotation: number;
  pinchLastRotation: number;
  pinchRotationUnlocked: boolean;
  suppressDrawingUntilAllUp: boolean;
}

export function createTouchGestureState(): TouchGestureState {
  return {
    pointers: new Map(),
    maxCount: 0,
    startTime: 0,
    moved: false,
    pinchActive: false,
    pinchStartDist: 0,
    pinchStartZoom: 1,
    pinchLastZoom: 1,
    pinchLastMid: { x: 0, y: 0 },
    pinchPan: { x: 0, y: 0 },
    pinchStartAngle: 0,
    pinchStartRotation: 0,
    pinchLastRotation: 0,
    pinchRotationUnlocked: false,
    suppressDrawingUntilAllUp: false,
  };
}

export interface TouchDownResult {
  allowDraw: boolean;
  shouldRollbackStroke: boolean;
  enteredPinch: boolean;
  pointerCount: number;
}

export function handleTouchPointerDown(
  state: TouchGestureState,
  pointerId: number,
  x: number,
  y: number,
  currentZoom: number,
  currentPan: TouchPointerPoint,
  nowMs: number,
  currentRotation = 0
): TouchDownResult {
  state.pointers.set(pointerId, { x, y });
  const count = state.pointers.size;

  if (count === 1) {
    state.maxCount = Math.max(state.maxCount, 1);
    state.startTime = nowMs;
    state.moved = false;
  } else {
    state.maxCount = Math.max(state.maxCount, count);
  }

  if (count >= 2) {
    const wasPinch = state.pinchActive;
    state.suppressDrawingUntilAllUp = true;

    if (count === 2) {
      const pts = Array.from(state.pointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const angle = (Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) * 180) / Math.PI;
      state.pinchActive = true;
      state.pinchStartDist = dist;
      state.pinchStartZoom = currentZoom;
      state.pinchLastZoom = currentZoom;
      state.pinchLastMid = mid;
      state.pinchPan = { ...currentPan };
      state.pinchStartAngle = angle;
      state.pinchStartRotation = currentRotation;
      state.pinchLastRotation = currentRotation;
      state.pinchRotationUnlocked = false;
    }

    return {
      allowDraw: false,
      shouldRollbackStroke: true,
      enteredPinch: !wasPinch,
      pointerCount: count,
    };
  }

  if (state.suppressDrawingUntilAllUp) {
    return {
      allowDraw: false,
      shouldRollbackStroke: false,
      enteredPinch: false,
      pointerCount: count,
    };
  }

  return {
    allowDraw: true,
    shouldRollbackStroke: false,
    enteredPinch: false,
    pointerCount: count,
  };
}

export interface TouchMoveResult {
  handledPinch: boolean;
  allowDraw: boolean;
  nextZoom?: number;
  nextPan?: TouchPointerPoint;
  nextRotation?: number;
}

export function handleTouchPointerMove(
  state: TouchGestureState,
  pointerId: number,
  x: number,
  y: number,
  viewportCenter?: TouchPointerPoint
): TouchMoveResult {
  const prev = state.pointers.get(pointerId);
  if (!prev) {
    return {
      handledPinch: false,
      allowDraw: !state.suppressDrawingUntilAllUp && !state.pinchActive && state.pointers.size <= 1,
    };
  }

  if (Math.hypot(x - prev.x, y - prev.y) > 8) {
    state.moved = true;
  }
  state.pointers.set(pointerId, { x, y });

  if (state.pinchActive && state.pointers.size === 2) {
    const pts = Array.from(state.pointers.values());
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    const scaleRatio = dist / Math.max(10, state.pinchStartDist);
    const nextZoom = Math.max(0.1, Math.min(32, state.pinchStartZoom * scaleRatio));

    const angle = (Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) * 180) / Math.PI;
    let deltaAngle = angle - state.pinchStartAngle;
    while (deltaAngle > 180) deltaAngle -= 360;
    while (deltaAngle < -180) deltaAngle += 360;

    let nextRotation: number | undefined;
    if (state.pinchRotationUnlocked || Math.abs(deltaAngle) > 10) {
      if (!state.pinchRotationUnlocked) {
        state.pinchRotationUnlocked = true;
        state.pinchStartAngle = angle;
        deltaAngle = 0;
      }
      let rot = Math.round(state.pinchStartRotation + deltaAngle);
      while (rot > 180) rot -= 360;
      while (rot < -180) rot += 360;
      nextRotation = rot;
    }

    const prevZoom = Math.max(0.01, state.pinchLastZoom);
    const zoomRatio = nextZoom / prevZoom;
    const prevRot = state.pinchLastRotation;
    const effectiveRot = nextRotation ?? prevRot;
    const dRotRad = ((effectiveRot - prevRot) * Math.PI) / 180;
    const cos = Math.cos(dRotRad);
    const sin = Math.sin(dRotRad);

    const cx = viewportCenter ? viewportCenter.x : mid.x;
    const cy = viewportCenter ? viewportCenter.y : mid.y;
    const vx = state.pinchPan.x - (state.pinchLastMid.x - cx);
    const vy = state.pinchPan.y - (state.pinchLastMid.y - cy);
    const rx = vx * zoomRatio * cos - vy * zoomRatio * sin;
    const ry = vx * zoomRatio * sin + vy * zoomRatio * cos;

    const nextPan = {
      x: (mid.x - cx) + rx,
      y: (mid.y - cy) + ry,
    };

    state.pinchLastZoom = nextZoom;
    state.pinchLastRotation = effectiveRot;
    state.pinchLastMid = mid;
    state.pinchPan = nextPan;

    return {
      handledPinch: true,
      allowDraw: false,
      nextZoom,
      nextPan,
      nextRotation,
    };
  }

  if (state.suppressDrawingUntilAllUp || state.pinchActive || state.pointers.size >= 2) {
    return {
      handledPinch: false,
      allowDraw: false,
    };
  }

  return {
    handledPinch: false,
    allowDraw: true,
  };
}

export interface TouchUpResult {
  gestureAction: 'none' | 'undo' | 'redo';
  allowCommitStrokeOrTap: boolean;
  allPointersUp: boolean;
}

export function handleTouchPointerUpOrCancel(
  state: TouchGestureState,
  pointerId: number,
  nowMs: number,
  isCancel: boolean
): TouchUpResult {
  state.pointers.delete(pointerId);
  const remaining = state.pointers.size;

  if (remaining < 2) {
    state.pinchActive = false;
  }

  if (remaining > 0) {
    // Still at least one finger on glass from a multi-touch gesture: keep drawing suppressed
    return {
      gestureAction: 'none',
      allowCommitStrokeOrTap: false,
      allPointersUp: false,
    };
  }

  // All touch pointers lifted
  const wasSuppressed = state.suppressDrawingUntilAllUp;
  const maxCount = state.maxCount;
  const moved = state.moved;
  const elapsed = nowMs - state.startTime;

  state.suppressDrawingUntilAllUp = false;
  state.maxCount = 0;
  state.moved = false;

  if (isCancel) {
    return {
      gestureAction: 'none',
      allowCommitStrokeOrTap: false,
      allPointersUp: true,
    };
  }

  let gestureAction: 'none' | 'undo' | 'redo' = 'none';
  if (!moved && elapsed < 280) {
    if (maxCount === 2) gestureAction = 'undo';
    else if (maxCount === 3) gestureAction = 'redo';
  }

  return {
    gestureAction,
    allowCommitStrokeOrTap: !wasSuppressed && maxCount <= 1,
    allPointersUp: true,
  };
}
