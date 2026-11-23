import { InlineKeyboard } from 'grammy';
import { formatMoney } from '../utils/format.js';
import {
  CURRENCIES,
  CATEGORY_PAGE_SIZE,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
} from '../utils/categories.js';

/**
 * Inline keyboard builders. All callbacks follow "<domain>:<action>[:args]"
 * and stay well below the 64-byte callback data limit.
 */

/** Which category list belongs to each pagination prefix. */
export const PAGINATION_CATEGORIES = {
  'cat:expense': EXPENSE_CATEGORIES,
  'cat:income': INCOME_CATEGORIES,
  bcat: EXPENSE_CATEGORIES,
};

export function mainMenu() {
  return new InlineKeyboard()
    .text('Add transaction', 'add:new')
    .text('Report', 'report:menu')
    .row()
    .text('Expenses', 'list:expense:0')
    .text('Income', 'list:income:0')
    .row()
    .text('Budgets', 'budget:menu')
    .text('Settings', 'settings:menu')
    .row()
    .text('Export CSV', 'export:run')
    .text('Help', 'help:show');
}

export function typeChoiceKeyboard() {
  return new InlineKeyboard()
    .text('Expense', 'type:expense')
    .text('Income', 'type:income')
    .row()
    .text('Cancel', 'flow:cancel');
}

export function cancelKeyboard() {
  return new InlineKeyboard().text('Cancel', 'flow:cancel');
}

/** Generic paged category keyboard; callback data is "<prefix>:<category>". */
export function categoryKeyboard(prefix, categories, page = 0) {
  const pages = Math.max(1, Math.ceil(categories.length / CATEGORY_PAGE_SIZE));
  const current = Math.min(Math.max(page, 0), pages - 1);
  const slice = categories.slice(current * CATEGORY_PAGE_SIZE, (current + 1) * CATEGORY_PAGE_SIZE);

  const kb = new InlineKeyboard();
  for (const category of slice) {
    kb.text(category, `${prefix}:${category}`).row();
  }
  if (current > 0) kb.text('Prev', `pg:${prefix}:${current - 1}`);
  kb.text(`${current + 1}/${pages}`, 'noop');
  if (current < pages - 1) kb.text('Next', `pg:${prefix}:${current + 1}`);
  kb.row().text('Cancel', 'flow:cancel');
  return kb;
}

export function transactionCategoryKeyboard(type, page = 0) {
  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  return categoryKeyboard(`cat:${type}`, categories, page);
}

export function budgetCategoryKeyboard(page = 0) {
  return categoryKeyboard('bcat', EXPENSE_CATEGORIES, page);
}

export function periodKeyboard() {
  return new InlineKeyboard()
    .text('Today', 'rep:today')
    .text('Last 7 days', 'rep:week')
    .row()
    .text('This month', 'rep:month')
    .text('Last month', 'rep:last_month');
}

export function settingsKeyboard(user) {
  const kb = new InlineKeyboard();
  for (let i = 0; i < CURRENCIES.length; i += 4) {
    for (const code of CURRENCIES.slice(i, i + 4)) {
      kb.text(code === user.currency ? `${code} (on)` : code, `set:cur:${code}`);
    }
    kb.row();
  }
  kb
    .text('Timezone', 'set:tz')
    .text(`Digest: ${user.digestEnabled ? 'on' : 'off'}`, 'set:digest')
    .row()
    .text('Close', 'settings:close');
  return kb;
}

export function listKeyboard(type, current, pages, transactions) {
  const kb = new InlineKeyboard();
  for (const tx of transactions) {
    kb.text(`Delete ${formatMoney(tx.amountMinor)}`, `tx:del:${type}:${tx._id}:ask:${current}`).row();
  }
  if (current > 0) kb.text('Prev', `list:${type}:${current - 1}`);
  kb.text(`${current + 1}/${pages}`, 'noop');
  if (current < pages - 1) kb.text('Next', `list:${type}:${current + 1}`);
  return kb;
}

export function confirmDeleteKeyboard(type, id, page) {
  return new InlineKeyboard()
    .text('Yes, delete it', `tx:del:${type}:${id}:yes:${page}`)
    .text('Keep it', `tx:del:${type}:${id}:no:${page}`);
}

export function budgetsKeyboard(categories) {
  const kb = new InlineKeyboard().text('Set budget', 'budget:add').row();
  for (const category of categories) {
    kb.text(`Remove ${category}`, `budget:rm:${category}`).row();
  }
  kb.text('Menu', 'menu:main');
  return kb;
}

export function undoKeyboard() {
  return new InlineKeyboard()
    .text('Yes, remove it', 'undo:yes')
    .text('Keep it', 'undo:no');
}
