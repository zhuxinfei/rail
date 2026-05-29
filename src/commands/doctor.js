'use strict';

const fs = require('fs');
const path = require('path');
const git = require('../git');
const { c, done } = require('../output');

async function run({ cwd, config, flags }) {
  const checks = [];

  checks.push({ name: 'Git 仓库', ok: git.isGitRepository(cwd) });

  const required = Object.values(config.branches);
  const missingBranches = required.filter(b => !git.hasBranch(b, cwd));
  checks.push({ name: '必要分支', ok: !missingBranches.length,
    detail: missingBranches.length ? `缺少: ${missingBranches.join(', ')}` : '' });

  const hasRemote = git.hasRemote(cwd);
  checks.push({ name: '远程仓库', ok: hasRemote, warn: !hasRemote, detail: hasRemote ? '' : '未配置（本地模式）' });

  const configPath = path.join(cwd, '.rail', 'config.json');
  checks.push({ name: 'Rail 配置', ok: fs.existsSync(configPath) });

  const commitHook = path.join(cwd, '.git', 'hooks', 'commit-msg');
  const prePushHook = path.join(cwd, '.git', 'hooks', 'pre-push');
  checks.push({ name: 'Git Hooks', ok: fs.existsSync(commitHook) && fs.existsSync(prePushHook),
    detail: !fs.existsSync(commitHook) ? '缺少 commit-msg' : !fs.existsSync(prePushHook) ? '缺少 pre-push' : '' });

  let hasCritical = false;
  for (const check of checks) {
    const isWarn = check.warn;
    const status = check.ok ? c.ok('ok') : isWarn ? c.warn('warn') : c.err('fail');
    if (!check.ok && !isWarn) hasCritical = true;
    console.log(`${status}  ${check.name}${check.detail ? '  ' + c.dim(check.detail) : ''}`);
  }

  if (!hasCritical) done('一切正常');
  else { console.log(c.warn('部分检查未通过，请修复后重试。')); process.exit(1); }
}

module.exports = { run };
