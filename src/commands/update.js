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
