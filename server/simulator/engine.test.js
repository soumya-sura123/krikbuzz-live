import test from 'node:test';
import assert from 'node:assert/strict';
import { newInnings, applyBall, scorecard, points } from './engine.js';
const o = (runs, extra = null, wicket = false) => ({ runs, extra, wicket });
test('extras add runs but not legal balls', () => {
  const s = newInnings();
  applyBall(s, o(1, 'wd')); applyBall(s, o(4));
  assert.equal(scorecard(s).runs, 5);
  assert.equal(scorecard(s).overs, '0.1');
});
test('over ends after six legal balls and wickets count', () => {
  const s = newInnings(); let b;
  for (let i = 0; i < 6; i++) b = applyBall(s, o(0, null, i === 0));
  assert.equal(b.overEnd, true); assert.equal(s.wickets, 1); assert.equal(scorecard(s).overs, '1.0');
});
test('prediction points', () => {
  assert.equal(points('6-10', 8), 10); assert.equal(points('0-5', 8), 3); assert.equal(points('0-5', 14), 0);
});
