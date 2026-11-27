import { escapeHtml, formatMoney, progressBar } from '../utils/format.js';

/**
 * Every user-facing message template lives here so the wording stays
 * consistent and can later be moved to a translation layer.
 */

export function welcomeText(firstName) {
  const name = escapeHtml(firstName || 'there');
  return [
    `Hi ${name}, I am Penny - your personal finance tracker.`,
    '',
    'Record expenses and income in seconds, keep monthly budgets under control and get clear reports without leaving Telegram.',
    '',
    'Try it now:',
    '- Send <code>/add 12.50 coffee</code>',
    '- Open <b>Report</b> below to see where your money goes',
    '',
    'Send /help for the full command list.',
  ].join('\n');
}

export function helpText() {
  return [
    '<b>Commands</b>',
    '/add [amount note] - record an expense or income',
    '/expenses - browse recent expenses',
    '/income - browse recent income',
    '/search <keyword> - find transactions by note',
    '/report - totals for a period',
    '/budget - monthly category budgets',
    '/undo - revert your last transaction',
    '/export - download transactions as CSV',
    '/settings - currency, timezone and digest',
    '/cancel - abandon the current dialog',
    '/help - show this message',
    '',
    '<b>Quick add examples</b>',
    '<code>/add 12.50 coffee</code>',
    '<code>/add 3k groceries</code> (= 3,000.00)',
    '<code>/add 1,250.75 rent</code>',
    '',
    'Amounts accept currency symbols, k/m suffixes, comma grouping and Persian digits. Sending an amount without /add starts the same flow.',
  ].join('\n');
}

export function amountPrompt(type) {
  return type === 'income'
    ? 'Send the income amount, optionally followed by a note.\nExample: <code>1200 freelance payment</code>'
    : 'Send the expense amount, optionally followed by a note.\nExample: <code>12.50 coffee with Sam</code>';
}

export function invalidAmountText(reason) {
  const hints = {
    invalid: 'Start with a number, e.g. <code>12.50</code> or <code>3k</code>.',
    empty: 'Send an amount first, e.g. <code>12.50</code>.',
    too_many_decimals: 'Use at most two decimal places, e.g. <code>12.50</code>.',
    not_positive: 'The amount must be greater than zero.',
    too_large: 'That amount is too large.',
  };
  return `I could not read that amount. ${hints[reason] || hints.invalid}`;
}

export function categoryPrompt(type) {
  return `Choose a category for this ${type}:`;
}

export function draftLostText() {
  return 'That selection expired. Send /add to start again.';
}

export function transactionLine(tx, currency, tz) {
  const date = new Intl.DateTimeFormat('en-US', {
    timeZone: tz || 'UTC',
    month: 'short',
    day: 'numeric',
  }).format(tx.occurredAt);
  const note = tx.note ? ` - ${escapeHtml(tx.note)}` : '';
  return `<code>${date}</code> ${escapeHtml(tx.category)} - ${formatMoney(
    tx.amountMinor,
    currency
  )}${note}`;
}

export function listHeader(type, page, pages, total) {
  const title = type === 'income' ? 'Income' : 'Expenses';
  return `<b>${title}</b> - ${total} record${total === 1 ? '' : 's'} (page ${
    page + 1
  } of ${pages})`;
}

/** Heading for a /search result list. */
export function searchHeader(query, total, limit) {
  const suffix = total === limit ? '+' : '';
  return `<b>Search "${escapeHtml(query)}"</b> - ${total} match${
    total === 1 ? '' : 'es'
  }${suffix}`;
}

export function searchUsageText() {
  return 'Send the keyword to look for in notes.\nExample: <code>/search coffee</code>';
}

export function searchTooShortText() {
  return 'The keyword needs at least 2 characters.';
}

export function searchEmptyText(query) {
  return `No transactions with "${escapeHtml(query)}" in the note.`;
}

export function emptyListText(type) {
  return type === 'income'
    ? 'No income recorded yet. Send /add and pick Income to log your first one.'
    : 'No expenses recorded yet. Send /add 12.50 coffee to log your first one.';
}

export function savedText(tx, budget, currency) {
  const lines = [
    `Saved: ${tx.type} - ${escapeHtml(tx.category)} - ${formatMoney(tx.amountMinor, currency)}`,
  ];
  if (tx.note) lines.push(`Note: ${escapeHtml(tx.note)}`);
  if (budget) {
    lines.push('');
    lines.push(budgetLineText(budget, currency));
  }
  return lines.join('\n');
}

