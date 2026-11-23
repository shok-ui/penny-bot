import { MongoClient } from 'mongodb';

/**
 * Connect to MongoDB, verify the connection with a ping and create the
 * indexes the application relies on.
 * Returns { client, db, collections }.
 */
export async function connectMongo(uri, { dbName = 'penny' } = {}) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
  await client.connect();

  const db = client.db(dbName);
  await db.command({ ping: 1 });

  const collections = {
    users: db.collection('users'),
    transactions: db.collection('transactions'),
    budgets: db.collection('budgets'),
  };
  await ensureIndexes(collections);

  return { client, db, collections };
}

async function ensureIndexes({ users, transactions, budgets }) {
  await users.createIndex({ telegramId: 1 }, { unique: true });
  await transactions.createIndex({ userId: 1, occurredAt: -1 });
  await transactions.createIndex({ userId: 1, type: 1, occurredAt: -1 });
  await budgets.createIndex({ userId: 1, category: 1 }, { unique: true });
}
