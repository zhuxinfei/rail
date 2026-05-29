'use strict';

const fs = require('fs');
const path = require('path');
const { input, confirm: confirmPrompt } = require('@inquirer/prompts');
const git = require('../git');
const { displayName } = require('../name');
const { c, done, header } = require('../output');

function detectPlatform(cwd) {
  if (!git.hasRemote(cwd)) return null;
  try {
    const url = git.captureGit(['remote', 'get-url', 'origin'], cwd);
    if (url.includes('github.com')) return 'github';
    if (url.includes('gitlab.com') || url.includes('gitlab.')) return 'gitlab';
  } catch (_) {}
  return null;
}

function writeGitHubAction(cwd, config) {
  const dir = path.join(cwd, '.github', 'workflows');
  fs.mkdirSync(dir, { recursive: true });

  const workflow = `name: Rail Policy Check

on:
  pull_request:
    branches: [${config.branches.integration}, ${config.branches.prerelease}, ${config.branches.production}]

jobs:
  rail-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0

      - uses: actions/setup-node@v4
        with:
          node-version: 18

      - name: Install Rail
        run: npm install -g rail-git

      - name: Policy Check
        run: |
          rail ci --source \${{ github.head_ref }} --target \${{ github.base_ref }} --range origin/\${{ github.base_ref }}..HEAD
`;

  fs.writeFileSync(path.join(dir, 'rail.yml'), workflow);
}

function writeGitLabCI(cwd, config) {
  const snippet = `
rail-policy-check:
  image: node:18
  before_script:
    - npm install -g rail-git
  script:
    - rail ci --source \$CI_MERGE_REQUEST_SOURCE_BRANCH_NAME --target \$CI_MERGE_REQUEST_TARGET_BRANCH_NAME --range origin/\$CI_MERGE_REQUEST_TARGET_BRANCH_NAME..HEAD
  only:
    - merge_requests
`;
  const ciFile = path.join(cwd, '.gitlab-ci.yml');
  if (!fs.existsSync(ciFile)) {
    fs.writeFileSync(ciFile, snippet.trim() + '\n');
  }
}

function showGuard(platform, config) {
  const { integration, prerelease, production } = config.branches;

  console.log(`\n${c.bold('🔒 配置分支保护规则（需仓库管理员操作一次）：')}`);
  if (platform === 'github') {
    console.log(c.dim(`  Settings → Branches → 为 ${production}/${prerelease}/${integration} 添加保护`));
    console.log(c.dim(`  勾选 "Require a pull request" + "Require status checks: Rail Policy Check"`));
  } else if (platform === 'gitlab') {
    console.log(c.dim(`  Settings → Repository → Protected branches → ${production}/${prerelease}: No one can push`));
  } else {
    console.log(c.dim(`  确保 ${production}/${prerelease}/${integration} 不能直接 push，必须通过 PR/MR`));
  }
}

async function run({ cwd, config, flags }) {
  if (!git.isGitRepository(cwd)) {
    console.error(displayName + ' must be run inside a Git repository.');
    process.exit(1);
  }

  header(`🚂 ${displayName} — 团队分支管理助手`);

  const defaultBranch = git.currentBranch(cwd) || 'main';
  const production = flags.interactive === false ? defaultBranch
    : await input({ message: '主干分支？', default: defaultBranch });
  const prerelease = flags.interactive === false ? 'pre'
    : await input({ message: '预发布分支？', default: 'pre' });
  const integration = flags.interactive === false ? 'dev'
    : await input({ message: '测试分支？', default: 'dev' });

  const dir = path.join(cwd, '.rail');
  fs.mkdirSync(dir, { recursive: true });
  const conf = {
    branches: { production, prerelease, integration },
    workBranchTypes: ['feature', 'hotfix', 'refactor'],
    requireCleanWorktree: true,
  };
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(conf, null, 2) + '\n');

  installHooks(cwd);

  const platform = detectPlatform(cwd);
  if (platform === 'github') writeGitHubAction(cwd, conf);
  else if (platform === 'gitlab') writeGitLabCI(cwd, conf);
  else writeGitHubAction(cwd, conf);

  done(`配置已创建: ${production} / ${prerelease} / ${integration}`);
  if (platform === 'github') done('CI: .github/workflows/rail.yml');
  else if (platform === 'gitlab') done('CI: .gitlab-ci.yml');

  showGuard(platform || 'unknown', conf);

  if (flags.interactive !== false) {
    const ok = await confirmPrompt({
      message: '提交配置文件？',
      default: true,
    });
    if (ok) {
      git.stageAll(cwd);
      git.runGit(['commit', '-m', 'chore: init rail workflow guard'], { cwd });
      done('已提交');
    }
  }
}

function installHooks(cwd) {
  const hookDir = path.join(cwd, '.git', 'hooks');
  fs.mkdirSync(hookDir, { recursive: true });

  const commitScript = path.resolve(__dirname, '..', '..', 'hooks', 'commit-msg.js')
    .replace(/\\/g, '/').replace(/"/g, '\\"');
  const prePushScript = path.resolve(__dirname, '..', '..', 'hooks', 'pre-push.js')
    .replace(/\\/g, '/').replace(/"/g, '\\"');

  fs.writeFileSync(path.join(hookDir, 'commit-msg'),
    `#!/bin/sh\nnode "${commitScript}" "$1"\n`);
  fs.writeFileSync(path.join(hookDir, 'pre-push'),
    `#!/bin/sh\nnode "${prePushScript}"\n`);

  try {
    fs.chmodSync(path.join(hookDir, 'commit-msg'), 0o755);
    fs.chmodSync(path.join(hookDir, 'pre-push'), 0o755);
  } catch (_) {}
}

module.exports = { run };
