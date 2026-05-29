'use strict';

const { checkbox, confirm: confirmPrompt } = require('@inquirer/prompts');
const git = require('../git');
const { done, opLog } = require('../output');

async function run({ cwd, config, flags }) {
  const merged = git.mergedBranches(config.branches.production, cwd, config)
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

  if (!ok) { console.log('已取消。'); return; }

  for (const b of selected) {
    git.deleteBranch(b, cwd, true);
    opLog(cwd, 'cleanup', `delete ${b}`);
    console.log(`  已删除 ${b}`);
  }
  done(`清理完成，删除了 ${selected.length} 个分支`);
}

module.exports = { run };
