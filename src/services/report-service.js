import { resolveRange, elapsedDays } from '../utils/dates.js';

/** Aggregates period data used by reports and the daily digest. */
export function createReportService({ transactions }) {
  /**
   * Build a summary object for a named period in the user's timezone.
   * Returns { label, from, to, expenseMinor, incomeMinor, count, byCategory, days }.
   */
  async function getPeriodSummary(userId, period, timezone = 'UTC', now = new Date()) {
    const { from, to, label } = resolveRange(period, timezone, now);
    const [byCategory, totals] = await Promise.all([
      transactions.expenseTotalsByCategory(userId, from, to),
      transactions.totalsByType(userId, from, to),
    ]);

    return {
      label,
      from,
      to,
      expenseMinor: totals.expenseMinor,
      incomeMinor: totals.incomeMinor,
      count: totals.count,
      byCategory,
      days: elapsedDays(from, to, now),
    };
  }

  return { getPeriodSummary };
}
