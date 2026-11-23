import { loadConfig } from './config.js';
import { logger } from './logger.js';
import { connectMongo } from './db/mongo.js';
import { createUserRepo } from './db/repositories/users.js';
import { createTransactionRepo } from './db/repositories/transactions.js';
import { createBudgetRepo } from './db/repositories/budgets.js';
import { createTransactionService } from './services/transaction-service.js';
import { createReportService } from './services/report-service.js';
import { startDigestScheduler } from './services/digest.js';
import { createBot } from './bot/bot.js';

async function main() {
  const config = loadConfig();
  logger.level = config.logLevel;

  const { client, collections } = await connectMongo(config.mongoUri);
  logger.info('connected to mongodb');

  const transactionRepo = createTransactionRepo(collections);
  const budgetRepo = createBudgetRepo(collections);
  const services = {
    logger,
    users: createUserRepo(collections),
    transactions: transactionRepo,
    budgets: budgetRepo,
    tx: createTransactionService({ transactions: transactionRepo, budgets: budgetRepo, logger }),
    reports: createReportService({ transactions: transactionRepo }),
  };

  const bot = createBot(config.botToken, services);

  bot.catch((err) => {
    logger.error(
      {
        err: err.error?.message || err.message,
        updateId: err.ctx?.update?.update_id,
      },
      'unhandled bot error'
    );
  });

  const digest = startDigestScheduler({
    bot,
    users: services.users,
    reports: services.reports,
    logger,
    hourUtc: config.digestHourUtc,
  });

  await bot.init();
  await bot.start({
    onStart: (me) => logger.info({ username: me.username }, 'bot started (long polling)'),
  });

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'shutting down');
    digest.stop();
    try {
      await bot.stop();
    } catch {
      // The polling loop may already be gone; nothing else to do here.
    }
    await client.close();
    process.exit(0);
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.fatal({ err: err.message }, 'failed to start');
  process.exit(1);
});
