import { resolveRange } from '../utils/dates.js';

/**
 * Business logic for creating and reverting transactions, including
 * budget evaluation right after an expense is saved.
 */
export function createTransactionService({ transactions, budgets, logger }) {
  /**
   * Persist a transaction and, for expenses covered by a budget, return the
   * current budget status so the caller can warn the user.
   */
  async function add({ userId, type, amountMinor, category, note = '', timezone = 'UTC' }) {
    if (!['expense', 'income'].includes(type)) {
      throw new Error(`Unknown transaction type: ${type}`);
    }
    if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
      throw new Error('amountMinor must be a positive integer');
    }

    const doc = {
      userId,
      type,
      amountMinor,
      category,
      note: String(note || '').slice(0, 200),
      occurredAt: new Date(),
      createdAt: new Date(),
    };
    const saved = await transactions.insert(doc);
    if (logger) logger.info({ userId, type, category, minor: amountMinor }, 'transaction added');

    let budget = null;
    if (type === 'expense') {
      const existing = (await budgets.list(userId)).find((b) => b.category === category);
      if (existing) {
        const { from, to } = resolveRange('month', timezone);
        const totals = await transactions.expenseTotalsByCategory(userId, from, to);
        const spent = totals.find((t) => t._id === category)?.minor ?? 0;
        budget = { category, limitMinor: existing.limitMinor, spentMinor: spent };
      }
    }

    return { transaction: saved, budget };
  }

  /** Remove the most recent transaction of a user; returns it, or null. */
  async function undoLast(userId) {
    const last = await transactions.findLast(userId);
    if (!last) return null;
    const removed = await transactions.deleteById(userId, last._id);
    return removed ? last : null;
  }

  return { add, undoLast };
}
