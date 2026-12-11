import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { connectMongo } from '../src/db/mongo.js';
import { createUserRepo } from '../src/db/repositories/users.js';
import { createTransactionRepo } from '../src/db/repositories/transactions.js';
import { createBudgetRepo } from '../src/db/repositories/budgets.js';
import { createTransactionService } from '../src/services/transaction-service.js';

/**
 * Integration tests against a disposable MongoDB instance.
 * When mongodb-memory-server cannot provide a local server, the suite is
 * skipped instead of failing.
 */

let memoryServer = undefined; // undefined = not tried, false = unavailable

// Always release the disposable server so the test process can exit.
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

test('user repo creates profiles once and updates settings', async (t) => {
  const uri = await testUri(t);
  const { client, collections } = await connectMongo(uri, { dbName: 'penny-test' });
  try {
    const repo = createUserRepo(collections);

    const first = await repo.findOrCreate({ telegramId: 101, username: 'sam', firstName: 'Sam' });
    assert.equal(first.telegramId, 101);
    assert.equal(first.currency, 'USD');
    assert.equal(first.timezone, 'UTC');
    assert.equal(first.digestEnabled, false);

    const second = await repo.findOrCreate({ telegramId: 101, username: 'sam2', firstName: 'Sam' });
    assert.equal(second.username, 'sam2');
    assert.equal(second.currency, 'USD'); // defaults survive re-entry

    const updated = await repo.updateSettings(101, { currency: 'EUR', bogus: 'nope' });
    assert.equal(updated.currency, 'EUR');
    assert.equal(updated.bogus, undefined);

    await repo.updateSettings(101, { digestEnabled: true });
    const digestUsers = await repo.findDigestUsers();
    assert.deepEqual(digestUsers.map((u) => u.telegramId), [101]);
  } finally {
    await client.close();
  }
});

test('transaction repo lists, aggregates and enforces ownership on delete', async (t) => {
  const uri = await testUri(t);
  const { client, collections } = await connectMongo(uri, { dbName: 'penny-test' });
  try {
    const repo = createTransactionRepo(collections);
    const from = new Date('2026-11-01T00:00:00Z');
    const to = new Date('2026-11-30T23:59:59.999Z');
    const base = { createdAt: new Date() };

    const first = await repo.insert({
      ...base, userId: 201, type: 'expense', amountMinor: 1250,
      category: 'Food', note: 'lunch', occurredAt: new Date('2026-11-10T12:00:00Z'),
    });
    await repo.insert({
      ...base, userId: 201, type: 'expense', amountMinor: 3000,
      category: 'Transport', note: '', occurredAt: new Date('2026-11-12T12:00:00Z'),
    });
    await repo.insert({
      ...base, userId: 201, type: 'income', amountMinor: 50000,
      category: 'Salary', note: '', occurredAt: new Date('2026-11-01T09:00:00Z'),
    });
    await repo.insert({
      ...base, userId: 202, type: 'expense', amountMinor: 9999,
      category: 'Food', note: 'another user', occurredAt: new Date('2026-11-13T12:00:00Z'),
    });

    const totals = await repo.totalsByType(201, from, to);
    assert.deepEqual(totals, { expenseMinor: 4250, incomeMinor: 50000, count: 3 });

    const byCategory = await repo.expenseTotalsByCategory(201, from, to);
    assert.deepEqual(byCategory.map((r) => r._id), ['Transport', 'Food']);
    assert.equal(byCategory[0].minor, 3000);

    const last = await repo.findLast(201);
    assert.equal(last.category, 'Transport');

    // Largest expense: highest amount wins, income records are excluded.
    const biggest = await repo.largestExpense(201, from, to);
    assert.equal(biggest.amountMinor, 3000);
    assert.equal(biggest.category, 'Transport');
    assert.equal((await repo.largestExpense(201, new Date('2026-12-01T00:00:00Z'), new Date('2026-12-31T00:00:00Z'))), null);

    const page = await repo.list(201, { limit: 10 });
    assert.equal(page.length, 3);

    // A different user must not be able to delete someone else's record.
    assert.equal(await repo.deleteById(202, first._id), false);
    assert.equal(await repo.deleteById(201, first._id), true);
    assert.equal(await repo.deleteById(201, 'not-an-id'), false);
  } finally {
    await client.close();
  }
});

test('budget repo keeps one document per user and category', async (t) => {
  const uri = await testUri(t);
  const { client, collections } = await connectMongo(uri, { dbName: 'penny-test' });
  try {
    const repo = createBudgetRepo(collections);

    await repo.set(301, 'Food', 40000);
    await repo.set(301, 'Food', 45000); // replaces the limit, no duplicate
    await repo.set(301, 'Transport', 10000);

    const rows = await repo.list(301);
    assert.deepEqual(rows.map((r) => r.category), ['Food', 'Transport']);
    assert.equal(rows.find((r) => r.category === 'Food').limitMinor, 45000);

    assert.equal(await repo.remove(301, 'Food'), true);
    assert.equal(await repo.remove(301, 'Food'), false);
    assert.equal((await repo.list(301)).length, 1);
  } finally {
    await client.close();
  }
});

test('transaction service evaluates budgets and supports undo', async (t) => {
  const uri = await testUri(t);
  const { client, collections } = await connectMongo(uri, { dbName: 'penny-test' });
  try {
    const txRepo = createTransactionRepo(collections);
    const budgetRepo = createBudgetRepo(collections);
    const service = createTransactionService({ transactions: txRepo, budgets: budgetRepo });

    await budgetRepo.set(401, 'Food', 5000);
    await txRepo.insert({
      userId: 401, type: 'expense', amountMinor: 3000, category: 'Food',
      note: '', occurredAt: new Date(), createdAt: new Date(),
    });

    const { budget } = await service.add({
      userId: 401, type: 'expense', amountMinor: 1500, category: 'Food',
      note: 'snack', timezone: 'UTC',
    });
    assert.equal(budget.limitMinor, 5000);
    assert.equal(budget.spentMinor, 4500);

    const { budget: noBudget } = await service.add({
      userId: 401, type: 'income', amountMinor: 90000, category: 'Salary',
      note: '', timezone: 'UTC',
    });
    assert.equal(noBudget, null);

    const undone = await service.undoLast(401);
    assert.equal(undone.amountMinor, 90000); // the income was recorded last
    const undoneAgain = await service.undoLast(401);
    assert.equal(undoneAgain.amountMinor, 1500);
    const undoneThird = await service.undoLast(401);
    assert.equal(undoneThird.amountMinor, 3000);
    assert.equal(await service.undoLast(401), null);

    await assert.rejects(
      () => service.add({ userId: 401, type: 'fee', amountMinor: 100, category: 'Other' }),
      /Unknown transaction type/
    );
    await assert.rejects(
      () => service.add({ userId: 401, type: 'expense', amountMinor: 10.5, category: 'Food' }),
      /positive integer/
    );
  } finally {
    await client.close();
  }
});
