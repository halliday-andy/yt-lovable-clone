#!/usr/bin/env node
/**
 * View application logs
 * Usage:
 *   node view-logs.mjs              # Show all logs
 *   node view-logs.mjs errors       # Show only errors
 *   node view-logs.mjs worker       # Show only worker logs
 *   node view-logs.mjs tail         # Tail all logs (live updates)
 */

import { readFileSync, existsSync, watchFile } from 'fs';
import { join } from 'path';

const LOG_DIR = join(process.cwd(), 'logs');
const ERROR_LOG = join(LOG_DIR, 'errors.log');
const WORKER_LOG = join(LOG_DIR, 'worker.log');
const APP_LOG = join(LOG_DIR, 'app.log');

const command = process.argv[2] || 'all';

function readLog(filePath, label) {
  if (!existsSync(filePath)) {
    console.log(`📄 ${label}: No logs yet\n`);
    return '';
  }

  const content = readFileSync(filePath, 'utf8');
  if (content.trim().length === 0) {
    console.log(`📄 ${label}: Empty\n`);
    return '';
  }

  console.log(`\n${'='.repeat(60)}`);
  console.log(`📄 ${label}`);
  console.log('='.repeat(60));
  console.log(content);
  return content;
}

function tailLog(filePath, label) {
  console.log(`\n👁️  Tailing ${label}... (Ctrl+C to stop)\n`);

  if (!existsSync(filePath)) {
    console.log(`No logs yet at: ${filePath}`);
    return;
  }

  // Show existing content first
  const existing = readFileSync(filePath, 'utf8');
  if (existing.trim()) {
    console.log(existing);
  }

  // Watch for changes
  let lastSize = existing.length;

  watchFile(filePath, { interval: 500 }, (curr, prev) => {
    if (curr.size > lastSize) {
      const content = readFileSync(filePath, 'utf8');
      const newContent = content.slice(lastSize);
      process.stdout.write(newContent);
      lastSize = curr.size;
    }
  });
}

switch (command) {
  case 'errors':
    readLog(ERROR_LOG, 'ERROR LOG');
    break;

  case 'worker':
    readLog(WORKER_LOG, 'WORKER LOG');
    break;

  case 'tail':
    tailLog(APP_LOG, 'ALL LOGS');
    break;

  case 'tail-errors':
    tailLog(ERROR_LOG, 'ERROR LOG');
    break;

  case 'tail-worker':
    tailLog(WORKER_LOG, 'WORKER LOG');
    break;

  case 'all':
  default:
    readLog(ERROR_LOG, 'ERRORS');
    readLog(WORKER_LOG, 'WORKER LOGS');
    readLog(APP_LOG, 'ALL LOGS');
    break;
}

console.log('\n📂 Log files location:', LOG_DIR);
console.log('\nCommands:');
console.log('  node view-logs.mjs              # Show all logs');
console.log('  node view-logs.mjs errors       # Show only errors');
console.log('  node view-logs.mjs worker       # Show only worker logs');
console.log('  node view-logs.mjs tail         # Tail all logs (live)');
console.log('  node view-logs.mjs tail-errors  # Tail error log');
console.log('  node view-logs.mjs tail-worker  # Tail worker log\n');
