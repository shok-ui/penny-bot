import { categoryKeyboard, mainMenu, PAGINATION_CATEGORIES } from '../keyboards.js';
import * as texts from '../texts.js';

/** Basic commands, the main menu and shared callback routes. */
export function registerCommandHandlers(bot, services) {
  bot.command('start', async (ctx) => {
    await ctx.reply(texts.welcomeText(ctx.user.firstName), {
      parse_mode: 'HTML',
      reply_markup: mainMenu(),
    });
  });

  bot.command('help', async (ctx) => {
    await ctx.reply(texts.helpText(), { parse_mode: 'HTML' });
  });

  bot.command('cancel', async (ctx) => {
    ctx.session.flow = null;
    ctx.session.draft = {};
    await ctx.reply('Canceled. Send /add or use the menu any time.', {
      reply_markup: mainMenu(),
    });
  });

  bot.callbackQuery('help:show', async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(texts.helpText(), { parse_mode: 'HTML' });
  });

  bot.callbackQuery('menu:main', async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply('Main menu.', { reply_markup: mainMenu() });
  });

  bot.callbackQuery('noop', (ctx) => ctx.answerCallbackQuery());

  // Generic pagination route shared by every paged category keyboard.
  bot.callbackQuery(/^pg:(.+):(\d+)$/, async (ctx) => {
    const prefix = ctx.match[1];
    const categories = PAGINATION_CATEGORIES[prefix];
    if (!categories) {
      return ctx.answerCallbackQuery();
    }
    await ctx.answerCallbackQuery();
    const markup = categoryKeyboard(prefix, categories, Number(ctx.match[2]));
    await ctx.editMessageReplyMarkup(markup);
  });
}
