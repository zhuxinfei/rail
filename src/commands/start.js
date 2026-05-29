'use strict';

const { select, input } = require('@inquirer/prompts');
const { branchTypeChoices } = require('../types');
const { buildWorkBranchName, canCreateWorkBranch } = require('../policy');
const git = require('../git');
const { done, step, opLog } = require('../output');

async function run({ cwd, config, args, flags }) {
  git.ensureCleanWorktree(cwd);

  let type, desc;

  if (flags.interactive === false && args.length >= 2) {
    type = args[0];
    desc = args.slice(1).join(' ');
  } else if (flags.interactive === false && args.length === 1) {
    type = args[0];
    desc = type;
  } else {
    type = await select({
      message: '你要做什么？',
      choices: branchTypeChoices(),
    });
    desc = await input({
      message: '简单描述一下（英文，用空格分隔）：',
      validate: (v) => v.trim().length > 0 || '描述不能为空',
    });
  }

  if (!canCreateWorkBranch(type, git.currentBranch(cwd), config)) {
    console.error(`禁止从 ${git.currentBranch(cwd)} 创建 ${type} 分支，请切换到 ${config.branches.production}`);
    process.exit(1);
  }

  const branch = buildWorkBranchName(type, desc);
  step(`创建 ${branch}`);

  git.maybeFetch(cwd, flags);
  git.switchBranch(config.branches.production, cwd, flags);
  git.maybePull(config.branches.production, cwd, flags);
  git.createBranch(branch, cwd, flags);
  opLog(cwd, 'start', `create ${branch}`);
  done(`${branch}`);
}

module.exports = { run };
