
import { mainMenu, undoKeyboard } from '../keyboards.js';
import * as texts from '../texts.js';

/** Revert the most recent transaction after an explicit confirmation. */
export function registerUndoHandlers(bot, services) {
  async function run(ctx) {
    const last = await services.transactions.findLast(ctx.user.telegramId);
    if (!last) {
      await ctx.reply(texts.undoNothingText(), { reply_markup: mainMenu() });
      return;
    }
    await ctx.reply(texts.undoConfirmText(last, ctx.user.currency, ctx.user.timezone), {
      parse_mode: 'HTML',
      reply_markup: undoKeyboard(),
    });
  }

  bot.command('undo', (ctx) => run(ctx));

  bot.callbackQuery('undo:yes', async (ctx) => {
    await ctx.answerCallbackQuery();
    const removed = await services.tx.undoLast(ctx.user.telegramId);
    if (!removed) {
      await ctx.reply(texts.undoNothingText(), { reply_markup: mainMenu() });
      return;
    }
    await ctx.reply(texts.undoDoneText(removed, ctx.user.currency), {
      parse_mode: 'HTML',
      reply_markup: mainMenu(),
    });
  });

  bot.callbackQuery('undo:no', async (ctx) => {
    await ctx.answerCallbackQuery();
    ctx.session.draft = {};
    await ctx.reply('Kept. Nothing was changed.', { reply_markup: mainMenu() });
  });
}
