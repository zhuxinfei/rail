#!/usr/bin/env node
'use strict';

const assert = require('assert');

const TYPES = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'chore'];
const branches = {
  production: 'master',
  prerelease: 'pre',
  integration: 'dev'
};

function classifyBranch(branch) {
  if (branch === branches.production) return 'production';
  if (branch === branches.prerelease) return 'prerelease';
  if (branch === branches.integration) return 'integration';
  if (/^feature\/[0-9]{8}-[a-z0-9][a-z0-9-]*$/.test(branch)) return 'feature';
  if (/^hotfix\/[0-9]{8}-[a-z0-9][a-z0-9-]*$/.test(branch)) return 'hotfix';
  if (/^refactor\/[0-9]{8}-[a-z0-9][a-z0-9-]*$/.test(branch)) return 'refactor';
  return 'unknown';
}

function isValidWorkBranchName(branch) {
  const kind = classifyBranch(branch);
  return kind === 'feature' || kind === 'hotfix' || kind === 'refactor';
}

function canCreateWorkBranch(type, from) {
  return (type === 'feature' || type === 'hotfix' || type === 'refactor') && from === branches.production;
}

function canMerge(source, target, mode = 'merge') {
  const sourceKind = classifyBranch(source);
  const targetKind = classifyBranch(target);

  if (sourceKind === 'integration' && targetKind !== 'unknown') {
    return false;
  }

  if ((sourceKind === 'feature' || sourceKind === 'hotfix' || sourceKind === 'refactor') && targetKind === 'integration') {
    return true;
  }

  if ((sourceKind === 'feature' || sourceKind === 'hotfix' || sourceKind === 'refactor') && targetKind === 'prerelease') {
    return true;
  }

  if (sourceKind === 'prerelease' && targetKind === 'production') {
    return true;
  }

  if (mode === 'sync' && sourceKind === 'production' && targetKind === 'integration') {
    return true;
  }

  return false;
}

function isValidCommitMessage(message) {
  const typePattern = TYPES.join('|');
  const re = new RegExp(`^(${typePattern})(\\([A-Za-z0-9_-]+\\))?: .{1,100}$`);
  return re.test(message);
}

const validFeature = 'feature/20260521-privacy-policy';
const validHotfix = 'hotfix/20260521-login-crash';

assert.strictEqual(classifyBranch('master'), 'production');
assert.strictEqual(classifyBranch('pre'), 'prerelease');
assert.strictEqual(classifyBranch('dev'), 'integration');
assert.strictEqual(classifyBranch(validFeature), 'feature');
assert.strictEqual(classifyBranch(validHotfix), 'hotfix');

assert.strictEqual(isValidWorkBranchName(validFeature), true);
assert.strictEqual(isValidWorkBranchName(validHotfix), true);
assert.strictEqual(isValidWorkBranchName('feature/privacy-policy'), false);
assert.strictEqual(isValidWorkBranchName('feature/20260521_Privacy'), false);
assert.strictEqual(isValidWorkBranchName('bugfix/20260521-login-crash'), false);

assert.strictEqual(canCreateWorkBranch('feature', 'master'), true);
assert.strictEqual(canCreateWorkBranch('hotfix', 'master'), true);
assert.strictEqual(canCreateWorkBranch('feature', 'dev'), false);
assert.strictEqual(canCreateWorkBranch('hotfix', 'pre'), false);

assert.strictEqual(canMerge(validFeature, 'dev'), true);
assert.strictEqual(canMerge(validHotfix, 'dev'), true);
assert.strictEqual(canMerge(validFeature, 'pre'), true);
assert.strictEqual(canMerge(validHotfix, 'pre'), true);
assert.strictEqual(canMerge('pre', 'master'), true);
assert.strictEqual(canMerge('master', 'dev', 'sync'), true);

assert.strictEqual(canMerge('dev', validFeature), false);
assert.strictEqual(canMerge('dev', validHotfix), false);
assert.strictEqual(canMerge('dev', 'pre'), false);
assert.strictEqual(canMerge('dev', 'master'), false);
assert.strictEqual(canMerge('master', 'dev'), false);

assert.strictEqual(isValidCommitMessage('feat(order): add refund detail entry'), true);
assert.strictEqual(isValidCommitMessage('fix: handle login redirect'), true);
assert.strictEqual(isValidCommitMessage('docs(readme): update deploy guide'), true);
assert.strictEqual(isValidCommitMessage('update'), false);
assert.strictEqual(isValidCommitMessage('bug: handle login redirect'), false);
assert.strictEqual(isValidCommitMessage('feat:'), false);

assert.strictEqual(classifyBranch('refactor/20260528-cleanup-utils'), 'refactor');
assert.strictEqual(canMerge('refactor/20260528-cleanup-utils', 'dev'), true);
assert.strictEqual(canMerge('refactor/20260528-cleanup-utils', 'pre'), true);

console.log('Policy validation passed.');

