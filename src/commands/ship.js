'use strict';

const { select, confirm: confirmPrompt } = require('@inquirer/prompts');
const { spawn } = require('child_process');
const { canMerge } = require('../policy');
const git = require('../git');
const { c, done, step, opLog } = require('../output');

function showPreview(source, target, cwd) {
  const preview = git.mergePreview(source, target, cwd);

  console.log(`\n${c.bold('变更预览:')}  ${source} → ${target}\n`);

  if (preview.commits.length) {
    console.log(c.bold(`待合并提交 (${preview.commits.length}):`));
    for (const commit of preview.commits.slice(-10)) {
      console.log(`  ${c.dim(commit.hash)}  ${commit.message}  ${c.dim(commit.author)}`);
    }
    if (preview.commits.length > 10) {
      console.log(c.dim(`  ... 共 ${preview.commits.length} 个提交`));
    }
  }

  if (preview.files.length) {
    console.log(`\n${c.bold(`改动文件 (${preview.files.length}):`)}`);
    for (const f of preview.files.slice(0, 10)) {
      const hot = preview.hotFiles.includes(f);
      console.log(`  ${hot ? c.warn(`⚠ ${f} (目标分支也有改动)`) : c.dim(f)}`);
    }
    if (preview.files.length > 10) {
      console.log(c.dim(`  ... 共 ${preview.files.length} 个文件`));
    }
  }

  if (preview.hotFiles.length) {
    console.log(`\n${c.warn(`⚠ ${preview.hotFiles.length} 个文件在目标分支上也有改动，可能冲突`)}`);
  }

  if (!preview.commits.length && !preview.files.length) {
    console.log(c.dim('  没有需要合并的改动'));
  }

  console.log();
}

function prUrl(cwd, source, target) {
  try {
    const url = git.captureGit(['remote', 'get-url', 'origin'], cwd)
      .replace(/\.git$/, '').replace(/^git@github\.com:/, 'https://github.com/');
    if (url.includes('github.com')) return `${url}/compare/${target}...${source}?expand=1`;
    if (url.includes('gitlab')) return `${url}/-/merge_requests/new?merge_request[source_branch]=${source}&merge_request[target_branch]=${target}`;
  } catch (_) {}
  return null;
}

async function tryMerge(source, target, cwd, flags) {
  step(`${source} -> ${target}`);
  git.maybeFetch(cwd, flags);
  git.switchBranch(target, cwd, flags);
  git.maybePull(target, cwd, flags);

  try {
    git.runGit(['merge', '--no-ff', source, '-m', `chore(${target}): merge ${source}`],
      { cwd, dryRun: flags.dryRun });
    return { ok: true };
  } catch (e) {
    const ms = git.mergeStatus(cwd);
    if (ms.hasConflict) {
      console.log(`\n${c.warn('合并冲突，需要手动解决：')}`);
      console.log(c.dim(`  1. 解决冲突文件（搜索 <<<<<<< 标记）`));
      console.log(c.dim(`  2. 解决后执行 rail save 完成合并`));
      console.log(c.dim(`  3. 或者执行 rail abort 取消合并`));
      return { ok: false, conflict: true, target, source };
    }
    throw e;
  }
}

async function finishMerge(cwd, flags) {
  if (git.hasRemote(cwd) || flags.dryRun) {
    git.maybePush(git.currentBranch(cwd), cwd, flags);
  }
}

async function run({ cwd, config, flags }) {
  git.ensureCleanWorktree(cwd);

  // If merge in progress, guide to resolve
  const ms = git.mergeStatus(cwd);
  if (ms.inProgress) {
    if (ms.hasConflict) {
      console.log(c.warn('有未解决的合并冲突'));
      console.log(c.dim('  解决冲突后执行 rail save，或 rail abort 取消'));
    } else {
      console.log(c.info('合并已准备就绪，执行 rail save 完成提交'));
    }
    return;
  }

  const source = git.currentBranch(cwd);
  const targets = [
    { name: `🧪 ${config.branches.integration} — 提交测试`, value: config.branches.integration },
    { name: `🚦 ${config.branches.prerelease} — 提交预发布`, value: config.branches.prerelease },
    { name: `🚀 ${config.branches.production} — 发布上线`, value: config.branches.production },
  ];

  const target = await select({
    message: `当前分支 ${source}，合入到哪？`,
    choices: targets,
  });

  if (!canMerge(source, target, config)) {
    console.error(`禁止的操作: ${source} -> ${target}`);
    process.exit(1);
  }

  showPreview(source, target, cwd);

  if (git.hasRemote(cwd) && !flags.dryRun) {
    const url = prUrl(cwd, source, target);
    if (url) {
      const openPR = await confirmPrompt({
        message: `通过 PR 合入 ${source} → ${target}？`,
        default: true,
      });
      if (openPR) {
        const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start' : 'xdg-open';
        spawn(cmd, [url], { stdio: 'ignore', detached: true }).unref();
        git.maybePush(source, cwd, flags);
        opLog(cwd, 'ship', `PR: ${source} -> ${target}`);
        done('已推送并打开 PR 页面');
        return;
      }
    }
  }

  const result = await tryMerge(source, target, cwd, flags);
  if (!result.ok) return; // conflict — user resolves manually

  await finishMerge(cwd, flags);
  git.switchBranch(source, cwd, flags);
  opLog(cwd, 'ship', `${source} -> ${target}`);
  done(`已合入 ${target}，切回 ${source}`);
}

module.exports = { run };
