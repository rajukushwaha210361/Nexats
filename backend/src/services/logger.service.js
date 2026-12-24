import { env } from '../config/env.js';

const write = (level, message, meta = {}) => {
  const entry = {
    level,
    timestamp: new Date().toISOString(),
    env: env.nodeEnv,
    message,
    ...(Object.keys(meta).length > 0 ? { meta } : {}),
  };

  if (env.nodeEnv === 'test') {
    return;
  }

  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
};

export const logger = {
  info: (message, meta) => write('info', message, meta),
  warn: (message, meta) => write('warn', message, meta),
  error: (message, meta) => write('error', message, meta),
};
