/** Default categories and supported currencies. */

export const EXPENSE_CATEGORIES = [
  'Food',
  'Groceries',
  'Transport',
  'Housing',
  'Shopping',
  'Entertainment',
  'Health',
  'Education',
  'Other',
];

export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Investment', 'Gift', 'Other'];

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'TRY', 'AED', 'IRR', 'INR', 'JPY'];

export const CATEGORY_PAGE_SIZE = 6;

export function categoriesFor(type) {
  return type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

export function isKnownCategory(type, category) {
  return categoriesFor(type).includes(category);
}
