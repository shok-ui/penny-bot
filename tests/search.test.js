import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { connectMongo } from '../src/db/mongo.js';
import { createTransactionRepo } from '../src/db/repositories/transactions.js';

/**
 * Integration tests for the note keyword search added to the transaction
 * repository. When mongodb-memory-server cannot provide a local server,
 * the suite is skipped instead of failing.
 */

let memoryServer = undefined; // undefined = not tried, false = unavailable

after(async () => {
  if (memoryServer && memoryServer !== false) {
    await memoryServer.stop();
  }
});

async function testUri(t) {
  if (memoryServer === undefined) {
    try {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create();
    } catch (err) {
      memoryServer = false;
      console.warn('mongodb-memory-server unavailable, skipping integration tests:', err.message);
    }
  }
  if (!memoryServer) {
    return t.skip('mongodb-memory-server unavailable');
  }
  return memoryServer.getUri('penny-test');
}

function txFor(userId, note, occurredAt, extra = {}) {
  return {
    userId,
    type: 'expense',
    amountMinor: 1500,
    category: 'Groceries',
    note,
    occurredAt,
    createdAt: occurredAt,
    ...extra,
  };
}

test('search matches notes case-insensitively, newest first, user scoped', async (t) => {
  const uri = await testUri(t);
  const { client, collections } = await connectMongo(uri, { dbName: 'penny-test' });
  try {
    const repo = createTransactionRepo(collections);
    const base = Date.parse('2026-01-10T09:00:00Z');

    await repo.insert(txFor(1, 'Coffee with Sam', new Date(base)));
    await repo.insert(txFor(1, 'morning coffee beans', new Date(base + 60_000)));
    await repo.insert(txFor(1, 'Groceries run', new Date(base + 120_000)));
    await repo.insert(txFor(1, 'Income: coffee stand', new Date(base + 180_000), { type: 'income' }));
    await repo.insert(txFor(2, 'coffee for user two only', new Date(base + 240_000)));

    const rows = await repo.search(1, 'COFFEE');
    assert.equal(rows.length, 3);
    // Newest first
    assert.equal(rows[0].note, 'Income: coffee stand');
    assert.equal(rows[2].note, 'Coffee with Sam');
    // User scoping: user two's record never leaks
    assert.ok(rows.every((row) => row.userId === 1));
  } finally {
    await client.close();
  }
});

test('search treats the keyword literally and respects the limit', async (t) => {
  const uri = await testUri(t);
  const { client, collections } = await connectMongo(uri, { dbName: 'penny-test' });
  try {
    const repo = createTransactionRepo(collections);
    const base = Date.parse('2026-01-11T09:00:00Z');

    await repo.insert(txFor(3, 'burrito + tacos', new Date(base)));
    await repo.insert(txFor(3, 'plain lunch', new Date(base + 60_000)));

    // A bare "+" must match literally, not act as a regex quantifier.
    const plus = await repo.search(3, 'o + t');
    assert.equal(plus.length, 1);
    assert.equal(plus[0].note, 'burrito + tacos');

    // No keyword / blank keyword returns nothing instead of everything.
    assert.deepEqual(await repo.search(3, ''), []);
    assert.deepEqual(await repo.search(3, '   '), []);

    // Limit is applied after sorting.
    for (let i = 0; i < 5; i += 1) {
      await repo.insert(txFor(4, `snack number ${i}`, new Date(base + i * 1000)));
    }
    const limited = await repo.search(4, 'snack', { limit: 3 });
    assert.equal(limited.length, 3);
    assert.equal(limited[0].note, 'snack number 4');
  } finally {
    await client.close();
  }
});
