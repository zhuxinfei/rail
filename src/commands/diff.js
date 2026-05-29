'use strict';

const git = require('../git');
const { done } = require('../output');

async function run({ cwd, config, flags }) {
  const changed = git.hasUnstagedChanges(cwd);
  if (!changed) {
    console.log('没有改动。');
    return;
  }

  const summary = git.diffSummary(cwd);
  console.log(summary);
  done('以上是未暂存的改动');
}

module.exports = { run };
