import { renderReport } from '../utils/format.js';

/**
 * Daily digest scheduler.
 *
 * Once per day, at a configurable UTC hour, a month-to-date summary is sent
 * to every user that enabled the digest in /settings.
 */
export function startDigestScheduler({ bot, users, reports, logger, hourUtc = 20 }) {
  const state = { timer: null, nextRun: null };

  /** Send the digest immediately to all opted-in users. Returns sent count. */
  async function runDigest(now = new Date()) {
    const recipients = await users.findDigestUsers();
    let sent = 0;
    for (const user of recipients) {
      try {
        const summary = await reports.getPeriodSummary(
          user.telegramId,
          'month',
          user.timezone,
          now
        );
        const text = 'Monthly digest (so far)\n\n' + renderReport(summary, user.currency);
        await bot.api.sendMessage(user.telegramId, text, { parse_mode: 'HTML' });
        sent += 1;
      } catch (err) {
        logger.warn({ err: err.message, userId: user.telegramId }, 'digest delivery failed');
      }
    }
    logger.info({ recipients: recipients.length, sent }, 'digest run finished');
    return sent;
  }

  /** Schedule the next run and keep re-scheduling after each one. */
  function schedule() {
    const now = new Date();
    const next = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hourUtc, 0, 0)
    );
    if (next.getTime() <= now.getTime()) {
      next.setUTCDate(next.getUTCDate() + 1);
    }
    state.nextRun = next;
    state.timer = setTimeout(async () => {
      try {
        await runDigest();
      } catch (err) {
        logger.error({ err: err.message }, 'digest run failed');
      }
      schedule();
    }, next.getTime() - now.getTime());
    return next;
  }

  schedule();

  return {
    runDigest,
    stop: () => {
      if (state.timer) clearTimeout(state.timer);
    },
    nextRunAt: () => state.nextRun,
  };
}
