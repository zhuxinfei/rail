'use strict';

const { confirm: confirmPrompt, input } = require('@inquirer/prompts');
const { canMerge } = require('../policy');
const git = require('../git');
const { done, step, opLog } = require('../output');

async function run({ cwd, config, flags }) {
  git.ensureCleanWorktree(cwd);

  const source = config.branches.prerelease;
  const target = config.branches.production;

  if (!canMerge(source, target, config)) {
    console.error(`禁止的操作: ${source} -> ${target}`);
    process.exit(1);
  }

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

  git.runGit(['tag', '-a', tag, '-m', `Release ${tag}`], { cwd, dryRun: flags.dryRun });
  if (git.hasRemote(cwd) || flags.dryRun) {
    git.runGit(['push', 'origin', tag], { cwd, dryRun: flags.dryRun });
  }

  git.switchBranch(source, cwd, flags);
  opLog(cwd, 'release', `${source} -> ${target} (${tag})`);
  done(`发布完成 ${tag}。执行 rail sync-dev 同步 dev。`);
}

module.exports = { run };
