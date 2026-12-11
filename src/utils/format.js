/**
 * Formatting utilities. Rendering functions here are pure so they can be
 * unit tested without a database or Telegram connection.
 */

const BAR_FILLED = '\u2593';
const BAR_EMPTY = '\u2591';
const ELLIPSIS = '\u2026';

/** Escape a value for safe interpolation into HTML parse-mode messages. */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Format integer minor units as a currency string (1250 -> "$12.50"). */
export function formatMoney(minor, currency = 'USD') {
  const value = minor / 100;
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

/** Render a simple progress bar with `width` segments. */
export function progressBar(value, limit, width = 10) {
  const ratio = limit > 0 ? Math.max(0, Math.min(value / limit, 1)) : 0;
  const filled = Math.round(ratio * width);
  return BAR_FILLED.repeat(filled) + BAR_EMPTY.repeat(width - filled);
}

/**
 * Render a category breakdown as aligned monospace lines.
 * entries: [{ label, minor }], already sorted descending by amount.
 */
export function renderCategoryBars(entries, total, currency = 'USD', { maxLabelWidth = 14 } = {}) {
  if (!entries.length) return '';
  const labelWidth = Math.min(
    maxLabelWidth,
    Math.max(...entries.map((e) => e.label.length))
  );
  const moneyWidth = Math.max(
    ...entries.map((e) => formatMoney(e.minor, currency).length)
  );

  return entries
    .map((entry) => {
      const pct = total > 0 ? Math.round((entry.minor / total) * 100) : 0;
      let label = escapeHtml(entry.label);
      if (label.length > labelWidth) {
        label = label.slice(0, Math.max(1, labelWidth - 1)) + ELLIPSIS;
      }
      const money = formatMoney(entry.minor, currency);
      const bar = progressBar(entry.minor, total, 10);
      return (
        label.padEnd(labelWidth) +
        ' ' +
        money.padStart(moneyWidth) +
        '  ' +
        bar +
        ' ' +
        String(pct).padStart(3) +
        '%'
      );
    })
    .join('\n');
}

/**
 * Build the full report text for a period summary.
 * summary: { label, expenseMinor, incomeMinor, count, byCategory, days,
 * totalDays, largest, timezone } - `totalDays` is optional; when provided and
 * the period still has days left, a pace-based end-of-period projection is
 * included. `largest` is optional ({ amountMinor, category, occurredAt });
 * when present, a "Largest expense" headline is rendered.
 */
export function renderReport(summary, currency = 'USD') {
  const { label, expenseMinor, incomeMinor, count, byCategory, days, totalDays, largest, timezone } = summary;
  const net = incomeMinor - expenseMinor;
  const netSign = net >= 0 ? '+' : '-';

  const lines = [
    `Report: ${escapeHtml(label)}`,
    '',
    `Expenses: ${formatMoney(expenseMinor, currency)}`,
    `Income:   ${formatMoney(incomeMinor, currency)}`,
    `Net:      ${netSign}${formatMoney(Math.abs(net), currency)}`,
  ];

  if (largest && largest.amountMinor > 0) {
    // The date is rendered in the user's timezone so a late-night purchase
    // never shows up under the wrong day.
    const when = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: timezone || 'UTC',
    }).format(new Date(largest.occurredAt));
    lines.push(
      `Largest expense: ${formatMoney(largest.amountMinor, currency)} (${escapeHtml(largest.category || 'Other')}, ${when})`
    );
  }

  if (count > 0) {
    // While the period is still running, extrapolate the current pace so the
    // user knows where spending is heading (e.g. projected month-end total).
    if (totalDays && totalDays > days && expenseMinor > 0) {
      const projected = Math.round((expenseMinor / Math.max(days, 1)) * totalDays);
      lines.push(
        `Projected: ${formatMoney(projected, currency)} by period end (current pace)`
      );
    }
    const perDay = formatMoney(Math.round(expenseMinor / Math.max(days, 1)), currency);
    lines.push('');
    lines.push(
      `Top categories (${count} transaction${count === 1 ? '' : 's'}, ${perDay}/day):`
    );
    const bars = renderCategoryBars(
      byCategory.map((c) => ({ label: c._id || 'Other', minor: c.minor })),
      expenseMinor,
      currency
    );
    lines.push(`<pre>${bars}</pre>`);
  } else {
    lines.push('');
    lines.push('No transactions in this period yet.');
  }

  return lines.join('\n');
}
