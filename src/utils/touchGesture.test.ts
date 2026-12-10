import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createTouchGestureState,
  handleTouchPointerDown,
  handleTouchPointerMove,
  handleTouchPointerUpOrCancel,
} from './touchGesture';

test('single finger touch stroke commits cleanly when no second finger lands', () => {
  const state = createTouchGestureState();
  const d1 = handleTouchPointerDown(state, 1, 100, 100, 1, { x: 0, y: 0 }, 1000);
  assert.equal(d1.allowDraw, true);
  assert.equal(d1.shouldRollbackStroke, false);

  const m1 = handleTouchPointerMove(state, 1, 140, 120);
  assert.equal(m1.allowDraw, true);
  assert.equal(m1.handledPinch, false);

  const u1 = handleTouchPointerUpOrCancel(state, 1, 1180, false);
  assert.equal(u1.allowCommitStrokeOrTap, true);
  assert.equal(u1.allPointersUp, true);
  assert.equal(u1.gestureAction, 'none');
});

test('two-finger pinch-to-zoom rolls back finger-1 mark and suppresses drawing until all fingers lift', () => {
  const state = createTouchGestureState();

  // Finger 1 touches slightly before Finger 2
  const d1 = handleTouchPointerDown(state, 1, 200, 200, 1, { x: 0, y: 0 }, 1000);
  assert.equal(d1.allowDraw, true);

  // Finger 2 lands 30ms later -> must roll back any finger-1 pixels & suppress drawing
  const d2 = handleTouchPointerDown(state, 2, 300, 200, 1, { x: 0, y: 0 }, 1030);
  assert.equal(d2.allowDraw, false);
  assert.equal(d2.shouldRollbackStroke, true);
  assert.equal(d2.enteredPinch, true);

  // Moving both fingers zooms & pans without allowing drawing
  const m1 = handleTouchPointerMove(state, 1, 160, 200);
  const m2 = handleTouchPointerMove(state, 2, 340, 200);
  assert.equal(m1.allowDraw, false);
  assert.equal(m2.allowDraw, false);
  assert.equal(m2.handledPinch, true);
  assert.ok((m2.nextZoom ?? 0) > 1.5);

  // Lifting Finger 2 leaves Finger 1 briefly on screen -> MUST STILL suppress drawing!
  const u2 = handleTouchPointerUpOrCancel(state, 2, 1250, false);
  assert.equal(u2.allPointersUp, false);
  assert.equal(u2.allowCommitStrokeOrTap, false);

  const m1AfterLift = handleTouchPointerMove(state, 1, 165, 205);
  assert.equal(m1AfterLift.allowDraw, false);

  // Lifting Finger 1 clears all pointers, still must NOT commit any stroke or tap
  const u1 = handleTouchPointerUpOrCancel(state, 1, 1290, false);
  assert.equal(u1.allPointersUp, true);
  assert.equal(u1.allowCommitStrokeOrTap, false);
  assert.equal(u1.gestureAction, 'none');

  // Next fresh 1-finger stroke draws normally again
  const dNext = handleTouchPointerDown(state, 3, 220, 220, 1.8, { x: 0, y: 0 }, 1500);
  assert.equal(dNext.allowDraw, true);
});

test('two-finger quick tap triggers undo without drawing or committing stroke', () => {
  const state = createTouchGestureState();
  handleTouchPointerDown(state, 1, 100, 100, 1, { x: 0, y: 0 }, 2000);
  const d2 = handleTouchPointerDown(state, 2, 160, 100, 1, { x: 0, y: 0 }, 2020);
  assert.equal(d2.shouldRollbackStroke, true);

  handleTouchPointerUpOrCancel(state, 2, 2110, false);
  const u1 = handleTouchPointerUpOrCancel(state, 1, 2130, false);
  assert.equal(u1.gestureAction, 'undo');
  assert.equal(u1.allowCommitStrokeOrTap, false);
});

