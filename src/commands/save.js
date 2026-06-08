'use strict';

const { select, input, confirm: confirmPrompt } = require('@inquirer/prompts');
const { commitTypeChoices, buildDefaultMessage } = require('../types');
const { validateCommitMessage } = require('../policy');
const git = require('../git');
const ai = require('../ai');
const { c, done, step, opLog } = require('../output');

function commitWithMessage(cwd, full, aiSuggestion) {
  step('stage all changes...');
  git.stageAll(cwd);
  git.runGit(['commit', '-m', full], { cwd });

  const hash = git.currentCommit(cwd);
  const branch = git.currentBranch(cwd);
  opLog(cwd, 'save', `commit ${hash} on ${branch}`);

  if (aiSuggestion) {
    ai.appendChangeLog(cwd, {
      ts: new Date().toISOString(),
      branch,
      commit: hash,
      subject: full,
      plainSummary: aiSuggestion.plainSummary,
      changelogItems: aiSuggestion.changelogItems,
    });
  }

  done(`${full}  (${hash})`);
}

async function tryAISuggestion(cwd) {
  const stat = git.diffStat(cwd);
  const diff = git.diffText(cwd);
  try {
    const suggestion = await ai.suggestCommit({ stat, diff });
    if (suggestion && validateCommitMessage(suggestion.commitSubject)) {
      return suggestion;
    }
  } catch (_) {
    console.log(c.warn('AI suggestion unavailable; falling back to manual commit text.'));
  }
  return null;
}

async function run({ cwd, config, args, flags }) {
  const ms = git.mergeStatus(cwd);

  // Completing a merge after conflict resolution
  if (ms.inProgress && !ms.hasConflict) {
    const ok = await confirmPrompt({
      message: '检测到合并待完成，确认提交？',
      default: true,
    });
    if (!ok) { console.log('已取消。执行 rail abort 可取消合并。'); return; }

    step('commit merge...');
    git.runGit(['commit', '--no-edit'], { cwd });
    const branch = git.currentBranch(cwd);
    const hash = git.currentCommit(cwd);
    opLog(cwd, 'save', `merge commit ${hash} on ${branch}`);

    if (git.hasRemote(cwd)) {
      git.maybePush(branch, cwd, flags);
    }
    done(`merge commit completed (${hash})`);
    return;
  }

  // Conflict still not resolved
  if (ms.inProgress && ms.hasConflict) {
    console.log(c.warn('仍有未解决的冲突'));
    console.log(c.dim('  解决所有冲突并暂存后，再执行 rail save'));
    return;
  }

  // Normal commit
  if (!git.hasUnstagedChanges(cwd)) {
    console.log('没有需要提交的改动。');
    return;
  }

  const aiSuggestion = await tryAISuggestion(cwd);
  if (flags.interactive === false && aiSuggestion) {
    commitWithMessage(cwd, aiSuggestion.commitSubject, aiSuggestion);
    return;
  }

  if (flags.interactive !== false && aiSuggestion) {
    console.log(c.bold('\nAI 建议:'));
    console.log(`  ${aiSuggestion.commitSubject}`);
    console.log(c.dim(`  ${aiSuggestion.plainSummary}`));

    const choice = await select({
      message: '使用 AI 提交信息？',
      choices: [
        { name: '使用建议', value: 'accept' },
        { name: '编辑建议', value: 'edit' },
        { name: '手动填写', value: 'manual' },
      ],
      loop: false,
    });

    if (choice !== 'manual') {
      const full = choice === 'edit'
        ? await input({ message: '提交信息:', default: aiSuggestion.commitSubject })
        : aiSuggestion.commitSubject;
      if (!validateCommitMessage(full)) {
        console.error(`提交信息格式不正确: ${full}`);
        process.exit(1);
      }
      commitWithMessage(cwd, full, aiSuggestion);
      return;
    }
  }

  let type, scope = '', message;

  if (flags.interactive === false) {
    type = flags.type || 'chore';
    scope = flags.scope || '';
    message = flags.message || 'update';
  } else {
    type = await select({
      message: '改动类型？',
      choices: commitTypeChoices(),
      loop: false,
    });

    const hasScope = await confirmPrompt({
      message: '是否指定影响范围（如 auth, cart, ui）？',
      default: false,
    });
    if (hasScope) {
      scope = await input({ message: '影响范围:' });
    }

    const defaultMsg = buildDefaultMessage(type, scope, '');
    message = await input({
      message: '提交说明:',
      default: defaultMsg,
    });
  }

  const full = scope ? `${type}(${scope}): ${message}` : `${type}: ${message}`;
  if (!validateCommitMessage(full)) {
    console.error(`提交信息格式不正确: ${full}`);
    process.exit(1);
  }

  commitWithMessage(cwd, full, null);
}

module.exports = { run };
