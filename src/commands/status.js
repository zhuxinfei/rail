'use strict';

const git = require('../git');
const { classifyBranch } = require('../policy');
const { c, divider } = require('../output');

async function run({ cwd, config, flags }) {
  const branch = git.currentBranch(cwd);
  const kind = classifyBranch(branch, config);
  const dirty = git.hasUnstagedChanges(cwd);
  const ms = git.mergeStatus(cwd);
  const { ahead, behind } = git.aheadBehind(branch, cwd);

  divider();
  console.log(`${c.bold('分支:')}  ${branch}  ${c.branchType(kind)}`);

  if (ms.inProgress) {
    const label = ms.hasConflict ? c.warn('合并中（有冲突）') : c.info('合并中（待提交）');
    console.log(`${c.bold('状态:')}  ${label}`);
    if (ms.hasConflict) {
      console.log(c.dim('  解决冲突后 rail save，或 rail abort 取消'));
    } else {
      console.log(c.dim('  执行 rail save 完成合并'));
    }
  } else {
    console.log(`${c.bold('状态:')}  ${dirty ? c.warn('有未提交改动') : c.ok('干净')}`);
  }

  if (git.hasRemote(cwd)) {
    console.log(`${c.bold('远程:')}  领先 ${ahead}  落后 ${behind}`);
  }
  console.log(`${c.bold('配置:')}  ${config.branches.production} / ${config.branches.prerelease} / ${config.branches.integration}`);
  divider();
}

module.exports = { run };
