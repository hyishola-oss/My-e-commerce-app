import { env } from '../config/env.js';

const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };
const threshold = env.isProd ? LEVELS.info : LEVELS.debug;

function log(level, message, meta) {
  if (LEVELS[level] > threshold) return;
  const time = new Date().toISOString();
  // JSON lines in production (easy to search in Railway logs), readable text in dev.
  const line = env.isProd
    ? JSON.stringify({ level, time, message, ...meta })
    : `${time} ${level.toUpperCase().padEnd(5)} ${message}${meta ? ' ' + JSON.stringify(meta) : ''}`;
  (level === 'error' ? console.error : console.log)(line);
}

export const logger = {
  error: (m, meta) => log('error', m, meta),
  warn: (m, meta) => log('warn', m, meta),
  info: (m, meta) => log('info', m, meta),
  debug: (m, meta) => log('debug', m, meta),
};
