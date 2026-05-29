'use strict';

const { confirm: confirmPrompt } = require('@inquirer/prompts');
const { canMerge } = require('../policy');
const git = require('../git');
const { done, opLog } = require('../output');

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

  opLog(cwd, 'sync-dev', `${source} -> ${target}`);
  done(`${target} 已同步到 ${source}`);
}

module.exports = { run };
