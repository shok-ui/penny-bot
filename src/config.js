import 'dotenv/config';

const TOKEN_RE = /^\d{6,10}:[A-Za-z0-9_-]{30,}$/;

/**
 * Load and validate configuration from environment variables.
 * Throws a descriptive error when a required value is missing or malformed.
 */
export function loadConfig(env = process.env) {
  const errors = [];

  const botToken = (env.BOT_TOKEN || '').trim();
  if (!botToken) {
    errors.push('BOT_TOKEN is required (create a bot with @BotFather to get one)');
  } else if (!TOKEN_RE.test(botToken)) {
    errors.push('BOT_TOKEN looks malformed, expected "<numeric-id>:<secret>"');
  }

  const mongoUri = (env.MONGODB_URI || 'mongodb://127.0.0.1:27017/penny').trim();

  const logLevel = (env.LOG_LEVEL || 'info').trim().toLowerCase();

  let digestHourUtc = Number.parseInt(env.DIGEST_HOUR_UTC ?? '20', 10);
  if (!Number.isInteger(digestHourUtc) || digestHourUtc < 0 || digestHourUtc > 23) {
    errors.push('DIGEST_HOUR_UTC must be an integer between 0 and 23');
    digestHourUtc = 20;
  }

  if (errors.length) {
    throw new Error('Invalid configuration:\n- ' + errors.join('\n- '));
  }

  return { botToken, mongoUri, logLevel, digestHourUtc };
}
