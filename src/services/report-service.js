import { resolveRange, elapsedDays, totalDays } from '../utils/dates.js';

/** Aggregates period data used by reports and the daily digest. */
export function createReportService({ transactions }) {
  /**
   * Build a summary object for a named period in the user's timezone.
   * Returns { label, from, to, expenseMinor, incomeMinor, count, byCategory,
   * days, totalDays } where `days` counts elapsed days and `totalDays` the
   * full inclusive length of the period, so callers can project end-of-period
   * totals while the period is still running.
   */
  async function getPeriodSummary(userId, period, timezone = 'UTC', now = new Date()) {
    const { from, to, label } = resolveRange(period, timezone, now);
    const [byCategory, totals, largest] = await Promise.all([
      transactions.expenseTotalsByCategory(userId, from, to),
      transactions.totalsByType(userId, from, to),
      transactions.largestExpense(userId, from, to),
    ]);

    return {
      label,
      from,
      to,
      expenseMinor: totals.expenseMinor,
      incomeMinor: totals.incomeMinor,
      count: totals.count,
      byCategory,
      largest: largest
        ? {
            amountMinor: largest.amountMinor,
            category: largest.category,
            occurredAt: largest.occurredAt,
          }
        : null,
      timezone,
      days: elapsedDays(from, to, now),
      totalDays: totalDays(from, to),
    };
  }

  return { getPeriodSummary };
}
