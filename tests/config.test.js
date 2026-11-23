import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config.js';

const VALID_TOKEN = '123456789:' + 'a'.repeat(35);

test('loadConfig accepts a valid environment', () => {
  const cfg = loadConfig({
    BOT_TOKEN: VALID_TOKEN,
    MONGODB_URI: 'mongodb://example/test',
    LOG_LEVEL: 'warn',
    DIGEST_HOUR_UTC: '9',
  });
  assert.equal(cfg.botToken, VALID_TOKEN);
  assert.equal(cfg.mongoUri, 'mongodb://example/test');
  assert.equal(cfg.logLevel, 'warn');
  assert.equal(cfg.digestHourUtc, 9);
});

test('loadConfig applies defaults', () => {
  const cfg = loadConfig({ BOT_TOKEN: VALID_TOKEN });
  assert.equal(cfg.mongoUri, 'mongodb://127.0.0.1:27017/penny');
  assert.equal(cfg.logLevel, 'info');
  assert.equal(cfg.digestHourUtc, 20);
});

test('loadConfig rejects a missing token', () => {
  assert.throws(() => loadConfig({}), /BOT_TOKEN/);
});

test('loadConfig rejects a malformed token', () => {
  assert.throws(() => loadConfig({ BOT_TOKEN: 'not-a-token' }), /malformed/);
});

test('loadConfig rejects an out-of-range digest hour', () => {
  assert.throws(
    () => loadConfig({ BOT_TOKEN: VALID_TOKEN, DIGEST_HOUR_UTC: '25' }),
    /DIGEST_HOUR_UTC/
  );
});
