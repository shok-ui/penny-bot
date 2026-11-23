import { CURRENCIES } from '../../utils/categories.js';
import { isValidTimezone } from '../../utils/dates.js';
import { cancelKeyboard, mainMenu, settingsKeyboard } from '../keyboards.js';
import * as texts from '../texts.js';

/**
 * User settings: display currency, timezone and the daily digest toggle.
 */
export function registerSettingsHandlers(bot, services) {
  async function render(ctx) {
    const text = texts.settingsText(ctx.user);
    const markup = settingsKeyboard(ctx.user);
    if (ctx.callbackQuery) {
      await ctx.editMessageText(text, { parse_mode: 'HTML', reply_markup: markup });
    } else {
      await ctx.reply(text, { parse_mode: 'HTML', reply_markup: markup });
    }
  }

  bot.command('settings', (ctx) => render(ctx));

  bot.callbackQuery('settings:menu', async (ctx) => {
    await ctx.answerCallbackQuery();
    await render(ctx);
  });

  bot.callbackQuery('settings:close', async (ctx) => {
    await ctx.answerCallbackQuery();
    ctx.session.flow = null;
    await ctx.reply('Settings closed.', { reply_markup: mainMenu() });
  });

  bot.callbackQuery(new RegExp(`^set:cur:(${CURRENCIES.join('|')})$`), async (ctx) => {
    await ctx.answerCallbackQuery();
    ctx.user = await services.users.updateSettings(ctx.user.telegramId, {
      currency: ctx.match[1],
    });
    await render(ctx);
  });

  bot.callbackQuery('set:tz', async (ctx) => {
    await ctx.answerCallbackQuery();
    ctx.session.flow = 'settings:timezone';
    await ctx.reply(texts.timezonePrompt(), { reply_markup: cancelKeyboard() });
  });

  bot.callbackQuery('set:digest', async (ctx) => {
    await ctx.answerCallbackQuery();
    ctx.user = await services.users.updateSettings(ctx.user.telegramId, {
      digestEnabled: !ctx.user.digestEnabled,
    });
    await ctx.reply(texts.digestToggledText(ctx.user.digestEnabled));
    await render(ctx);
  });

  // Timezone entry as an IANA name.
  bot.on('message:text', async (ctx, next) => {
    if (ctx.session.flow !== 'settings:timezone') return next();

    const tz = ctx.message.text.trim();
    if (!isValidTimezone(tz)) {
      await ctx.reply(texts.invalidTimezoneText(tz), { reply_markup: cancelKeyboard() });
      return;
    }

    ctx.user = await services.users.updateSettings(ctx.user.telegramId, { timezone: tz });
    ctx.session.flow = null;
    await ctx.reply(texts.timezoneSavedText(tz), {
      parse_mode: 'HTML',
      reply_markup: mainMenu(),
    });
  });
}
