import { ObjectId } from 'mongodb';

/** Data access for transactions: insertion, listing and aggregation. */

export function createTransactionRepo(collections) {
  const { transactions } = collections;

  async function insert(doc) {
    const result = await transactions.insertOne(doc);
    return { ...doc, _id: result.insertedId };
  }

  /** Newest-first page of transactions for a user. */
  async function list(userId, { type = null, limit = 5, skip = 0 } = {}) {
    const query = { userId };
    if (type) query.type = type;
    return transactions
      .find(query)
      .sort({ occurredAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .toArray();
  }

  /**
   * Newest-first transactions whose note contains the given keyword,
   * matched case-insensitively. The keyword is treated literally, so
   * characters like "+" or "?" in a note never act as regex operators.
   */
  async function search(userId, query, { limit = 20 } = {}) {
    const keyword = String(query ?? '').trim();
    if (!keyword) return [];
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return transactions
      .find({ userId, note: { $regex: escaped, $options: 'i' } })
      .sort({ occurredAt: -1, _id: -1 })
      .limit(Math.max(1, Math.min(limit, 50)))
      .toArray();
  }

  async function count(userId, type = null) {
    const query = { userId };
    if (type) query.type = type;
    return transactions.countDocuments(query);
  }

  /** The user's most recent transaction, or null. */
  async function findLast(userId) {
    return transactions
      .find({ userId })
      .sort({ occurredAt: -1, _id: -1 })
      .limit(1)
      .next();
  }

  /**
   * Delete one transaction by id, scoped to the owning user, so one user
   * can never delete another user's data. Returns true when removed.
   */
  async function deleteById(userId, id) {
    if (!ObjectId.isValid(id)) return false;
    const result = await transactions.deleteOne({ _id: new ObjectId(id), userId });
    return result.deletedCount > 0;
  }

  /** Expense sums per category for a period, descending by amount. */
  async function expenseTotalsByCategory(userId, from, to) {
    return transactions
      .aggregate([
        {
          $match: {
            userId,
            type: 'expense',
            occurredAt: { $gte: from, $lte: to },
          },
        },
        {
          $group: {
            _id: '$category',
            minor: { $sum: '$amountMinor' },
            count: { $sum: 1 },
          },
        },
        { $sort: { minor: -1 } },
      ])
      .toArray();
  }

  /**
   * Aggregated { expenseMinor, incomeMinor, count } totals for a period.
   */
  async function totalsByType(userId, from, to) {
    const rows = await transactions
      .aggregate([
        { $match: { userId, occurredAt: { $gte: from, $lte: to } } },
        {
          $group: {
            _id: '$type',
            minor: { $sum: '$amountMinor' },
            count: { $sum: 1 },
          },
        },
      ])
      .toArray();

    const totals = { expenseMinor: 0, incomeMinor: 0, count: 0 };
    for (const row of rows) {
      if (row._id === 'expense') totals.expenseMinor = row.minor;
      if (row._id === 'income') totals.incomeMinor = row.minor;
      totals.count += row.count;
    }
    return totals;
  }

  /**
   * The single largest expense in a period, or null when the period has no
   * expenses. Ties are broken by the newer transaction so the reported date
   * is stable and predictable.
   */
  async function largestExpense(userId, from, to) {
    return transactions.findOne(
      { userId, type: 'expense', occurredAt: { $gte: from, $lte: to } },
      { sort: { amountMinor: -1, occurredAt: -1 } }
    );
  }

  return { insert, list, search, count, findLast, deleteById, expenseTotalsByCategory, totalsByType, largestExpense };
}
