import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timeAgo } from './time.js';

const now = Date.parse('2026-12-24T12:00:00Z');
const ago = (ms) => timeAgo(new Date(now - ms).toISOString(), now);

test('timeAgo in Vietnamese', () => {
  assert.equal(ago(20_000), 'vừa xong');
  assert.equal(ago(90_000), '1 phút trước');
  assert.equal(ago(3 * 3600_000), '3 giờ trước');
  assert.equal(ago(2 * 86400_000), '2 ngày trước');
  assert.equal(ago(45 * 86400_000), '1 tháng trước');
  assert.equal(ago(400 * 86400_000), '1 năm trước');
  assert.equal(timeAgo(new Date(now - 60_000), now), '1 phút trước', 'accepts a Date');
  assert.equal(ago(-5000), 'vừa xong', 'clock skew: future dates are "just now"');
});
