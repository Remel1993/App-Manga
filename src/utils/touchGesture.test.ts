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
