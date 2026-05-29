'use strict';

const git = require('../git');
const { done, step, opLog } = require('../output');

async function run({ cwd, config, flags }) {
  if (!git.hasRemote(cwd)) {
    console.log('没有配置远程仓库，跳过推送。');
    return;
  }

  const branch = git.currentBranch(cwd);
  step(`推送 ${branch}...`);
  git.maybePush(branch, cwd, flags);
  opLog(cwd, 'push', `push ${branch}`);
  done(`已推送 ${branch}`);
}

module.exports = { run };
