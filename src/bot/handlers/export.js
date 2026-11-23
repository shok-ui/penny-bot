import { InputFile } from 'grammy';
import dayjs from 'dayjs';
import { transactionsToCsv } from '../../services/csv.js';
import { mainMenu } from '../keyboards.js';
import * as texts from '../texts.js';

const EXPORT_LIMIT = 1000;

/** Export the most recent transactions as a downloadable CSV document. */
export function registerExportHandlers(bot, services) {
  async function run(ctx) {
    const userId = ctx.user.telegramId;
    const total = await services.transactions.count(userId);
    if (!total) {
      await ctx.reply(texts.exportEmptyText(), { reply_markup: mainMenu() });
      return;
    }

    const limit = Math.min(total, EXPORT_LIMIT);
    const rows = await services.transactions.list(userId, { limit, skip: 0 });
    const csv = transactionsToCsv(
      [...rows].reverse().map((tx) => ({
        date: tx.occurredAt,
        type: tx.type,
        category: tx.category,
        amountMinor: tx.amountMinor,
        currency: ctx.user.currency,
        note: tx.note,
      }))
    );

    const filename = `penny-transactions-${dayjs().format('YYYYMMDD-HHmm')}.csv`;
    await ctx.replyWithDocument(
      new InputFile(Buffer.from(csv, 'utf8'), filename),
      { caption: texts.exportSentText(limit) }
    );
  }

  bot.command('export', (ctx) => run(ctx));

  bot.callbackQuery('export:run', async (ctx) => {
    await ctx.answerCallbackQuery();
    await run(ctx);
  });
}
