import assert from 'node:assert/strict';
import { test } from 'node:test';
import { escapeHtml } from '../src/ui/html.ts';
import {
  formatDecimal,
  formatDuration,
  formatInt,
  formatKm,
  formatPercent,
  NO_VALUE,
  progressBar,
} from '../src/ui/format.ts';

// Intl uses non-breaking spaces for grouping; normalise so the test reads naturally
const plain = (s: string) => s.replace(/ | /g, ' ');

test('formatInt groups thousands and handles missing values', () => {
  assert.equal(plain(formatInt(12174)), '12 174');
  assert.equal(plain(formatInt(1690)), '1 690');
  assert.equal(formatInt(51), '51');
  assert.equal(formatInt(null), NO_VALUE);
  assert.equal(formatInt(undefined), NO_VALUE);
});

test('formatDecimal uses a decimal comma', () => {
  assert.equal(formatDecimal(5.83), '5,8');
  assert.equal(formatDecimal(11.0666, 2), '11,07');
  assert.equal(formatKm(9805), '9,8 км');
  assert.equal(formatKm(null), NO_VALUE);
});

test('formatDuration', () => {
  assert.equal(formatDuration(21000), '5 год 50 хв');
  assert.equal(formatDuration(1027), '17 хв');
  assert.equal(formatDuration(7200), '2 год');
  assert.equal(formatDuration(0), '0 хв');
  assert.equal(formatDuration(null), NO_VALUE);
});

test('progressBar fills proportionally and caps at 100%', () => {
  assert.equal(progressBar(0), '▱▱▱▱▱▱▱▱▱▱');
  assert.equal(progressBar(0.5), '▰▰▰▰▰▱▱▱▱▱');
  assert.equal(progressBar(1.22), '▰▰▰▰▰▰▰▰▰▰');
  assert.equal(progressBar(-1), '▱▱▱▱▱▱▱▱▱▱');
  assert.equal(formatPercent(1.2174), '122%');
});

test('escapeHtml escapes the characters Telegram HTML mode cares about', () => {
  assert.equal(escapeHtml('Run <fast> & far'), 'Run &lt;fast&gt; &amp; far');
});
