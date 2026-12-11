import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeHtml,
  formatMoney,
  progressBar,
  renderCategoryBars,
  renderReport,
} from '../src/utils/format.js';

test('formatMoney renders minor units with locale grouping', () => {
  assert.equal(formatMoney(1250, 'USD'), '$12.50');
  assert.equal(formatMoney(0, 'USD'), '$0.00');
  assert.equal(formatMoney(123456789, 'USD'), '$1,234,567.89');
  assert.match(formatMoney(25000000, 'IRR'), /250,000/);
  assert.match(formatMoney(100, 'EUR'), /1\u20AC|1\.00\u20AC|\u20AC1/);
});

test('progressBar clamps to the width and handles zero limits', () => {
  assert.equal(progressBar(50, 100, 10), '\u2593'.repeat(5) + '\u2591'.repeat(5));
  assert.equal(progressBar(150, 100, 10), '\u2593'.repeat(10));
  assert.equal(progressBar(0, 100, 10), '\u2591'.repeat(10));
  assert.equal(progressBar(10, 0, 10), '\u2591'.repeat(10));
});

test('renderCategoryBars aligns label, amount, bar and percentage columns', () => {
  const out = renderCategoryBars(
    [
      { label: 'Food', minor: 5000 },
      { label: 'Transport', minor: 3000 },
      { label: 'Housing', minor: 2000 },
    ],
    10000,
    'USD'
  );
  const lines = out.split('\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[0].includes('$50.00'));
  assert.ok(lines[0].endsWith('50%'));
  assert.ok(lines[0].includes('\u2593'.repeat(5)));
  assert.ok(lines.every((line) => line.length === lines[0].length));
});

test('renderCategoryBars truncates very long labels', () => {
  const out = renderCategoryBars([{ label: 'A very long category name', minor: 100 }], 100, 'USD');
  assert.ok(out.length < 40);
});

test('renderReport summarizes a period with categories', () => {
  const text = renderReport({
    label: 'November 2026',
    expenseMinor: 10000,
    incomeMinor: 25000,
    count: 4,
    byCategory: [
      { _id: 'Food', minor: 6000 },
      { _id: 'Transport', minor: 4000 },
    ],
    days: 15,
  }, 'USD');

  assert.ok(text.includes('Report: November 2026'));
  assert.ok(text.includes('Expenses: $100.00'));
  assert.ok(text.includes('Income:   $250.00'));
  assert.ok(text.includes('Net:      +$150.00'));
  assert.ok(text.includes('4 transactions'));
  assert.ok(text.includes('Food'));
  assert.ok(text.includes('<pre>'));
});

test('renderReport handles empty periods without a breakdown', () => {
  const text = renderReport({
    label: 'X',
    expenseMinor: 0,
    incomeMinor: 0,
    count: 0,
    byCategory: [],
    days: 1,
  }, 'USD');
  assert.ok(text.includes('No transactions in this period yet.'));
  assert.ok(!text.includes('<pre>'));
});

test('renderReport projects end-of-period spending while days remain', () => {
  const text = renderReport({
    label: 'November 2026',
    expenseMinor: 10000,
    incomeMinor: 25000,
    count: 4,
    byCategory: [{ _id: 'Food', minor: 6000 }],
    days: 15,
    totalDays: 30,
  }, 'USD');

  // 100.00 / 15 days * 30 days = 200.00
  assert.ok(text.includes('Projected: $200.00 by period end'));
});

test('renderReport omits the projection once the period is complete', () => {
  const text = renderReport({
    label: 'October 2026',
    expenseMinor: 10000,
    incomeMinor: 0,
    count: 2,
    byCategory: [],
    days: 31,
    totalDays: 31,
  }, 'USD');

  assert.ok(!text.includes('Projected'));
});

test('renderReport omits the projection when totalDays is missing', () => {
  const text = renderReport({
    label: 'Legacy summary',
    expenseMinor: 5000,
    incomeMinor: 0,
    count: 1,
    byCategory: [],
    days: 10,
  }, 'USD');

  assert.ok(!text.includes('Projected'));
});

test('renderReport includes the largest expense headline when present', () => {
  const text = renderReport({
    label: 'November 2026',
    expenseMinor: 10000,
    incomeMinor: 25000,
    count: 4,
    byCategory: [{ _id: 'Transport', minor: 3000 }],
    days: 15,
    largest: { amountMinor: 3000, category: 'Transport', occurredAt: new Date('2026-11-12T23:30:00Z') },
    timezone: 'UTC',
  }, 'USD');

  assert.ok(text.includes('Largest expense: $30.00 (Transport, Nov 12)'));
});

test('renderReport renders the largest expense date in the user timezone', () => {
  // 23:30 UTC on Nov 12 is already Nov 13 in Asia/Tehran.
  const text = renderReport({
    label: 'November 2026',
    expenseMinor: 3000,
    incomeMinor: 0,
    count: 1,
    byCategory: [{ _id: 'Transport', minor: 3000 }],
    days: 15,
    largest: { amountMinor: 3000, category: 'Transport', occurredAt: new Date('2026-11-12T23:30:00Z') },
    timezone: 'Asia/Tehran',
  }, 'USD');

  assert.ok(text.includes('(Transport, Nov 13)'));
});

test('renderReport omits the largest expense when absent', () => {
  const text = renderReport({
    label: 'November 2026',
    expenseMinor: 10000,
    incomeMinor: 0,
    count: 2,
    byCategory: [],
    days: 15,
  }, 'USD');

  assert.ok(!text.includes('Largest expense'));
});

test('escapeHtml neutralizes markup characters', () => {
  assert.equal(escapeHtml('<b>a & b</b>'), '&lt;b&gt;a &amp; b&lt;/b&gt;');
  assert.equal(escapeHtml(null), '');
});
