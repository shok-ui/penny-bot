import pino from 'pino';

/** Application-wide structured logger. */
export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  base: undefined,
});
