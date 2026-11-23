import { test } from 'node:test';
import assert from 'node:assert/strict';
import { elapsedDays, isValidTimezone, resolveRange } from '../src/utils/dates.js';

test('month range uses calendar boundaries in UTC', () => {
  const now = new Date('2026-11-15T12:00:00Z');
  const { from, to, label } = resolveRange('month', 'UTC', now);
  assert.equal(from.toISOString(), '2026-11-01T00:00:00.000Z');
  assert.equal(to.toISOString(), '2026-11-30T23:59:59.999Z');
  assert.equal(label, 'November 2026');
});

test('month range shifts with the timezone', () => {
  // 2026-11-01 00:00 in Tehran (UTC+3:30) is 2026-10-31 20:30 UTC.
  const now = new Date('2026-11-15T20:00:00Z');
  const { from } = resolveRange('month', 'Asia/Tehran', now);
  assert.equal(from.toISOString(), '2026-10-31T20:30:00.000Z');
});

test('last_month handles year boundaries', () => {
  const now = new Date('2026-01-15T10:00:00Z');
  const { label, from } = resolveRange('last_month', 'UTC', now);
  assert.equal(label, 'December 2025');
  assert.equal(from.toISOString(), '2025-12-01T00:00:00.000Z');
});

test('week covers the last seven days inclusive', () => {
  const now = new Date('2026-11-15T10:00:00Z');
  const { from, to } = resolveRange('week', 'UTC', now);
  assert.equal(from.toISOString(), '2026-11-09T00:00:00.000Z');
  assert.equal(to.toISOString(), '2026-11-15T23:59:59.999Z');
});

test('today covers one local day', () => {
  const now = new Date('2026-11-15T10:00:00Z');
  const { from } = resolveRange('today', 'UTC', now);
  assert.equal(from.toISOString(), '2026-11-15T00:00:00.000Z');
});

test('timezone validation accepts IANA names only', () => {
  assert.equal(isValidTimezone('Asia/Tehran'), true);
  assert.equal(isValidTimezone('Europe/Berlin'), true);
  assert.equal(isValidTimezone('UTC'), true);
  assert.equal(isValidTimezone('Mars/Olympus'), false);
  assert.equal(isValidTimezone(''), false);
  assert.equal(isValidTimezone(null), false);
});

test('elapsedDays counts only days that already passed', () => {
  const from = new Date('2026-11-01T00:00:00Z');
  const to = new Date('2026-11-30T23:59:59.999Z');
  assert.equal(elapsedDays(from, to, new Date('2026-11-15T12:00:00Z')), 15);
  assert.equal(elapsedDays(from, to, new Date('2026-11-01T05:00:00Z')), 1);
  assert.equal(elapsedDays(from, to, new Date('2026-12-20T00:00:00Z')), 30);
});
