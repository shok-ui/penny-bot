import * as texts from '../texts.js';

const SEARCH_LIMIT = 20;

/**
 * Free-text lookup over the user's notes: /search <keyword>.
 * Read-only, so it works without any dialog state or keyboards.
 */
export function registerSearchHandlers(bot, services) {
  bot.command('search', async (ctx) => {
    const query = (ctx.match ?? '').trim();
    const userId = ctx.user.telegramId;

    if (!query) {
      await ctx.reply(texts.searchUsageText());
      return;
    }
    if (query.length < 2) {
      await ctx.reply(texts.searchTooShortText());
      return;
    }

    // One extra row tells the user there are more matches beyond the limit.
    const rows = await services.transactions.search(userId, query, {
      limit: SEARCH_LIMIT + 1,
    });
    const shown = rows.slice(0, SEARCH_LIMIT);

    if (!shown.length) {
      await ctx.reply(texts.searchEmptyText(query));
      return;
    }

    const body = shown
      .map((tx) => texts.transactionLine(tx, ctx.user.currency, ctx.user.timezone))
      .join('\n');
    const header = texts.searchHeader(query, shown.length, SEARCH_LIMIT);
    await ctx.reply(`${header}\n${body}`, { parse_mode: 'HTML' });
  });
}
