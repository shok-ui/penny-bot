import * as texts from '../texts.js';

/**
 * Catch-all routes for messages that no flow consumed. Registered last so
 * every specific handler gets a chance first.
 */
export function registerFallbackHandlers(bot) {
  bot.on('message:text', async (ctx) => {
    const text = ctx.message.text;
    if (text.startsWith('/')) {
      await ctx.reply(texts.unknownCommandText());
      return;
    }
    await ctx.reply(texts.fallbackText(Boolean(ctx.session.flow)));
  });

  bot.on('message', async (ctx) => {
    await ctx.reply(texts.nonTextMessageText());
  });
}
