import { parseQuickAdd } from '../../utils/parse-amount.js';
import {
  cancelKeyboard,
  mainMenu,
  transactionCategoryKeyboard,
  typeChoiceKeyboard,
} from '../keyboards.js';
import * as texts from '../texts.js';

/**
 * The /add flow: amount entry (with note), type choice and category
 * selection. A draft is kept in the session until the record is saved.
 */
export function registerAddHandlers(bot, services) {
  bot.command('add', async (ctx) => {
    const argText = ctx.message.text.split(/\s+/).slice(1).join(' ');
    await startAdd(ctx, argText);
  });

  bot.callbackQuery('add:new', async (ctx) => {
    await ctx.answerCallbackQuery();
    await startAdd(ctx, '');
  });

  bot.callbackQuery('flow:cancel', async (ctx) => {
    await ctx.answerCallbackQuery();
    ctx.session.flow = null;
    ctx.session.draft = {};
    await ctx.reply('Canceled. Send /add or use the menu any time.', {
      reply_markup: mainMenu(),
    });
  });

  bot.callbackQuery(/^type:(expense|income)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    ctx.session.draft.type = ctx.match[1];
    if (ctx.session.draft.minor) {
      return askCategory(ctx);
    }
    ctx.session.flow = 'add';
    await ctx.reply(texts.amountPrompt(ctx.session.draft.type), {
      reply_markup: cancelKeyboard(),
    });
  });

  bot.callbackQuery(/^cat:(expense|income):(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const draft = ctx.session.draft || {};
    if (!draft.minor) {
      ctx.session.flow = null;
      await ctx.reply(texts.draftLostText());
      return;
    }

    const { transaction, budget } = await services.tx.add({
      userId: ctx.user.telegramId,
      type: ctx.match[1],
      category: ctx.match[2],
      amountMinor: draft.minor,
      note: draft.note || '',
      timezone: ctx.user.timezone,
    });

    ctx.session.flow = null;
    ctx.session.draft = {};
    await ctx.reply(texts.savedText(transaction, budget, ctx.user.currency), {
      parse_mode: 'HTML',
      reply_markup: mainMenu(),
    });
  });

  // Amount entry while the add flow is waiting for one.
  bot.on('message:text', async (ctx, next) => {
    if (ctx.session.flow !== 'add') return next();

    const parsed = parseQuickAdd(ctx.message.text);
    if (!parsed.ok) {
      await ctx.reply(texts.invalidAmountText(parsed.reason), {
        reply_markup: cancelKeyboard(),
      });
      return;
    }
    ctx.session.draft.minor = parsed.minor;
    ctx.session.draft.note = parsed.note;
    await askCategory(ctx);
  });
}

async function startAdd(ctx, argText) {
  ctx.session.flow = null;
  ctx.session.draft = {};

  const parsed = parseQuickAdd(argText);
  if (parsed.ok) {
    ctx.session.draft.minor = parsed.minor;
    ctx.session.draft.note = parsed.note;
  }
  await ctx.reply('What are you adding?', { reply_markup: typeChoiceKeyboard() });
}

async function askCategory(ctx) {
  ctx.session.flow = 'category';
  await ctx.reply(texts.categoryPrompt(ctx.session.draft.type), {
    reply_markup: transactionCategoryKeyboard(ctx.session.draft.type, 0),
  });
}
