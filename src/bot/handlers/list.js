import { confirmDeleteKeyboard, listKeyboard, mainMenu } from '../keyboards.js';
import * as texts from '../texts.js';

const PAGE_SIZE = 5;

/**
 * Browsing recorded transactions with pagination and per-row deletion.
 */
export function registerListHandlers(bot, services) {
  async function render(ctx, type, page) {
    const userId = ctx.user.telegramId;
    const total = await services.transactions.count(userId, type);
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const current = Math.min(Math.max(page, 0), pages - 1);
    const rows = await services.transactions.list(userId, {
      type,
      limit: PAGE_SIZE,
      skip: current * PAGE_SIZE,
    });

    const isCallback = Boolean(ctx.callbackQuery);
    if (!rows.length) {
      const emptyText = texts.emptyListText(type);
      if (isCallback) {
        await ctx.editMessageText(emptyText, { reply_markup: mainMenu() });
      } else {
        await ctx.reply(emptyText, { reply_markup: mainMenu() });
      }
      return;
    }

    const body = rows
      .map((tx) => texts.transactionLine(tx, ctx.user.currency, ctx.user.timezone))
      .join('\n');
    const text = `${texts.listHeader(type, current, pages, total)}\n${body}`;
    const options = { parse_mode: 'HTML', reply_markup: listKeyboard(type, current, pages, rows) };

    if (isCallback) {
      await ctx.editMessageText(text, options);
    } else {
      await ctx.reply(text, options);
    }
  }

  bot.command('expenses', (ctx) => render(ctx, 'expense', 0));
  bot.command('income', (ctx) => render(ctx, 'income', 0));

  bot.callbackQuery(/^list:(expense|income):(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    await render(ctx, ctx.match[1], Number(ctx.match[2]));
  });

  bot.callbackQuery(/^tx:del:(expense|income):([0-9a-fA-F]{24}):(ask|yes|no):(\d+)$/, async (ctx) => {
    const [, type, id, action, pageRaw] = ctx.match;
    const page = Number(pageRaw);

    if (action === 'ask') {
      await ctx.answerCallbackQuery();
      await ctx.editMessageReplyMarkup(
        confirmDeleteKeyboard(type, id, page)
      );
      return;
    }

    if (action === 'no') {
      await ctx.answerCallbackQuery('Kept');
      await render(ctx, type, page);
      return;
    }

    const deleted = await services.transactions.deleteById(ctx.user.telegramId, id);
    await ctx.answerCallbackQuery(deleted ? 'Deleted' : 'Not found');
    if (deleted) {
      await render(ctx, type, page);
    }
  });
}
