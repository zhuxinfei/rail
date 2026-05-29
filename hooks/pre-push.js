#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { loadConfig } = require('../src/config');
const { classifyBranch } = require('../src/policy');
const git = require('../src/git');

const cwd = process.cwd();
const config = loadConfig(cwd);
const branch = git.currentBranch(cwd);
const kind = classifyBranch(branch, config);

if (process.env.RAIL_CONTROLLED_PUSH === '1') {
  process.exit(0);
}

if (kind === 'integration') {
  console.error('Pushing dev directly is blocked by Rail. Use rail ship or rail sync-dev.');
  process.exit(1);
}

// Log push for traceability
const user = git.gitUser(cwd) || 'unknown';
const logDir = path.join(cwd, '.rail', 'logs');
try { fs.mkdirSync(logDir, { recursive: true }); } catch (_) {}
const logFile = path.join(logDir, 'push.log');
const entry = `${new Date().toISOString()} | ${user} | ${branch} | ${kind}\n`;
fs.appendFileSync(logFile, entry);
