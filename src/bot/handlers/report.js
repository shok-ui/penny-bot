import { renderReport } from '../../utils/format.js';
import { PERIODS } from '../../utils/dates.js';
import { periodKeyboard } from '../keyboards.js';

/** Period reports with category breakdowns. */
export function registerReportHandlers(bot, services) {
  bot.command('report', async (ctx) => {
    await ctx.reply('Which period?', { reply_markup: periodKeyboard() });
  });

  bot.callbackQuery('report:menu', async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply('Which period?', { reply_markup: periodKeyboard() });
  });

  bot.callbackQuery(/^rep:(today|week|month|last_month)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!PERIODS.includes(ctx.match[1])) {
      return;
    }
    const summary = await services.reports.getPeriodSummary(
      ctx.user.telegramId,
      ctx.match[1],
      ctx.user.timezone
    );
    await ctx.reply(renderReport(summary, ctx.user.currency), { parse_mode: 'HTML' });
  });
}
