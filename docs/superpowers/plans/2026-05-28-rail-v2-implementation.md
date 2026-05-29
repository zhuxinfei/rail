# Rail v0.2.0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform Rail from a CLI argument wrapper into an interactive guided Git workflow assistant with terminal UI and web dashboard.

**Architecture:** Keep policy.js + git.js as the core engine. Add types.js (type system), output.js (terminal formatting). Rewrite cli.js as a command router dispatching to src/commands/*.js. Add server.js for the web dashboard. Two new dependencies: @inquirer/prompts, chalk.

**Tech Stack:** Node.js >= 18, @inquirer/prompts (interactive prompts), chalk (terminal colors), zero-dependency HTTP server for dashboard.

---

## File Structure

| File | Action | Responsibility |
|------|--------|---------------|
| `src/types.js` | CREATE | Type definitions, labels, default commit message templates |
| `src/output.js` | CREATE | Terminal formatting: colors, boxes, tables, spinners |
| `src/config.js` | MODIFY | Add type config defaults |
| `src/policy.js` | MODIFY | Add refactor branch type, new branch name validation |
| `src/git.js` | MODIFY | Add stageAll, getBranches, getCommitLog, getDiffSummary, deleteBranch, getMergeBase, getBranchHistory |
| `src/cli.js` | REWRITE | Commander-style router dispatching to commands/ |
| `src/commands/start.js` | CREATE | Interactive branch creation |
| `src/commands/save.js` | CREATE | Interactive commit with type selection + default message |
| `src/commands/push.js` | CREATE | Push current branch |
| `src/commands/ship.js` | CREATE | Interactive merge to dev/pre/master |
| `src/commands/switch.js` | CREATE | Interactive branch switching |
| `src/commands/update.js` | CREATE | Fetch + pull with status display |
| `src/commands/status.js` | CREATE | Rich status output |
| `src/commands/log.js` | CREATE | Colored commit history |
| `src/commands/diff.js` | CREATE | Change summary |
| `src/commands/cleanup.js` | CREATE | Delete merged branches |
| `src/commands/trace.js` | CREATE | Branch provenance tracing |
| `src/commands/undo.js` | CREATE | Safe undo operations |
| `src/commands/release.js` | CREATE | Release workflow |
| `src/commands/sync-dev.js` | CREATE | Hard sync dev from master |
| `src/commands/doctor.js` | CREATE | Health check |
| `src/server.js` | CREATE | Web dashboard HTTP server |
| `hooks/commit-msg.js` | MODIFY | Update for new type validation |
| `hooks/pre-push.js` | MODIFY | Add trace log on push |
| `scripts/test-unit.js` | REWRITE | Comprehensive unit tests |
| `scripts/test-cli.js` | REWRITE | Interactive CLI scenario tests |
| `scripts/validate-policy.js` | MODIFY | Include new branch types |

---

### Task 1: Install Dependencies

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install @inquirer/prompts and chalk**

```bash
cd /Users/zhuxinfei/rail && npm install @inquirer/prompts chalk
```

- [ ] **Step 2: Verify install**

```bash
node -e "require('@inquirer/prompts'); require('chalk'); console.log('deps ok')"
```

Expected: `deps ok`

---

### Task 2: Create Type System (src/types.js)

**Files:**
- Create: `src/types.js`

- [ ] **Step 1: Write src/types.js**

```js
'use strict';

const COMMIT_TYPES = [
  { type: 'feat', label: '新功能', emoji: '✨', template: 'add [scope] [desc] feature' },
  { type: 'fix', label: '修复', emoji: '🐛', template: 'fix [scope] [desc] issue' },
  { type: 'docs', label: '文档', emoji: '📝', template: 'update [scope] documentation' },
  { type: 'style', label: '样式', emoji: '🎨', template: 'adjust [scope] styles' },
  { type: 'refactor', label: '重构', emoji: '🔧', template: 'refactor [scope] code' },
  { type: 'perf', label: '性能', emoji: '⚡', template: 'optimize [scope] performance' },
  { type: 'test', label: '测试', emoji: '✅', template: 'add [scope] tests' },
  { type: 'chore', label: '杂项', emoji: '📦', template: 'update [scope] config' },
];

const BRANCH_TYPES = [
  { type: 'feature', label: '新功能开发', emoji: '🚀', template: 'feature/YYYYMMDD-desc' },
  { type: 'hotfix', label: '线上问题修复', emoji: '🐛', template: 'hotfix/YYYYMMDD-desc' },
  { type: 'refactor', label: '代码重构', emoji: '🔧', template: 'refactor/YYYYMMDD-desc' },
];

function getCommitType(type) {
  return COMMIT_TYPES.find(t => t.type === type) || null;
}

function getBranchType(type) {
  return BRANCH_TYPES.find(t => t.type === type) || null;
}

function buildDefaultMessage(type, scope, desc) {
  const ct = getCommitType(type);
  if (!ct) return desc;
  return ct.template
    .replace('[scope]', scope || '')
    .replace('[desc]', desc || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function commitTypeChoices() {
  return COMMIT_TYPES.map(ct => ({
    name: `${ct.emoji}  ${ct.type}  — ${ct.label}`,
    value: ct.type,
    description: ct.template,
  }));
}

function branchTypeChoices() {
  return BRANCH_TYPES.map(bt => ({
    name: `${bt.emoji}  ${bt.type}  — ${bt.label}`,
    value: bt.type,
  }));
}

module.exports = {
  COMMIT_TYPES,
  BRANCH_TYPES,
  getCommitType,
  getBranchType,
  buildDefaultMessage,
  commitTypeChoices,
  branchTypeChoices,
};
```

- [ ] **Step 2: Verify module loads**

```bash
node -e "const t = require('./src/types'); console.log(t.commitTypeChoices().length)"
```

Expected: `8`

---

### Task 3: Create Output Module (src/output.js)

**Files:**
- Create: `src/output.js`

- [ ] **Step 1: Write src/output.js**

```js
'use strict';

const chalk = require('chalk');
const policy = require('./policy');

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

module.exports = { c, header, branchStatus, step, done, divider };
```

- [ ] **Step 2: Verify module loads**

```bash
node -e "const o = require('./src/output'); o.done('test')"
```

Expected: green checkmark with "test"

---

### Task 4: Extend config.js with Type Config

**Files:**
- Modify: `src/config.js`

- [ ] **Step 1: Update DEFAULT_CONFIG in config.js**

Read `src/config.js`, then edit to add `workBranchTypes` including refactor:

```js
const DEFAULT_CONFIG = {
  branches: {
    production: 'master',
    prerelease: 'pre',
    integration: 'dev'
  },
  workBranchTypes: ['feature', 'hotfix', 'refactor'],
  requireCleanWorktree: true
};
```

- [ ] **Step 2: Verify**

```bash
node -e "const c = require('./src/config'); console.log(c.DEFAULT_CONFIG.workBranchTypes)"
```

Expected: `[ 'feature', 'hotfix', 'refactor' ]`

---

### Task 5: Extend policy.js with Refactor Branch Support

**Files:**
- Modify: `src/policy.js`

- [ ] **Step 1: Update classifyBranch to recognize refactor branches**

Edit the `classifyBranch` function to add refactor pattern before `unknown`:

```js
if (/^refactor\/[0-9]{8}-[a-z0-9][a-z0-9-]*$/.test(branch)) return 'refactor';
```

Insert this line before `return 'unknown';` in `classifyBranch`.

- [ ] **Step 2: Update isWorkBranch to include refactor**

```js
function isWorkBranch(branch, config) {
  const kind = classifyBranch(branch, config);
  return kind === 'feature' || kind === 'hotfix' || kind === 'refactor';
}
```

- [ ] **Step 3: Update canCreateWorkBranch to allow refactor**

```js
function canCreateWorkBranch(type, fromBranch, config) {
  const validTypes = config.workBranchTypes || ['feature', 'hotfix', 'refactor'];
  return validTypes.includes(type) && fromBranch === config.branches.production;
}
```

- [ ] **Step 4: Update canMerge to allow refactor -> dev and refactor -> pre**

In `canMerge`, update the work branch checks from `(sourceKind === 'feature' || sourceKind === 'hotfix')` to also include refactor. Use a helper:

At the top of `canMerge`, add:
```js
const isWork = (kind) => kind === 'feature' || kind === 'hotfix' || kind === 'refactor';
```

Then replace `(sourceKind === 'feature' || sourceKind === 'hotfix')` with `isWork(sourceKind)` in both merge rules.

- [ ] **Step 5: Verify policy validation still passes**

```bash
cd /Users/zhuxinfei/rail && node scripts/validate-policy.js
```

Expected: `Policy validation passed.`

---

### Task 6: Extend git.js with New Operations

**Files:**
- Modify: `src/git.js`

- [ ] **Step 1: Add new functions to git.js**

Append these functions before `module.exports`:

```js
function stageAll(cwd) {
  runGit(['add', '-A'], { cwd });
}

function branches(cwd) {
  return captureGit(['branch', '--format=%(refname:short)'], cwd)
    .split('\n').filter(Boolean);
}

function mergedBranches(target, cwd) {
  return captureGit(['branch', '--merged', target, '--format=%(refname:short)'], cwd)
    .split('\n').filter(b => b && b !== target && b !== 'master' && b !== 'pre' && b !== 'dev');
}

function deleteBranch(branch, cwd, forceRemote = false) {
  runGit(['branch', '-d', branch], { cwd });
  if (forceRemote && hasRemote(cwd)) {
    try { runGit(['push', 'origin', '--delete', branch], { cwd }); } catch (_) {}
  }
}

function commitLog(count = 20, cwd) {
  return captureGit([
    'log', `-${count}`, '--format=%h|%s|%an|%ar'
  ], cwd).split('\n').filter(Boolean).map(line => {
    const [hash, message, author, relative] = line.split('|');
    return { hash, message, author, relative };
  });
}

function diffSummary(cwd, staged = false) {
  const args = ['diff', '--stat'];
  if (staged) args.push('--staged');
  return captureGit(args, cwd);
}

function traceBranch(branch, cwd) {
  const mergeBase = captureGit(['merge-base', 'master', branch], cwd);
  const log = captureGit([
    'log', '--format=%h|%an|%ar|%s', `${mergeBase}..${branch}`
  ], cwd).split('\n').filter(Boolean).map(line => {
    const [hash, author, relative, ...msg] = line.split('|');
    return { hash, author, relative, message: msg.join('|') };
  });
  const mergeCommits = captureGit([
    'log', '--format=%h|%an|%ar|%s', '--merges', '--grep', branch
  ], cwd).split('\n').filter(Boolean).map(line => {
    const [hash, author, relative, ...msg] = line.split('|');
    return { hash, author, relative, message: msg.join('|') };
  });
  return { mergeBase, commits: log, merges: mergeCommits };
}

function aheadBehind(branch, cwd) {
  if (!hasRemote(cwd)) return { ahead: 0, behind: 0 };
  try {
    const ahead = parseInt(captureGit(['rev-list', '--count', `origin/${branch}..${branch}`], cwd)) || 0;
    const behind = parseInt(captureGit(['rev-list', '--count', `${branch}..origin/${branch}`], cwd)) || 0;
    return { ahead, behind };
  } catch (_) {
    return { ahead: 0, behind: 0 };
  }
}

function currentCommit(cwd) {
  return captureGit(['rev-parse', '--short', 'HEAD'], cwd);
}

function hasUnstagedChanges(cwd) {
  return captureGit(['status', '--porcelain'], cwd).length > 0;
}
```

- [ ] **Step 2: Update module.exports**

Add all new functions to the exports.

- [ ] **Step 3: Verify module loads**

```bash
node -e "const g = require('./src/git'); console.log(typeof g.branches)"
```

Expected: `function`

---

### Task 7: Rewrite cli.js as Command Router

**Files:**
- Rewrite: `src/cli.js`

- [ ] **Step 1: Write the new cli.js**

```js
'use strict';

const { loadConfig, writeDefaultConfig } = require('./config');
const git = require('./git');
const { header, done } = require('./output');

const COMMANDS = {
  init: () => require('./commands/init'),
  start: () => require('./commands/start'),
  save: () => require('./commands/save'),
  push: () => require('./commands/push'),
  ship: () => require('./commands/ship'),
  switch: () => require('./commands/switch'),
  update: () => require('./commands/update'),
  status: () => require('./commands/status'),
  log: () => require('./commands/log'),
  diff: () => require('./commands/diff'),
  cleanup: () => require('./commands/cleanup'),
  trace: () => require('./commands/trace'),
  undo: () => require('./commands/undo'),
  release: () => require('./commands/release'),
  'sync-dev': () => require('./commands/sync-dev'),
  doctor: () => require('./commands/doctor'),
  dashboard: () => require('./commands/dashboard'),
};

function parseArgs(argv) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') flags.dryRun = true;
    else if (a === '--yes' || a === '-y') flags.yes = true;
    else if (a === '--no-interactive') flags.interactive = false;
    else if (a.startsWith('-')) { i++; } // skip unknown flags with values
    else positional.push(a);
  }
  return { command: positional[0], args: positional.slice(1), flags };
}

async function main(argv) {
  const cwd = process.cwd();
  const { command, args, flags } = parseArgs(argv);
  const config = loadConfig(cwd);

  if (!command || command === 'help' || command === '--help' || command === '-h') {
    return help();
  }
  if (command === '--version' || command === '-v' || command === 'version') {
    console.log(require('../package.json').version);
    return;
  }

  const cmd = COMMANDS[command];
  if (!cmd) {
    console.error(`Unknown command: ${command}`);
    help();
    process.exit(1);
  }

  await cmd().run({ cwd, config, args, flags });
}

function help() {
  console.log(`Rail — Git Workflow Assistant

Commands:
  rail start     创建新的工作分支
  rail save      提交代码
  rail push      推送当前分支
  rail ship      合并到 dev / pre / master
  rail switch    切换到其他分支
  rail update    拉取最新代码
  rail status    查看当前状态
  rail log       查看提交历史
  rail diff      查看改动
  rail cleanup   清理已合并的分支
  rail trace     追溯分支来源
  rail undo      撤销操作
  rail release   发布上线
  rail sync-dev  同步 master 到 dev
  rail doctor    环境诊断
  rail dashboard 启动 Web 看板

Flags:
  --dry-run      预览操作，不实际执行
  --yes, -y      跳过确认
  --no-interactive  禁用交互模式`);
}

module.exports = { main, parseArgs };
```

- [ ] **Step 2: Verify module loads**

```bash
node -e "const cli = require('./src/cli'); console.log('cli ok')"
```

Expected: `cli ok`

---

### Task 8: Create commands/init.js

**Files:**
- Create: `src/commands/init.js`

- [ ] **Step 1: Create directory and write file**

```bash
mkdir -p /Users/zhuxinfei/rail/src/commands
```

```js
'use strict';

const fs = require('fs');
const path = require('path');
const { input, select } = require('@inquirer/prompts');
const { writeDefaultConfig } = require('../config');
const git = require('../git');
const { done, header } = require('../output');

async function run({ cwd, config, flags }) {
  if (!git.isGitRepository(cwd)) {
    console.error('Rail must be run inside a Git repository.');
    process.exit(1);
  }

  header('🚂 Rail — 团队分支管理助手');

  if (!flags.interactive && flags.interactive !== undefined) {
    writeDefaultConfig(cwd);
    installHooks(cwd);
    done('初始化完成');
    return;
  }

  const production = await input({ message: '主干分支叫什么？', default: 'master' });
  const prerelease = await input({ message: '预发布分支？', default: 'pre' });
  const integration = await input({ message: '测试集成分支？', default: 'dev' });

  const dir = path.join(cwd, '.rail');
  fs.mkdirSync(dir, { recursive: true });
  const conf = {
    branches: { production, prerelease, integration },
    workBranchTypes: ['feature', 'hotfix', 'refactor'],
    requireCleanWorktree: true,
  };
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(conf, null, 2) + '\n');

  installHooks(cwd);
  done('.rail/config.json 已创建');
  done('Git hooks 已安装 (commit-msg, pre-push)');
  done('初始化完成！其他成员 clone 后无需再次 init');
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
```

---

### Task 9: Create commands/start.js

**Files:**
- Create: `src/commands/start.js`

- [ ] **Step 1: Write start.js**

```js
'use strict';

const { select, input } = require('@inquirer/prompts');
const { branchTypeChoices, BRANCH_TYPES } = require('../types');
const { buildWorkBranchName } = require('../policy');
const git = require('../git');
const { done, step } = require('../output');

async function run({ cwd, config, flags }) {
  git.ensureCleanWorktree(cwd);

  const type = await select({
    message: '你要做什么？',
    choices: branchTypeChoices(),
  });

  const desc = await input({
    message: '简单描述一下（英文，用空格分隔）：',
    validate: (v) => v.trim().length > 0 || '描述不能为空',
  });

  const branch = buildWorkBranchName(type, desc);
  step(`创建 ${branch}`);

  git.maybeFetch(cwd, flags);
  git.maybePull(config.branches.production, cwd, flags);
  git.createBranch(branch, cwd, flags);
  done(`${branch}`);
}

module.exports = { run };
```

- [ ] **Step 2: Quick verification — module loads**

```bash
node -e "const s = require('./src/commands/start'); console.log(typeof s.run)"
```

Expected: `function`

---

### Task 10: Create commands/save.js

**Files:**
- Create: `src/commands/save.js`

- [ ] **Step 1: Write save.js**

```js
'use strict';

const { select, input, confirm: confirmPrompt } = require('@inquirer/prompts');
const { commitTypeChoices, buildDefaultMessage } = require('../types');
const { validateCommitMessage } = require('../policy');
const git = require('../git');
const { done, step } = require('../output');

async function run({ cwd, config, flags }) {
  step('暂存所有改动...');
  git.stageAll(cwd);

  if (!git.hasUnstagedChanges(cwd)) {
    console.log('没有需要提交的改动。');
    return;
  }

  const type = await select({
    message: '改动类型：',
    choices: commitTypeChoices(),
    loop: false,
  });

  let scope = '';
  const hasScope = await confirmPrompt({
    message: '是否指定影响范围（如 auth, cart, ui）？',
    default: false,
  });
  if (hasScope) {
    scope = await input({ message: '影响范围：' });
  }

  const defaultMsg = buildDefaultMessage(type, scope, '');
  const message = await input({
    message: '提交说明：',
    default: defaultMsg,
  });

  const full = scope ? `${type}(${scope}): ${message}` : `${type}: ${message}`;
  if (!validateCommitMessage(full)) {
    console.error(`提交信息格式不正确: ${full}`);
    process.exit(1);
  }

  git.runGit(['commit', '-m', full], { cwd });
  const hash = git.currentCommit(cwd);
  done(`${full}  (${hash})`);
}

module.exports = { run };
```

- [ ] **Step 2: Verify**

```bash
node -e "const s = require('./src/commands/save'); console.log(typeof s.run)"
```

Expected: `function`

---

### Task 11: Create commands/push.js

**Files:**
- Create: `src/commands/push.js`

- [ ] **Step 1: Write push.js**

```js
'use strict';

const git = require('../git');
const { done, step } = require('../output');

async function run({ cwd, config, flags }) {
  if (!git.hasRemote(cwd)) {
    console.log('没有配置远程仓库，跳过推送。');
    return;
  }

  const branch = git.currentBranch(cwd);
  step(`推送 ${branch}...`);
  git.maybePush(branch, cwd, flags);
  done(`已推送 ${branch}`);
}

module.exports = { run };
```

---

### Task 12: Create commands/ship.js

**Files:**
- Create: `src/commands/ship.js`

- [ ] **Step 1: Write ship.js**

```js
'use strict';

const { select, confirm: confirmPrompt } = require('@inquirer/prompts');
const { canMerge } = require('../policy');
const git = require('../git');
const { done, step } = require('../output');

async function run({ cwd, config, flags }) {
  git.ensureCleanWorktree(cwd);

  const source = git.currentBranch(cwd);
  const targets = [
    { name: `🧪 ${config.branches.integration} — 提交测试`, value: config.branches.integration },
    { name: `🚦 ${config.branches.prerelease} — 提交预发布`, value: config.branches.prerelease },
    { name: `🚀 ${config.branches.production} — 发布上线`, value: config.branches.production },
  ];

  const target = await select({
    message: `当前分支 ${source}，合入到哪？`,
    choices: targets,
  });

  if (!canMerge(source, target, config)) {
    console.error(`禁止的操作: ${source} -> ${target}`);
    process.exit(1);
  }

  const ok = await confirmPrompt({
    message: `确认: 将 ${source} 合入 ${target}？`,
    default: true,
  });
  if (!ok) {
    console.log('已取消。');
    return;
  }

  step(`${source} -> ${target}`);
  git.maybeFetch(cwd, flags);
  git.switchBranch(target, cwd, flags);
  git.maybePull(target, cwd, flags);
  git.runGit(['merge', '--no-ff', source, '-m', `chore(${target}): merge ${source}`],
    { cwd, dryRun: flags.dryRun });
  git.maybePush(target, cwd, flags);
  git.switchBranch(source, cwd, flags);
  done(`已合入 ${target}，切回 ${source}`);
}

module.exports = { run };
```

---

### Task 13: Create commands/switch.js

**Files:**
- Create: `src/commands/switch.js`

- [ ] **Step 1: Write switch.js**

```js
'use strict';

const { select } = require('@inquirer/prompts');
const git = require('../git');
const { classifyBranch } = require('../policy');
const { c, done } = require('../output');

async function run({ cwd, config, flags }) {
  const current = git.currentBranch(cwd);
  const all = git.branches(cwd).filter(b => b !== current);

  if (!all.length) {
    console.log('没有其他分支可切换。');
    return;
  }

  const choices = all.map(b => {
    const kind = classifyBranch(b, config);
    return { name: `${b}  ${c.branchType(kind)}`, value: b };
  });

  const target = await select({
    message: `当前在 ${current}，切换到：`,
    choices,
    loop: false,
  });

  git.switchBranch(target, cwd, flags);
  done(`已切换到 ${target}`);
}

module.exports = { run };
```

---

### Task 14: Create commands/update.js

**Files:**
- Create: `src/commands/update.js`

- [ ] **Step 1: Write update.js**

```js
'use strict';

const git = require('../git');
const { done, step } = require('../output');

async function run({ cwd, config, flags }) {
  if (!git.hasRemote(cwd)) {
    console.log('没有远程仓库，跳过。');
    return;
  }

  const branch = git.currentBranch(cwd);
  step('拉取远程...');
  git.maybeFetch(cwd, flags);
  git.maybePull(branch, cwd, flags);

  const { ahead, behind } = git.aheadBehind(branch, cwd);
  console.log(`  ${branch}: 本地领先 ${ahead}, 落后远程 ${behind}`);
  done('已更新');
}

module.exports = { run };
```

---

### Task 15: Create commands/status.js

**Files:**
- Create: `src/commands/status.js`

- [ ] **Step 1: Write status.js**

```js
'use strict';

const git = require('../git');
const { classifyBranch } = require('../policy');
const { c, divider } = require('../output');

async function run({ cwd, config, flags }) {
  const branch = git.currentBranch(cwd);
  const kind = classifyBranch(branch, config);
  const dirty = git.hasUnstagedChanges(cwd);
  const { ahead, behind } = git.aheadBehind(branch, cwd);

  divider();
  console.log(`${c.bold('分支:')}  ${branch}  ${c.branchType(kind)}`);
  console.log(`${c.bold('状态:')}  ${dirty ? c.warn('有未提交改动') : c.ok('干净')}`);
  if (git.hasRemote(cwd)) {
    console.log(`${c.bold('远程:')}  领先 ${ahead}  落后 ${behind}`);
  }
  console.log(`${c.bold('配置:')}  ${config.branches.production} / ${config.branches.prerelease} / ${config.branches.integration}`);
  divider();
}

module.exports = { run };
```

---

### Task 16: Create commands/log.js

**Files:**
- Create: `src/commands/log.js`

- [ ] **Step 1: Write log.js**

```js
'use strict';

const git = require('../git');
const { c, divider } = require('../output');

async function run({ cwd, config, flags }) {
  const commits = git.commitLog(20, cwd);

  divider();
  for (const commit of commits) {
    const typeMatch = commit.message.match(/^(\w+)/);
    const type = typeMatch ? typeMatch[1] : '';
    console.log(
      `  ${c.dim(commit.hash)}  ${c.commitType(type)}  ${commit.message}  ${c.dim(commit.author + ', ' + commit.relative)}`
    );
  }
  divider();
}

module.exports = { run };
```

---

### Task 17: Create commands/diff.js

**Files:**
- Create: `src/commands/diff.js`

- [ ] **Step 1: Write diff.js**

```js
'use strict';

const git = require('../git');
const { done, step } = require('../output');

async function run({ cwd, config, flags }) {
  const changed = git.hasUnstagedChanges(cwd);
  if (!changed) {
    console.log('没有改动。');
    return;
  }

  const summary = git.diffSummary(cwd);
  console.log(summary);
  done('以上是未暂存的改动');
}

module.exports = { run };
```

---

### Task 18: Create commands/cleanup.js

**Files:**
- Create: `src/commands/cleanup.js`

- [ ] **Step 1: Write cleanup.js**

```js
'use strict';

const { checkbox, confirm: confirmPrompt } = require('@inquirer/prompts');
const git = require('../git');
const { done } = require('../output');

async function run({ cwd, config, flags }) {
  const merged = git.mergedBranches(config.branches.production, cwd)
    .filter(b => /^(feature|hotfix|refactor)\//.test(b));

  if (!merged.length) {
    console.log('没有已合并的分支需要清理。');
    return;
  }

  const selected = await checkbox({
    message: '选择要删除的已合并分支：',
    choices: merged.map(b => ({ name: b, value: b })),
  });

  if (!selected.length) {
    console.log('未选择任何分支。');
    return;
  }

  const ok = await confirmPrompt({
    message: `确认删除 ${selected.length} 个分支？`,
    default: false,
  });

  if (!ok) {
    console.log('已取消。');
    return;
  }

  for (const b of selected) {
    git.deleteBranch(b, cwd, true);
    console.log(`  已删除 ${b}`);
  }
  done(`清理完成，删除了 ${selected.length} 个分支`);
}

module.exports = { run };
```

---

### Task 19: Create commands/trace.js

**Files:**
- Create: `src/commands/trace.js`

- [ ] **Step 1: Write trace.js**

```js
'use strict';

const { select } = require('@inquirer/prompts');
const git = require('../git');
const { classifyBranch } = require('../policy');
const { c, header, divider } = require('../output');

async function run({ cwd, config, flags }) {
  const current = git.currentBranch(cwd);
  const workBranches = git.branches(cwd)
    .filter(b => /^(feature|hotfix|refactor)\//.test(b));

  if (!workBranches.length) {
    // trace the current branch by default
    showTrace(current, cwd, config);
    return;
  }

  const target = await select({
    message: '追溯哪个分支？',
    choices: workBranches.map(b => {
      const kind = classifyBranch(b, config);
      return { name: `${b}  ${c.branchType(kind)}`, value: b };
    }),
  });

  showTrace(target, cwd, config);
}

function showTrace(branch, cwd, config) {
  const { mergeBase, commits, merges } = git.traceBranch(branch, cwd);

  divider();
  console.log(`${c.bold('分支:')}  ${branch}`);
  console.log(`${c.bold('基于:')}  ${mergeBase}`);

  if (commits.length) {
    console.log(`\n${c.bold('提交记录:')}`);
    for (const commit of commits.slice(-10)) {
      console.log(`  ${c.dim(commit.hash)}  ${commit.message}  ${c.dim(commit.author)}`);
    }
  }

  if (merges.length) {
    console.log(`\n${c.bold('合并记录:')}`);
    for (const m of merges) {
      console.log(`  ${c.dim(m.hash)}  ${m.message}  ${c.dim(m.author + ', ' + m.relative)}`);
    }
  }

  if (!commits.length && !merges.length) {
    console.log(`\n${c.dim('暂无追溯记录')}`);
  }
  divider();
}

module.exports = { run };
```

---

### Task 20: Create commands/undo.js

**Files:**
- Create: `src/commands/undo.js`

- [ ] **Step 1: Write undo.js**

```js
'use strict';

const { select, confirm: confirmPrompt } = require('@inquirer/prompts');
const git = require('../git');
const { done } = require('../output');

async function run({ cwd, config, flags }) {
  const choices = [
    {
      name: '↩  撤销最近一次提交（保留改动） — git reset --soft HEAD~1',
      value: 'soft',
      description: '提交被撤销，改动回到暂存区，可以重新提交',
    },
    {
      name: '⚠  撤销提交并取消暂存（改动保留在工作区） — git reset HEAD~1',
      value: 'mixed',
      description: '改动回到工作区，需要重新 git add',
    },
    {
      name: '💀 彻底丢弃最近一次提交和所有改动 — git reset --hard HEAD~1',
      value: 'hard',
      description: '⚠ 改动不可恢复，请确认你不需要这些代码',
    },
  ];

  const mode = await select({
    message: '撤销方式：',
    choices,
    loop: false,
  });

  if (mode === 'hard') {
    const ok = await confirmPrompt({
      message: '⚠ 这将永久丢弃最近一次提交的所有改动，确定吗？',
      default: false,
    });
    if (!ok) { console.log('已取消。'); return; }
  }

  const flag = mode === 'soft' ? '--soft' : mode === 'hard' ? '--hard' : '';
  git.runGit(['reset', flag, 'HEAD~1'].filter(Boolean), { cwd, dryRun: flags.dryRun });
  done('撤销完成');
}

module.exports = { run };
```

---

### Task 21: Create commands/release.js

**Files:**
- Create: `src/commands/release.js`

- [ ] **Step 1: Write release.js**

```js
'use strict';

const { confirm: confirmPrompt, input } = require('@inquirer/prompts');
const { canMerge } = require('../policy');
const git = require('../git');
const { done, step } = require('../output');

async function run({ cwd, config, flags }) {
  git.ensureCleanWorktree(cwd);

  const source = config.branches.prerelease;
  const target = config.branches.production;

  if (!canMerge(source, target, config)) {
    console.error(`禁止的操作: ${source} -> ${target}`);
    process.exit(1);
  }

  // Show what's being released
  const log = git.commitLog(10, cwd);
  console.log(`\n即将发布 ${source} -> ${target}:`);

  const ok = await confirmPrompt({
    message: `确认发布 ${source} 到 ${target}？`,
    default: false,
  });
  if (!ok) { console.log('已取消。'); return; }

  const tag = await input({
    message: '版本标签（如 v1.2.3）：',
    validate: (v) => /^v?\d+\.\d+\.\d+/.test(v) || '请输入有效的版本号',
  });

  step(`${source} -> ${target}`);
  git.maybeFetch(cwd, flags);
  git.switchBranch(target, cwd, flags);
  git.maybePull(target, cwd, flags);
  git.runGit(['merge', '--no-ff', source, '-m', `chore(release): ${tag}`],
    { cwd, dryRun: flags.dryRun });
  git.maybePush(target, cwd, flags);

  // Tag
  git.runGit(['tag', '-a', tag, '-m', `Release ${tag}`], { cwd, dryRun: flags.dryRun });
  git.maybePush(target, cwd, flags);
  git.runGit(['push', 'origin', tag], { cwd, dryRun: flags.dryRun });

  git.switchBranch(source, cwd, flags);
  done(`发布完成 ${tag}。执行 rail sync-dev 同步 dev。`);
}

module.exports = { run };
```

---

### Task 22: Create commands/sync-dev.js

**Files:**
- Create: `src/commands/sync-dev.js`

- [ ] **Step 1: Write sync-dev.js**

```js
'use strict';

const { confirm: confirmPrompt } = require('@inquirer/prompts');
const { canMerge } = require('../policy');
const git = require('../git');
const { done, step } = require('../output');

async function run({ cwd, config, flags }) {
  git.ensureCleanWorktree(cwd);

  const source = config.branches.production;
  const target = config.branches.integration;

  if (!canMerge(source, target, config, 'sync')) {
    console.error(`禁止的操作: ${source} -> ${target}`);
    process.exit(1);
  }

  if (!flags.yes && !flags.dryRun) {
    const ok = await confirmPrompt({
      message: `⚠ 这将用 ${source} 强制覆盖 ${target}，确定吗？`,
      default: false,
    });
    if (!ok) { console.log('已取消。'); return; }
  }

  git.maybeFetch(cwd, flags);
  git.switchBranch(source, cwd, flags);
  git.maybePull(source, cwd, flags);
  git.switchBranch(target, cwd, flags);
  git.runGit(['reset', '--hard', source], { cwd, dryRun: flags.dryRun });

  if (git.hasRemote(cwd) || flags.dryRun) {
    git.runGit(['push', '--force-with-lease', 'origin', target], {
      cwd, dryRun: flags.dryRun,
      env: { RAIL_CONTROLLED_PUSH: '1' },
    });
  }

  done(`${target} 已同步到 ${source}`);
}

module.exports = { run };
```

---

### Task 23: Create commands/doctor.js

**Files:**
- Create: `src/commands/doctor.js`

- [ ] **Step 1: Write doctor.js**

```js
'use strict';

const fs = require('fs');
const path = require('path');
const { loadConfig } = require('../config');
const git = require('../git');
const { c, done } = require('../output');

async function run({ cwd, config, flags }) {
  const checks = [];

  // Git check
  checks.push({ name: 'Git 仓库', ok: git.isGitRepository(cwd) });

  // Required branches
  const required = Object.values(config.branches);
  const missingBranches = required.filter(b => !git.hasBranch(b, cwd));
  checks.push({ name: '必要分支', ok: !missingBranches.length,
    detail: missingBranches.length ? `缺少: ${missingBranches.join(', ')}` : '' });

  // Remote
  const hasRemote = git.hasRemote(cwd);
  checks.push({ name: '远程仓库', ok: hasRemote, detail: hasRemote ? '' : '未配置' });

  // Config
  const configPath = path.join(cwd, '.rail', 'config.json');
  checks.push({ name: 'Rail 配置', ok: fs.existsSync(configPath) });

  // Hooks
  const commitHook = path.join(cwd, '.git', 'hooks', 'commit-msg');
  const prePushHook = path.join(cwd, '.git', 'hooks', 'pre-push');
  checks.push({ name: 'Git Hooks', ok: fs.existsSync(commitHook) && fs.existsSync(prePushHook),
    detail: !fs.existsSync(commitHook) ? '缺少 commit-msg' : !fs.existsSync(prePushHook) ? '缺少 pre-push' : '' });

  // Print
  for (const check of checks) {
    const status = check.ok ? c.ok('ok') : c.err('fail');
    console.log(`${status}  ${check.name}${check.detail ? '  ' + c.dim(check.detail) : ''}`);
  }

  const allOk = checks.every(c => c.ok);
  if (allOk) done('一切正常');
  else console.log(c.warn('部分检查未通过，请修复后重试。'));
}

module.exports = { run };
```

---

### Task 24: Create commands/dashboard.js + server.js

**Files:**
- Create: `src/commands/dashboard.js`
- Create: `src/server.js`

- [ ] **Step 1: Write src/server.js**

```js
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { loadConfig } = require('./config');
const git = require('./git');
const { classifyBranch } = require('./policy');

function buildDashboardHTML(config, cwd) {
  const branches = git.branches(cwd).map(b => ({
    name: b,
    kind: classifyBranch(b, config),
    current: b === git.currentBranch(cwd),
  }));

  const branchItems = branches.map(b => {
    const colorMap = {
      feature: '#58a6ff', hotfix: '#f0883e', refactor: '#a371f7',
      production: '#e6edf3', prerelease: '#f0883e', integration: '#7ee787',
    };
    const color = colorMap[b.kind] || '#8b949e';
    return `<div class="branch-item ${b.current ? 'current' : ''}">
      <span class="branch-dot" style="background:${color}"></span>
      <span class="branch-name">${b.name}</span>
      <span class="branch-kind" style="color:${color}">${b.kind}</span>
    </div>`;
  }).join('');

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Rail Dashboard</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#0d1117;color:#e6edf3;padding:24px}
h1{font-size:20px;margin-bottom:4px}
.subtitle{color:#8b949e;font-size:13px;margin-bottom:24px}
.flow{display:flex;align-items:center;gap:8px;margin-bottom:24px;padding:16px;background:#161b22;border-radius:8px;font-size:14px;flex-wrap:wrap}
.flow-arrow{color:#8b949e}
.branch-list{display:flex;flex-direction:column;gap:4px}
.branch-item{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:6px;font-size:13px}
.branch-item.current{background:#1a2332;border:1px solid #30363d}
.branch-dot{width:8px;height:8px;border-radius:50%}
.branch-name{font-family:monospace;font-size:13px}
.branch-kind{font-size:11px;padding:1px 6px;border-radius:10px;background:#21262d}
.branch-item.current .branch-name{font-weight:600}
.section-title{font-size:11px;text-transform:uppercase;color:#8b949e;margin:16px 0 8px}
.forbidden{color:#f85149;font-size:12px;margin-top:8px}
</style>
</head>
<body>
<h1>🚂 Rail Dashboard</h1>
<p class="subtitle">${config.branches.production} / ${config.branches.prerelease} / ${config.branches.integration}</p>

<div class="flow">
  <span style="color:#58a6ff">feature/*</span>
  <span class="flow-arrow">→</span>
  <span style="color:#7ee787">${config.branches.integration}</span>
  <span class="flow-arrow">→</span>
  <span style="color:#f0883e">${config.branches.prerelease}</span>
  <span class="flow-arrow">→</span>
  <span style="color:#e6edf3">${config.branches.production}</span>
  <span style="margin-left:8px;font-size:11px">|</span>
  <span style="color:#f0883e">hotfix/*</span>
  <span class="flow-arrow">→</span>
  <span style="color:#7ee787">${config.branches.integration}</span>
</div>

<div class="forbidden">⛔ ${config.branches.integration} → * (禁止)</div>

<p class="section-title">所有分支</p>
<div class="branch-list">${branchItems}</div>
</body>
</html>`;
}

function startServer(cwd, config, port) {
  const server = http.createServer((req, res) => {
    if (req.url === '/' || req.url === '/index.html') {
      const html = buildDashboardHTML(config, cwd);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    } else if (req.url === '/api/branches') {
      const data = git.branches(cwd).map(b => ({
        name: b,
        kind: classifyBranch(b, config),
        current: b === git.currentBranch(cwd),
      }));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
    } else {
      res.writeHead(404);
      res.end();
    }
  });

  return new Promise((resolve) => {
    server.listen(port, () => resolve(server));
  });
}

module.exports = { startServer, buildDashboardHTML };
```

- [ ] **Step 2: Write src/commands/dashboard.js**

```js
'use strict';

const { input } = require('@inquirer/prompts');
const { startServer } = require('../server');
const { done } = require('../output');

async function run({ cwd, config, flags }) {
  const port = 3456;
  const server = await startServer(cwd, config, port);
  console.log(`\n  🚂 Rail Dashboard 已启动: http://localhost:${port}`);
  console.log('  按 Ctrl+C 停止\n');

  // Keep alive
  process.on('SIGINT', () => {
    server.close();
    console.log('\n看板已停止。');
    process.exit(0);
  });
}

module.exports = { run };
```

---

### Task 25: Update Git Hooks

**Files:**
- Modify: `hooks/commit-msg.js`
- Modify: `hooks/pre-push.js`

- [ ] **Step 1: Update pre-push.js to log trace info**

The current pre-push already blocks dev push. Add trace log:

```js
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

if ((kind === 'feature' || kind === 'hotfix' || kind === 'refactor') &&
    !/^(feature|hotfix|refactor)\/[0-9]{8}-[a-z0-9][a-z0-9-]*$/.test(branch)) {
  console.error(`Invalid work branch name: ${branch}`);
  process.exit(1);
}

if (kind === 'integration') {
  console.error('Pushing dev directly is blocked by Rail. Use rail ship or rail sync-dev.');
  process.exit(1);
}

// Log push for traceability
const logDir = path.join(cwd, '.rail', 'logs');
try { fs.mkdirSync(logDir, { recursive: true }); } catch (_) {}
const logFile = path.join(logDir, 'push.log');
const entry = `${new Date().toISOString()} | ${branch} | ${kind}\n`;
fs.appendFileSync(logFile, entry);
```

---

### Task 26: Update Tests

**Files:**
- Rewrite: `scripts/test-unit.js`
- Rewrite: `scripts/test-cli.js`
- Modify: `scripts/validate-policy.js`

- [ ] **Step 1: Update scripts/validate-policy.js to include refactor branches**

Add these assertions before the final `console.log`:

```js
assert.strictEqual(classifyBranch('refactor/20260528-cleanup-utils'), 'refactor');
assert.strictEqual(canMerge('refactor/20260528-cleanup-utils', 'dev'), true);
assert.strictEqual(canMerge('refactor/20260528-cleanup-utils', 'pre'), true);
```

- [ ] **Step 2: Rewrite scripts/test-unit.js**

```js
#!/usr/bin/env node
'use strict';

const assert = require('assert');

// Test types.js
const { COMMIT_TYPES, BRANCH_TYPES, buildDefaultMessage, commitTypeChoices, branchTypeChoices } = require('../src/types');
assert.strictEqual(COMMIT_TYPES.length, 8);
assert.strictEqual(BRANCH_TYPES.length, 3);
assert.strictEqual(buildDefaultMessage('feat', 'auth', 'login'), 'add auth login feature');
assert.strictEqual(buildDefaultMessage('fix', '', 'crash'), 'fix crash issue');
assert.strictEqual(commitTypeChoices().length, 8);
assert.strictEqual(branchTypeChoices().length, 3);

// Test policy.js
const policy = require('../src/policy');
const { DEFAULT_CONFIG } = require('../src/config');

assert.strictEqual(policy.buildWorkBranchName('feature', 'Privacy Policy', new Date(2026, 4, 28)), 'feature/20260528-privacy-policy');
assert.strictEqual(policy.buildWorkBranchName('refactor', 'cleanup utils', new Date(2026, 4, 28)), 'refactor/20260528-cleanup-utils');
assert.strictEqual(policy.classifyBranch('refactor/20260528-cleanup-utils', DEFAULT_CONFIG), 'refactor');
assert.strictEqual(policy.canMerge('refactor/20260528-cleanup-utils', 'dev', DEFAULT_CONFIG), true);
assert.strictEqual(policy.canMerge('dev', 'master', DEFAULT_CONFIG), false);
assert.strictEqual(policy.canMerge('master', 'dev', DEFAULT_CONFIG, 'sync'), true);
assert.strictEqual(policy.validateCommitMessage('feat(auth): add login'), true);
assert.strictEqual(policy.validateCommitMessage('bad message'), false);

// Test config.js
const config = require('../src/config');
assert.strictEqual(config.DEFAULT_CONFIG.workBranchTypes.includes('refactor'), true);

console.log('Unit tests passed.');
```

- [ ] **Step 3: Rewrite scripts/test-cli.js for interactive commands**

Create a non-interactive test that uses `--no-interactive` and CLI flags:

```js
#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const rail = path.resolve(__dirname, '..', 'bin', 'rail.js');

function run(command, args, cwd, options = {}) {
  return spawnSync(command, args, {
    cwd, encoding: 'utf8',
    input: options.input,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
}

function must(command, args, cwd, options = {}) {
  const result = run(command, args, cwd, options);
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed\n  stdout: ${result.stdout}\n  stderr: ${result.stderr}`);
  }
  return result;
}

function mustFail(command, args, cwd) {
  const result = run(command, args, cwd);
  assert.notStrictEqual(result.status, 0, `${command} ${args.join(' ')} should fail`);
  return result;
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rail-v2-'));

// Setup git repo
must('git', ['init'], tmp);
must('git', ['config', 'user.email', 'rail@example.com'], tmp);
must('git', ['config', 'user.name', 'Rail Test'], tmp);
fs.writeFileSync(path.join(tmp, 'README.md'), 'initial\n');
must('git', ['add', 'README.md'], tmp);
must('git', ['commit', '-m', 'feat: initial commit'], tmp);
must('git', ['branch', '-m', 'master'], tmp);
must('git', ['checkout', '-b', 'pre'], tmp);
must('git', ['checkout', 'master'], tmp);
must('git', ['checkout', '-b', 'dev'], tmp);
must('git', ['checkout', 'master'], tmp);

// Init (non-interactive)
must('node', [rail, 'init', '--no-interactive'], tmp);
must('git', ['add', '.rail/config.json'], tmp);
must('git', ['commit', '-m', 'chore: init rail'], tmp);

// Doctor
const doctor = must('node', [rail, 'doctor'], tmp);
assert.match(doctor.stdout, /必要分支/);

// Status
const status = must('node', [rail, 'status'], tmp);
assert.match(status.stdout, /master/);

// Start feature with dry-run
const dryStart = must('node', [rail, 'start', 'feature', 'test-feature', '--dry-run'], tmp);
assert.match(dryStart.stdout, /feature\//);

// CI test
const ciResult = must('node', [rail, 'ci', '--source', 'pre', '--target', 'master'], tmp);
assert.match(ciResult.stdout, /CI policy passed/);

const ciFail = mustFail('node', [rail, 'ci', '--source', 'dev', '--target', 'pre'], tmp);
assert.match(ciFail.stderr, /forbidden/);

// Commit message hook test
fs.writeFileSync(path.join(tmp, '.git', 'COMMIT_EDITMSG'), 'bad message\n');
const hookFail = mustFail('node', [path.resolve(__dirname, '..', 'hooks', 'commit-msg.js'), path.join(tmp, '.git', 'COMMIT_EDITMSG')], tmp);
assert.match(hookFail.stderr, /Invalid/);

fs.writeFileSync(path.join(tmp, '.git', 'COMMIT_EDITMSG'), 'feat(core): add feature\n');
must('node', [path.resolve(__dirname, '..', 'hooks', 'commit-msg.js'), path.join(tmp, '.git', 'COMMIT_EDITMSG')], tmp);

console.log('CLI scenario tests passed.');
```

- [ ] **Step 4: Run all tests**

```bash
cd /Users/zhuxinfei/rail && npm test
```

Expected: all tests pass.

---

### Task 27: Final Integration Verification

- [ ] **Step 1: Run full test suite**

```bash
cd /Users/zhuxinfei/rail && npm test
```

- [ ] **Step 2: Manual smoke test — help output**

```bash
cd /tmp && rm -rf rail-smoke && mkdir rail-smoke && cd rail-smoke && git init && git config user.email "test@test.com" && git config user.name "Test" && git commit --allow-empty -m "feat: init" && node /Users/zhuxinfei/rail/bin/rail.js --help
```

Expected: help text with all commands listed.

- [ ] **Step 3: Manual smoke test — init + status**

```bash
cd /tmp/rail-smoke && node /Users/zhuxinfei/rail/bin/rail.js init --no-interactive && node /Users/zhuxinfei/rail/bin/rail.js status
```

Expected: status shows branch info.

- [ ] **Step 4: Dry run full workflow**

In `/tmp/rail-smoke`:
```bash
git checkout -b pre && git checkout -b dev && git checkout master
node /Users/zhuxinfei/rail/bin/rail.js start feature test-dry --dry-run
node /Users/zhuxinfei/rail/bin/rail.js ci --source pre --target master
```

Expected: dry-run output, CI policy pass.
