'use strict';

const { search } = require('@inquirer/prompts');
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

  const target = await search({
    message: `当前在 ${current}，搜索切换：`,
    source: async (term) => {
      const filtered = term
        ? all.filter(b => b.toLowerCase().includes(term.toLowerCase()))
        : all;
      return filtered.map(b => {
        const kind = classifyBranch(b, config);
        return { name: `${b}  [${kind}]`, value: b };
      });
    },
  });

  git.switchBranch(target, cwd, flags);
  done(`已切换到 ${target}`);
}

module.exports = { run };
