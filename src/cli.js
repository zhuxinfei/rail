'use strict';

const { loadConfig } = require('./config');
const { displayName, cmdName } = require('./name');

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
  ci: () => require('./commands/ci'),
  abort: () => require('./commands/abort'),
};

function parseArgs(argv) {
  const BOOL_FLAGS = new Set(['--dry-run', '--yes', '-y', '--no-interactive']);
  const VAL_FLAGS = new Set(['--source', '--target', '--range', '--user', '--action', '--since', '-m', '--message', '-t', '--type', '-s', '--scope']);
  const KEY_MAP = { '--message': 'message', '-m': 'message', '--type': 'type', '-t': 'type', '--scope': 'scope', '-s': 'scope', '--no-interactive': 'interactive', '--dry-run': 'dryRun', '--yes': 'yes', '-y': 'yes' };

  const flags = {};
  const positional = [];
  let i = 0;

  while (i < argv.length) {
    const a = argv[i];
    if (BOOL_FLAGS.has(a)) {
      flags[KEY_MAP[a] || a.replace(/^--?/, '').replace(/-/g, '')] = a.startsWith('--no-') ? false : true;
    } else if (VAL_FLAGS.has(a)) {
      const key = KEY_MAP[a] || a.replace(/^--/, '');
      flags[key] = argv[++i] || '';
    } else if (a.startsWith('-')) {
      i++; // skip unknown flag + its value
    } else {
      positional.push(a);
    }
    i++;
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
  const c = cmdName;
  console.log(`${displayName} — Git 工作流助手

Commands:
  ${c} init      初始化配置
  ${c} start     创建新的工作分支
  ${c} save      提交代码
  ${c} push      推送当前分支
  ${c} ship      合并到 dev / pre / master
  ${c} switch    切换到其他分支
  ${c} update    拉取最新代码
  ${c} status    查看当前状态
  ${c} log       查看提交历史
  ${c} diff      查看改动
  ${c} cleanup   清理已合并的分支
  ${c} trace     追溯分支来源
  ${c} undo      撤销操作
  ${c} abort     取消合并
  ${c} release   发布上线
  ${c} sync-dev  同步 master 到 dev
  ${c} doctor    环境诊断
  ${c} dashboard 启动 Web 看板
  ${c} ci        CI 策略检查

Flags:
  --dry-run      预览操作，不实际执行
  --yes, -y      跳过确认
  --no-interactive  禁用交互模式`);
}

module.exports = { main, parseArgs };
