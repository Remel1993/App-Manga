import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMannequinInCanvas,
  moveMannequinJoint,
  scaleMannequin,
  solveTwoBoneIK,
} from './didacticData';

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

test('moveMannequinJoint preserves bone lengths on 2-bone IK limbs and rotations', () => {
  const base = createMannequinInCanvas('standing', 900, 1100);
  const origUpperArm = dist(base.lShoulder, base.lElbow);
  const origForearm = dist(base.lElbow, base.lHand);
  const origThigh = dist(base.rHip, base.rKnee);
  const origShin = dist(base.rKnee, base.rFoot);
  const origSpine = dist(base.pelvis, base.neck);
  const origNeck = dist(base.neck, base.head);

  // Pull hand far outward -> IK must preserve upper arm and forearm lengths without stretching
  const movedHand = moveMannequinJoint(base, 'lHand', { x: 50, y: 120 });
  assert.ok(Math.abs(dist(movedHand.lShoulder, movedHand.lElbow) - origUpperArm) < 1e-3);
  assert.ok(Math.abs(dist(movedHand.lElbow, movedHand.lHand) - origForearm) < 1e-3);

  // Pull foot inward -> IK must preserve thigh and shin lengths
  const movedFoot = moveMannequinJoint(base, 'rFoot', { x: 640, y: 720 });
  assert.ok(Math.abs(dist(movedFoot.rHip, movedFoot.rKnee) - origThigh) < 1e-3);
  assert.ok(Math.abs(dist(movedFoot.rKnee, movedFoot.rFoot) - origShin) < 1e-3);

  // Rotate torso from neck -> spine length and shoulder widths remain invariant
  const movedTorso = moveMannequinJoint(base, 'neck', { x: base.neck.x + 80, y: base.neck.y + 40 });
  assert.ok(Math.abs(dist(movedTorso.pelvis, movedTorso.neck) - origSpine) < 1e-3);
  assert.ok(Math.abs(dist(movedTorso.neck, movedTorso.head) - origNeck) < 1e-3);
  assert.ok(Math.abs(dist(movedTorso.lShoulder, movedTorso.lElbow) - origUpperArm) < 1e-3);
});

test('moveMannequinJoint translates entire body when dragging pelvis and scales uniformly', () => {
  const base = createMannequinInCanvas('standing', 900, 1100);
  const translated = moveMannequinJoint(base, 'pelvis', {
    x: base.pelvis.x + 120,
    y: base.pelvis.y - 60,
  });

  assert.equal(translated.head.x, base.head.x + 120);
  assert.equal(translated.head.y, base.head.y - 60);
  assert.equal(translated.lFoot.x, base.lFoot.x + 120);
  assert.equal(translated.lFoot.y, base.lFoot.y - 60);

  const scaled = scaleMannequin(base, 1.2);
  assert.ok(Math.abs(dist(scaled.pelvis, scaled.neck) - dist(base.pelvis, base.neck) * 1.2) < 1e-3);
  assert.equal(scaled.pelvis.x, base.pelvis.x);
});

test('solveTwoBoneIK clamps unreachable targets cleanly without NaN', () => {
  const root = { x: 0, y: 0 };
  const mid = { x: 0, y: 50 };
  const end = { x: 0, y: 100 };
  const res = solveTwoBoneIK(root, mid, end, { x: 500, y: 0 });
  assert.ok(Number.isFinite(res.mid.x) && Number.isFinite(res.end.x));
  assert.ok(Math.abs(dist(root, res.mid) - 50) < 1e-3);
  assert.ok(Math.abs(dist(res.mid, res.end) - 50) < 1e-3);
});
