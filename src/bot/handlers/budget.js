import { parseQuickAdd } from '../../utils/parse-amount.js';
import { resolveRange } from '../../utils/dates.js';
import { EXPENSE_CATEGORIES } from '../../utils/categories.js';
import {
  budgetCategoryKeyboard,
  budgetsKeyboard,
  cancelKeyboard,
  mainMenu,
} from '../keyboards.js';
import * as texts from '../texts.js';

/**
 * Monthly budgets per expense category: overview with progress bars,
 * setting new limits and removing existing ones.
 */
export function registerBudgetHandlers(bot, services) {
  async function renderOverview(ctx) {
    const user = ctx.user;
    const { label, from, to } = resolveRange('month', user.timezone);
    const budgets = await services.budgets.list(user.telegramId);
    const totals = await services.transactions.expenseTotalsByCategory(
      user.telegramId,
      from,
      to
    );
    const spentByCategory = new Map(totals.map((t) => [t._id, t.minor]));
    const rows = budgets.map((b) => ({
      category: b.category,
      limitMinor: b.limitMinor,
      spentMinor: spentByCategory.get(b.category) ?? 0,
    }));

    const text = texts.budgetsOverviewText(label, rows, user.currency);
    const markup = budgetsKeyboard(rows.map((r) => r.category));

    if (ctx.callbackQuery) {
      await ctx.editMessageText(text, { parse_mode: 'HTML', reply_markup: markup });
    } else {
      await ctx.reply(text, { parse_mode: 'HTML', reply_markup: markup });
    }
  }

  bot.command('budget', (ctx) => renderOverview(ctx));

  bot.callbackQuery('budget:menu', async (ctx) => {
    await ctx.answerCallbackQuery();
    await renderOverview(ctx);
  });

  bot.callbackQuery('budget:add', async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply('Which category should get a monthly limit?', {
      reply_markup: budgetCategoryKeyboard(0),
    });
  });

  bot.callbackQuery(/^bcat:(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const category = ctx.match[1];
    if (!EXPENSE_CATEGORIES.includes(category)) {
      await ctx.reply(texts.draftLostText());
      return;
    }
    ctx.session.flow = 'budget:limit';
    ctx.session.draft = { budgetCategory: category };
    await ctx.reply(texts.budgetLimitPrompt(category), { reply_markup: cancelKeyboard() });
  });

  bot.callbackQuery(/^budget:rm:(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const category = ctx.match[1];
    await services.budgets.remove(ctx.user.telegramId, category);
    await ctx.reply(texts.budgetRemovedText(category), { parse_mode: 'HTML' });
    await renderOverview(ctx);
  });

  // Monthly limit entry for the category chosen above.
  bot.on('message:text', async (ctx, next) => {
    if (ctx.session.flow !== 'budget:limit') return next();

    const parsed = parseQuickAdd(ctx.message.text);
    if (!parsed.ok) {
      await ctx.reply(texts.invalidAmountText(parsed.reason), {
        reply_markup: cancelKeyboard(),
      });
      return;
    }

    const category = ctx.session.draft.budgetCategory;
    await services.budgets.set(ctx.user.telegramId, category, parsed.minor);
    ctx.session.flow = null;
    ctx.session.draft = {};
    await ctx.reply(texts.budgetSetText(category, parsed.minor, ctx.user.currency), {
      parse_mode: 'HTML',
      reply_markup: mainMenu(),
    });
  });
}