export function budgetLineText(budget, currency) {
  const { category, spentMinor, limitMinor } = budget;
  const pct = limitMinor > 0 ? Math.round((spentMinor / limitMinor) * 100) : 0;
  let line =
    `${escapeHtml(category)} this month: ${formatMoney(spentMinor, currency)} ` +
    `of ${formatMoney(limitMinor, currency)} ${progressBar(spentMinor, limitMinor)} ${pct}%`;
  if (spentMinor > limitMinor) line += '\nThis category is over its monthly budget.';
  else if (pct >= 80) line += '\nClose to the monthly limit.';
  return line;
}

export function budgetsOverviewText(label, rows, currency) {
  if (!rows.length) {
    return 'No budgets set yet. Add one and I will track how much of it you spend each month.';
  }
  const lines = [`<b>Monthly budgets</b> - ${escapeHtml(label)}`, ''];
  for (const row of rows) {
    const pct = row.limitMinor > 0 ? Math.round((row.spentMinor / row.limitMinor) * 100) : 0;
    lines.push(
      `${escapeHtml(row.category)}: ${formatMoney(row.spentMinor, currency)} of ` +
        `${formatMoney(row.limitMinor, currency)} ${progressBar(row.spentMinor, row.limitMinor)} ` +
        `${pct}%${pct >= 100 ? ' (over)' : ''}`
    );
  }
  lines.push('');
  lines.push('Set or remove a budget below.');
  return lines.join('\n');
}

export function budgetLimitPrompt(category) {
  return `Send the monthly limit for <b>${escapeHtml(category)}</b> as a number.\nExample: <code>400</code>`;
}

export function budgetSetText(category, limitMinor, currency) {
  return `Budget saved: ${escapeHtml(category)} - ${formatMoney(limitMinor, currency)} per month.`;
}

export function budgetRemovedText(category) {
  return `Budget for ${escapeHtml(category)} removed.`;
}

export function settingsText(user) {
  return [
    '<b>Settings</b>',
    `Currency: ${escapeHtml(user.currency)}`,
    `Timezone: ${escapeHtml(user.timezone)}`,
    `Daily digest: ${user.digestEnabled ? 'on' : 'off'}`,
    '',
    'Pick a currency below, or manage the timezone and digest.',
  ].join('\n');
}

export function timezonePrompt() {
  return 'Send your timezone as an IANA name.\nExamples: <code>Asia/Tehran</code>, <code>Europe/Berlin</code>, <code>UTC</code>';
}

export function invalidTimezoneText(input) {
  return `"${escapeHtml(input)}" is not a valid timezone name. Try one like <code>Asia/Tehran</code>, or tap Cancel.`;
}

export function timezoneSavedText(tz) {
  return `Timezone set to <b>${escapeHtml(tz)}</b>.`;
}

export function digestToggledText(enabled) {
  return enabled
    ? 'Daily digest enabled. You will receive a month-to-date summary once a day.'
    : 'Daily digest disabled.';
}

export function currencySetText(currency) {
  return `Currency set to <b>${escapeHtml(currency)}</b>.`;
}

export function exportEmptyText() {
  return 'Nothing to export yet - record a transaction first.';
}

export function exportSentText(count) {
  return `${count} transaction${count === 1 ? '' : 's'} exported.`;
}

export function undoNothingText() {
  return 'There is nothing to undo.';
}

export function undoConfirmText(tx, currency, tz) {
  return ['Remove this transaction?', transactionLine(tx, currency, tz)].join('\n');
}

export function undoDoneText(tx, currency) {
  return `Removed: ${tx.type} - ${escapeHtml(tx.category)} - ${formatMoney(tx.amountMinor, currency)}`;
}

export function fallbackText(isInFlow) {
  if (isInFlow) {
    return 'Use the buttons above to continue, or tap Cancel.';
  }
  return 'I did not catch that. Send /add 12.50 coffee to record something, or /help to see what I can do.';
}

export function nonTextMessageText() {
  return 'I can only process text messages.';
}

export function unknownCommandText() {
  return 'Unknown command. Send /help to see the list.';
}
