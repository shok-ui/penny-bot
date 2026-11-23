const HEADERS = ['date', 'type', 'category', 'amount', 'currency', 'note'];

/** Escape a single CSV field (RFC 4180: quote when needed, double quotes). */
function escapeField(value) {
  const s = String(value ?? '');
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/**
 * Serialize transactions to CSV text.
 * rows: [{ date, type, category, amountMinor, currency, note }]
 */
export function transactionsToCsv(rows) {
  const lines = [HEADERS.join(',')];
  for (const row of rows) {
    const date = row.date instanceof Date ? row.date.toISOString() : row.date;
    lines.push(
      [
        date,
        row.type,
        row.category,
        (row.amountMinor / 100).toFixed(2),
        row.currency,
        row.note,
      ]
        .map(escapeField)
        .join(',')
    );
  }
  return lines.join('\r\n');
}
