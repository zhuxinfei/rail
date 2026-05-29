'use strict';

const { confirm: confirmPrompt } = require('@inquirer/prompts');
const git = require('../git');
const { c, done, opLog } = require('../output');

async function run({ cwd, config, flags }) {
  const ms = git.mergeStatus(cwd);
  if (!ms.inProgress) {
    console.log('当前没有进行中的合并。');
    return;
  }

  const ok = flags.yes || await confirmPrompt({
    message: '确认取消当前合并？所有合并改动将丢失。',
    default: false,
  });
  if (!ok) { console.log('已取消。'); return; }

  if (git.abortMerge(cwd)) {
    opLog(cwd, 'abort', 'abort merge');
    done('合并已取消，工作区已恢复');
  } else {
    console.log(c.warn('取消失败。请手动执行 git merge --abort'));
  }
}

module.exports = { run };
