import { Bot, session } from 'grammy';
import { registerCommandHandlers } from './handlers/commands.js';
import { registerAddHandlers } from './handlers/add.js';
import { registerListHandlers } from './handlers/list.js';
import { registerSearchHandlers } from './handlers/search.js';
import { registerReportHandlers } from './handlers/report.js';
import { registerBudgetHandlers } from './handlers/budget.js';
import { registerSettingsHandlers } from './handlers/settings.js';
import { registerExportHandlers } from './handlers/export.js';
import { registerUndoHandlers } from './handlers/undo.js';
import { registerFallbackHandlers } from './handlers/fallback.js';

/**
 * Assemble the bot: session storage, per-user profile loading and all
 * handler modules. The services object carries repositories and business
 * services so handlers stay thin.
 */
export function createBot(token, services) {
  const bot = new Bot(token);

  bot.use(
    session({
      initial: () => ({ flow: null, draft: {} }),
    })
  );

  bot.use(async (ctx, next) => {
    if (ctx.from && !ctx.from.is_bot) {
      ctx.user = await services.users.findOrCreate({
        telegramId: ctx.from.id,
        username: ctx.from.username ?? null,
        firstName: ctx.from.first_name ?? null,
      });
    }
    return next();
  });

  registerCommandHandlers(bot, services);
  registerAddHandlers(bot, services);
  registerListHandlers(bot, services);
  registerSearchHandlers(bot, services);
  registerReportHandlers(bot, services);
  registerBudgetHandlers(bot, services);
  registerSettingsHandlers(bot, services);
  registerExportHandlers(bot, services);
  registerUndoHandlers(bot, services);
  registerFallbackHandlers(bot, services);

  return bot;
}
