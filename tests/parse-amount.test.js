import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDigits, parseAmount, parseQuickAdd } from '../src/utils/parse-amount.js';

test('parses plain amounts into minor units', () => {
  assert.deepEqual(parseAmount('12'), { ok: true, minor: 1200 });
  assert.deepEqual(parseAmount('12.5'), { ok: true, minor: 1250 });
  assert.deepEqual(parseAmount('12.50'), { ok: true, minor: 1250 });
  assert.deepEqual(parseAmount('0.01'), { ok: true, minor: 1 });
});

test('parses currency symbols, spacing and trailing dots', () => {
  assert.deepEqual(parseAmount('$12.50'), { ok: true, minor: 1250 });
  assert.deepEqual(parseAmount(' 12.50 '), { ok: true, minor: 1250 });
  assert.deepEqual(parseAmount('\u20AC7'), { ok: true, minor: 700 });
  assert.deepEqual(parseAmount('12.'), { ok: true, minor: 1200 });
});

test('parses comma variants unambiguously', () => {
  assert.deepEqual(parseAmount('12,50'), { ok: true, minor: 1250 });
  assert.deepEqual(parseAmount('1,234.56'), { ok: true, minor: 123456 });
  assert.deepEqual(parseAmount('1,234'), { ok: true, minor: 123400 });
  assert.deepEqual(parseAmount('1,234,567'), { ok: true, minor: 123456700 });
});

test('parses k and m suffixes', () => {
  assert.deepEqual(parseAmount('12k'), { ok: true, minor: 1_200_000 });
  assert.deepEqual(parseAmount('1.5K'), { ok: true, minor: 150_000 });
  assert.deepEqual(parseAmount('2m'), { ok: true, minor: 200_000_000 });
  assert.equal(parseAmount('k12').ok, false);
});

test('parses Persian and Arabic-Indic digits', () => {
  assert.equal(normalizeDigits('\u06F1\u06F2'), '12');
  assert.deepEqual(parseAmount('\u06F1\u06F2\u06F0'), { ok: true, minor: 12000 });
  assert.deepEqual(parseAmount('\u06F1\u06F2\u066B\u06F5'), { ok: true, minor: 1250 });
  assert.deepEqual(parseAmount('\u0661\u0662\u066C\u0663\u0664\u0665'), { ok: true, minor: 1234500 });
});

test('rejects invalid amounts with a reason', () => {
  assert.equal(parseAmount('').ok, false);
  assert.equal(parseAmount('abc').ok, false);
  assert.equal(parseAmount('-5').ok, false);
  assert.equal(parseAmount('0').ok, false);
  assert.equal(parseAmount('12..5').ok, false);
  assert.equal(parseAmount('12.5.6').ok, false);
  assert.equal(parseAmount(null).ok, false);
  assert.equal(parseAmount('12.505').reason, 'too_many_decimals');
  assert.equal(parseAmount('99999999999').reason, 'too_large');
  assert.equal(parseAmount('0.00').reason, 'not_positive');
});

test('parseQuickAdd extracts the first amount token and joins the rest as note', () => {
  assert.deepEqual(parseQuickAdd('12.50 coffee with Sam'), {
    ok: true,
    minor: 1250,
    note: 'coffee with Sam',
  });
  assert.deepEqual(parseQuickAdd('groceries 3k'), {
    ok: true,
    minor: 300000,
    note: 'groceries',
  });
  assert.deepEqual(parseQuickAdd('12.50'), { ok: true, minor: 1250, note: '' });
  assert.deepEqual(parseQuickAdd('  $9  taxi '), { ok: true, minor: 900, note: 'taxi' });
  assert.equal(parseQuickAdd('no amount here').ok, false);
  assert.equal(parseQuickAdd('').ok, false);
  assert.equal(parseQuickAdd(undefined).ok, false);
});