test('pointercancel aborts stroke without committing', () => {
  const state = createTouchGestureState();
  handleTouchPointerDown(state, 1, 100, 100, 1, { x: 0, y: 0 }, 3000);
  const c1 = handleTouchPointerUpOrCancel(state, 1, 3050, true);
  assert.equal(c1.allowCommitStrokeOrTap, false);
  assert.equal(c1.allPointersUp, true);
});

test('two-finger pinch supports extreme zoom up to 3200% and down to 10%', () => {
  const state = createTouchGestureState();
  handleTouchPointerDown(state, 1, 100, 100, 8, { x: 0, y: 0 }, 4000);
  handleTouchPointerDown(state, 2, 150, 100, 8, { x: 0, y: 0 }, 4010);

  // Spread fingers 5x -> 8 * 5 = 40, clamped to 32 (3200%)
  const zoomIn = handleTouchPointerMove(state, 2, 350, 100);
  assert.equal(zoomIn.handledPinch, true);
  assert.equal(zoomIn.nextZoom, 32);

  // Pinch very close -> clamped to 0.1 (10%)
  const stateMin = createTouchGestureState();
  handleTouchPointerDown(stateMin, 1, 100, 100, 0.2, { x: 0, y: 0 }, 5000);
  handleTouchPointerDown(stateMin, 2, 300, 100, 0.2, { x: 0, y: 0 }, 5010);
  const zoomOut = handleTouchPointerMove(stateMin, 2, 110, 100);
  assert.equal(zoomOut.handledPinch, true);
  assert.equal(zoomOut.nextZoom, 0.1);
});

test('two-finger twist keeps rotation locked below 10 deg deadzone and rotates past it', () => {
  const state = createTouchGestureState();
  handleTouchPointerDown(state, 1, 100, 200, 1, { x: 0, y: 0 }, 6000, 0);
  handleTouchPointerDown(state, 2, 200, 200, 1, { x: 0, y: 0 }, 6010, 0);

  // Tiny ~5 deg twist -> should stay locked at undefined (within deadzone)
  const smallTwist = handleTouchPointerMove(state, 2, 200, 209);
  assert.equal(smallTwist.handledPinch, true);
  assert.equal(smallTwist.nextRotation, undefined);

  // Significant ~14 deg twist -> unlocks rotation cleanly from current position (0 deg)
  const unlockTwist = handleTouchPointerMove(state, 2, 200, 225);
  assert.equal(unlockTwist.handledPinch, true);
  assert.equal(unlockTwist.nextRotation, 0);

  // Subsequent twist -> rotates smoothly past 20 deg
  const bigTwist = handleTouchPointerMove(state, 2, 170, 270);
  assert.equal(bigTwist.handledPinch, true);
  assert.ok(typeof bigTwist.nextRotation === 'number' && Math.abs(bigTwist.nextRotation) > 20);
});

test('two-finger pinch anchors zoom at the pinch midpoint relative to viewportCenter', () => {
  const state = createTouchGestureState();
  const viewportCenter = { x: 500, y: 400 };
  // Pinch centered off-center at (200, 160)
  handleTouchPointerDown(state, 1, 150, 160, 1, { x: 0, y: 0 }, 7000, 0);
  handleTouchPointerDown(state, 2, 250, 160, 1, { x: 0, y: 0 }, 7010, 0);

  // Spread fingers symmetrically 2x around (200, 160) -> midpoint stays (200, 160), zoom becomes 2
  handleTouchPointerMove(state, 1, 100, 160, viewportCenter);
  const res = handleTouchPointerMove(state, 2, 300, 160, viewportCenter);
  assert.equal(res.handledPinch, true);
  assert.equal(res.nextZoom, 2);

  // Canvas point under (200, 160) before zoom=1, pan=(0,0) was (-300, -240) from canvas center.
  // After zoom=2, pan must equal (dx - dx*2) = (+300, +240) so (-300*2 + 300 = -300 = dx).
  assert.ok(Math.abs((res.nextPan?.x ?? 0) - 300) < 1e-6);
  assert.ok(Math.abs((res.nextPan?.y ?? 0) - 240) < 1e-6);
});


