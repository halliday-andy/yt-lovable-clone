/**
 * Centralized logging system for Haiya.ai
 * Logs errors and events to both console and file system
 */

import { appendFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

const LOG_DIR = join(process.cwd(), 'logs');
const ERROR_LOG = join(LOG_DIR, 'errors.log');
const WORKER_LOG = join(LOG_DIR, 'worker.log');
const APP_LOG = join(LOG_DIR, 'app.log');

// Ensure logs directory exists
if (!existsSync(LOG_DIR)) {
  mkdirSync(LOG_DIR, { recursive: true });
}

type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';
type LogContext = 'APP' | 'WORKER' | 'API' | 'UPLOAD' | 'PROCESSING';

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  context: LogContext;
  message: string;
  data?: any;
  error?: Error;
}

function formatLogEntry(entry: LogEntry): string {
  const { timestamp, level, context, message, data, error } = entry;
  let log = `[${timestamp}] [${level}] [${context}] ${message}`;

  if (data) {
    log += `\n  Data: ${JSON.stringify(data, null, 2)}`;
  }

  if (error) {
    log += `\n  Error: ${error.message}`;
    if (error.stack) {
      log += `\n  Stack: ${error.stack}`;
    }
  }

  return log + '\n';
}

function writeToFile(filePath: string, entry: LogEntry) {
  try {
    const formatted = formatLogEntry(entry);
    appendFileSync(filePath, formatted, 'utf8');
  } catch (err) {
    console.error('Failed to write to log file:', err);
  }
}

export const logger = {
  info(context: LogContext, message: string, data?: any) {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: 'INFO',
      context,
      message,
      data,
    };

    console.log(`[${context}] ${message}`, data || '');
    writeToFile(APP_LOG, entry);
  },

  warn(context: LogContext, message: string, data?: any) {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: 'WARN',
      context,
      message,
      data,
    };

    console.warn(`[${context}] ⚠️  ${message}`, data || '');
    writeToFile(APP_LOG, entry);
  },

  error(context: LogContext, message: string, error?: Error, data?: any) {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: 'ERROR',
      context,
      message,
      error,
      data,
    };

    console.error(`[${context}] ❌ ${message}`, error || '', data || '');
    writeToFile(ERROR_LOG, entry);
    writeToFile(APP_LOG, entry);
  },

  debug(context: LogContext, message: string, data?: any) {
    if (process.env.NODE_ENV === 'development') {
      const entry: LogEntry = {
        timestamp: new Date().toISOString(),
        level: 'DEBUG',
        context,
        message,
        data,
      };

      console.debug(`[${context}] 🔍 ${message}`, data || '');
      writeToFile(APP_LOG, entry);
    }
  },

  worker: {
    info(message: string, data?: any) {
      const entry: LogEntry = {
        timestamp: new Date().toISOString(),
        level: 'INFO',
        context: 'WORKER',
        message,
        data,
      };

      console.log(`[WORKER] ${message}`, data || '');
      writeToFile(WORKER_LOG, entry);
      writeToFile(APP_LOG, entry);
    },

    error(message: string, error?: Error, data?: any) {
      const entry: LogEntry = {
        timestamp: new Date().toISOString(),
        level: 'ERROR',
        context: 'WORKER',
        message,
        error,
        data,
      };

      console.error(`[WORKER] ❌ ${message}`, error || '', data || '');
      writeToFile(ERROR_LOG, entry);
      writeToFile(WORKER_LOG, entry);
      writeToFile(APP_LOG, entry);
    },
  },
};

// Export log file paths for reading
export const LOG_FILES = {
  ERROR: ERROR_LOG,
  WORKER: WORKER_LOG,
  APP: APP_LOG,
  DIR: LOG_DIR,
};
