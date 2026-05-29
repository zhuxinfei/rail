'use strict';

const COMMIT_TYPES = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'chore'];

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const COMMIT_MSG_RE = new RegExp(`^(${COMMIT_TYPES.map(escapeRegExp).join('|')})(\\([A-Za-z0-9_-]+\\))?: .{1,100}$`);

function classifyBranch(branch, config) {
  const branches = config.branches;
  if (branch === branches.production) return 'production';
  if (branch === branches.prerelease) return 'prerelease';
  if (branch === branches.integration) return 'integration';
  if (/^feature\/[0-9]{8}-[a-z0-9][a-z0-9-]*$/.test(branch)) return 'feature';
  if (/^hotfix\/[0-9]{8}-[a-z0-9][a-z0-9-]*$/.test(branch)) return 'hotfix';
  if (/^refactor\/[0-9]{8}-[a-z0-9][a-z0-9-]*$/.test(branch)) return 'refactor';
  return 'unknown';
}

function isWorkBranch(branch, config) {
  const kind = classifyBranch(branch, config);
  return kind === 'feature' || kind === 'hotfix' || kind === 'refactor';
}

function normalizeDescription(description) {
  return description
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-+/g, '-');
}

function dateStamp(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

function buildWorkBranchName(type, description, date = new Date()) {
  if (type !== 'feature' && type !== 'hotfix' && type !== 'refactor') {
    throw new Error('Branch type must be feature, hotfix, or refactor.');
  }
  const normalized = normalizeDescription(description);
  if (!normalized) {
    throw new Error('Description must contain letters or numbers.');
  }
  return `${type}/${dateStamp(date)}-${normalized}`;
}

function validateWorkBranchName(branch, config) {
  return isWorkBranch(branch, config);
}

function canCreateWorkBranch(type, fromBranch, config) {
  const validTypes = config.workBranchTypes || ['feature', 'hotfix', 'refactor'];
  return validTypes.includes(type) && fromBranch === config.branches.production;
}

function canMerge(source, target, config, mode = 'merge') {
  const sourceKind = classifyBranch(source, config);
  const targetKind = classifyBranch(target, config);
  const WORK_KINDS = new Set(['feature', 'hotfix', 'refactor']);

  if (sourceKind === 'integration' && targetKind !== 'unknown') {
    return false;
  }

  if (WORK_KINDS.has(sourceKind) && targetKind === 'integration') {
    return true;
  }

  if (WORK_KINDS.has(sourceKind) && targetKind === 'prerelease') {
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

function validateCommitMessage(message) {
  return COMMIT_MSG_RE.test(message);
}

module.exports = {
  COMMIT_TYPES,
  classifyBranch,
  isWorkBranch,
  normalizeDescription,
  dateStamp,
  buildWorkBranchName,
  validateWorkBranchName,
  canCreateWorkBranch,
  canMerge,
  validateCommitMessage
};

