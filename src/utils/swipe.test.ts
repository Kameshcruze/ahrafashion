import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSwipeDirection } from './swipe';

test('resolveSwipeDirection distinguishes left/right swipes from taps and vertical scrolls', () => {
  assert.equal(resolveSwipeDirection(-60, 10), 'next');
  assert.equal(resolveSwipeDirection(65, -12), 'prev');
  assert.equal(resolveSwipeDirection(-25, 5), null);
  assert.equal(resolveSwipeDirection(20, 0), null);
  assert.equal(resolveSwipeDirection(-50, 80), null);
  assert.equal(resolveSwipeDirection(45, -50), null);
});
