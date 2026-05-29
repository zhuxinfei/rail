'use strict';

const { select, confirm: confirmPrompt } = require('@inquirer/prompts');
const git = require('../git');
const { done, opLog } = require('../output');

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
  opLog(cwd, 'undo', `reset ${mode} HEAD~1`);
  done('撤销完成');
}

module.exports = { run };
