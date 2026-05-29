'use strict';

const fs = require('fs');
const path = require('path');
const chalk = require('chalk');
const policy = require('./policy');
const git = require('./git');

const c = {
  ok: (s) => chalk.green('✓ ' + s),
  err: (s) => chalk.red('✗ ' + s),
  warn: (s) => chalk.yellow('⚠ ' + s),
  info: (s) => chalk.blue('ℹ ' + s),
  dim: (s) => chalk.dim(s),
  bold: (s) => chalk.bold(s),
  branchType: (kind) => {
    const map = {
      feature: chalk.blue,
      hotfix: chalk.red,
      refactor: chalk.magenta,
      production: chalk.bold,
      prerelease: chalk.yellow,
      integration: chalk.green,
    };
    return (map[kind] || chalk.dim)(kind);
  },
  commitType: (type) => {
    const colors = {
      feat: chalk.green, fix: chalk.red, docs: chalk.cyan,
      style: chalk.magenta, refactor: chalk.yellow, perf: chalk.blue,
      test: chalk.white, chore: chalk.dim,
    };
    return (colors[type] || chalk.dim)(type);
  },
};

function header(title) {
  console.log(chalk.bold.underline(title));
  console.log();
}

function branchStatus(branch, config) {
  const kind = policy.classifyBranch(branch, config);
  const label = c.branchType(kind);
  console.log(`${c.bold('branch:')}  ${branch}  ${label}`);
}

function step(text) {
  console.log(c.dim(`  → ${text}`));
}

function done(text) {
  console.log(c.ok(text));
}

function divider() {
  console.log(c.dim('─'.repeat(50)));
}

function opLog(cwd, action, detail) {
  try {
    const user = git.gitUser(cwd) || 'unknown';
    const logDir = path.join(cwd, '.rail', 'logs');
    fs.mkdirSync(logDir, { recursive: true });
    const logFile = path.join(logDir, 'operations.log');
    const entry = `${new Date().toISOString()} | ${user} | ${action} | ${detail}\n`;
    fs.appendFileSync(logFile, entry);
  } catch (_) {
    // logging is best-effort; never crash the command
  }
}

module.exports = { c, header, branchStatus, step, done, divider, opLog };
