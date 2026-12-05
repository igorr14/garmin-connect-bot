import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addDays,
  dateRange,
  formatGarminLocalClock,
  formatLongDate,
  formatShortDate,
  formatWeekday,
  isValidDate,
  todayKyiv,
} from '../src/ui/dates.ts';

test('formatLongDate writes "Weekday, D month YYYY" with no trailing "р."', () => {
  assert.equal(formatLongDate('2026-12-05'), 'Субота, 5 грудня 2026');
  assert.equal(formatLongDate('2026-03-01'), 'Неділя, 1 березня 2026');
});

test('formatShortDate and formatWeekday', () => {
  assert.equal(formatShortDate('2026-12-05'), '5 грудня');
  assert.equal(formatWeekday('2026-12-05'), 'Сб');
  assert.equal(formatWeekday('2026-12-07'), 'Пн');
});

test('addDays crosses month and year boundaries', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addDays('2026-12-05', 0), '2026-12-05');
});

test('dateRange ends at the given date, ascending', () => {
  assert.deepEqual(dateRange('2026-12-05', 3), ['2026-12-03', '2026-12-04', '2026-12-05']);
});

test('isValidDate rejects malformed and impossible dates', () => {
  assert.ok(isValidDate('2026-12-05'));
  assert.ok(!isValidDate('2026-13-05'));
  assert.ok(!isValidDate('2026-02-30'));
  assert.ok(!isValidDate('5 грудня'));
});

test('todayKyiv uses Kyiv time, not UTC', () => {
  // 22:30 UTC on Dec 5 is already 00:30 on Dec 6 in Kyiv (UTC+2)
  assert.equal(todayKyiv(new Date('2026-12-05T22:30:00Z')), '2026-12-06');
  assert.equal(todayKyiv(new Date('2026-12-05T10:00:00Z')), '2026-12-05');
});

test('formatGarminLocalClock reads the shifted timestamp as UTC', () => {
  assert.equal(formatGarminLocalClock(1796426340000), '23:19');
});
