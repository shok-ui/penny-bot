import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transactionsToCsv } from '../src/services/csv.js';

test('serializes transactions to CSV with RFC 4180 quoting', () => {
  const csv = transactionsToCsv([
    {
      date: new Date('2026-11-23T10:00:00Z'),
      type: 'expense',
      category: 'Food',
      amountMinor: 1250,
      currency: 'USD',
      note: 'coffee, extra shot',
    },
    {
      date: new Date('2026-11-24T10:00:00Z'),
      type: 'income',
      category: 'Salary',
      amountMinor: 200000,
      currency: 'USD',
      note: 'He said "nice"',
    },
    {
      date: new Date('2026-11-25T10:00:00Z'),
      type: 'expense',
      category: 'Transport',
      amountMinor: 300,
      currency: 'USD',
      note: '',
    },
  ]);

  const lines = csv.split('\r\n');
  assert.equal(lines[0], 'date,type,category,amount,currency,note');
  assert.equal(lines[1], '2026-11-23T10:00:00.000Z,expense,Food,12.50,USD,"coffee, extra shot"');
  assert.equal(lines[2], '2026-11-24T10:00:00.000Z,income,Salary,2000.00,USD,"He said ""nice"""');
  assert.equal(lines[3], '2026-11-25T10:00:00.000Z,expense,Transport,3.00,USD,');
  assert.equal(lines.length, 4);
});

test('amounts always render with two decimals', () => {
  const csv = transactionsToCsv([
    { date: '2026-01-01T00:00:00.000Z', type: 'expense', category: 'Food', amountMinor: 5, currency: 'USD', note: 'x' },
  ]);
  assert.ok(csv.includes(',0.05,'));
});
