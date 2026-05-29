'use strict';

const COMMIT_TYPES = [
  { type: 'feat', label: '新功能', emoji: '✨', template: 'add [scope] [desc] feature' },
  { type: 'fix', label: '修复', emoji: '🐛', template: 'fix [scope] [desc] issue' },
  { type: 'docs', label: '文档', emoji: '📝', template: 'update [scope] documentation' },
  { type: 'style', label: '样式', emoji: '🎨', template: 'adjust [scope] styles' },
  { type: 'refactor', label: '重构', emoji: '🔧', template: 'refactor [scope] code' },
  { type: 'perf', label: '性能', emoji: '⚡', template: 'optimize [scope] performance' },
  { type: 'test', label: '测试', emoji: '✅', template: 'add [scope] tests' },
  { type: 'chore', label: '杂项', emoji: '📦', template: 'update [scope] config' },
];

const BRANCH_TYPES = [
  { type: 'feature', label: '新功能开发', emoji: '🚀', template: 'feature/YYYYMMDD-desc' },
  { type: 'hotfix', label: '线上问题修复', emoji: '🐛', template: 'hotfix/YYYYMMDD-desc' },
  { type: 'refactor', label: '代码重构', emoji: '🔧', template: 'refactor/YYYYMMDD-desc' },
];

function getCommitType(type) {
  return COMMIT_TYPES.find(t => t.type === type) || null;
}

function getBranchType(type) {
  return BRANCH_TYPES.find(t => t.type === type) || null;
}

function buildDefaultMessage(type, scope, desc) {
  const ct = getCommitType(type);
  if (!ct) return desc;
  return ct.template
    .replace('[scope]', scope || '')
    .replace('[desc]', desc || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function commitTypeChoices() {
  return COMMIT_TYPES.map(ct => ({
    name: `${ct.emoji}  ${ct.type}  — ${ct.label}`,
    value: ct.type,
    description: ct.template,
  }));
}

function branchTypeChoices() {
  return BRANCH_TYPES.map(bt => ({
    name: `${bt.emoji}  ${bt.type}  — ${bt.label}`,
    value: bt.type,
  }));
}

const ACTION_ICONS = {
  start: '🚀', save: '💾', push: '📤', ship: '📥',
  release: '🚢', 'sync-dev': '🔄', undo: '↩', cleanup: '🗑',
};

const ACTION_LABELS = {
  start: '创建分支', save: '提交', push: '推送', ship: '合入',
  release: '发布', 'sync-dev': '同步dev', undo: '撤销', cleanup: '清理',
};

const BRANCH_COLORS = {
  feature: '#58a6ff', hotfix: '#f0883e', refactor: '#a371f7',
  production: '#e6edf3', prerelease: '#f0883e', integration: '#7ee787',
};

function readOpsLog(cwd) {
  const fs = require('fs');
  const path = require('path');
  const logFile = path.join(cwd, '.rail', 'logs', 'operations.log');
  if (!fs.existsSync(logFile)) return [];
  return fs.readFileSync(logFile, 'utf8')
    .split('\n').filter(Boolean)
    .map(line => {
      const [ts, user, action, detail] = line.split(' | ');
      return { ts, user, action, detail };
    });
}

module.exports = {
  COMMIT_TYPES,
  BRANCH_TYPES,
  ACTION_ICONS,
  ACTION_LABELS,
  BRANCH_COLORS,
  getCommitType,
  getBranchType,
  buildDefaultMessage,
  commitTypeChoices,
  branchTypeChoices,
  readOpsLog,
};
