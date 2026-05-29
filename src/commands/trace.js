'use strict';

const fs = require('fs');
const path = require('path');
const { select, search } = require('@inquirer/prompts');
const chalk = require('chalk');
const git = require('../git');
const { classifyBranch } = require('../policy');
const { ACTION_ICONS, ACTION_LABELS, readOpsLog } = require('../types');
const { c, divider } = require('../output');

function applyFilters(ops, filters) {
  let result = ops;
  if (filters.branch) {
    result = result.filter(e => e.detail.includes(filters.branch));
  }
  if (filters.user) {
    const u = filters.user.toLowerCase();
    result = result.filter(e => e.user.toLowerCase().includes(u));
  }
  if (filters.action) {
    result = result.filter(e => e.action === filters.action);
  }
  if (filters.since) {
    result = result.filter(e => e.ts >= filters.since);
  }
  return result;
}

function filterDesc(filters) {
  const parts = [];
  if (filters.branch) parts.push(`分支: ${filters.branch}`);
  if (filters.user) parts.push(`操作人: ${filters.user}`);
  if (filters.action) parts.push(`操作: ${ACTION_LABELS[filters.action] || filters.action}`);
  if (filters.since) parts.push(`自: ${filters.since.slice(0, 10)}`);
  return parts.length ? parts.join(' | ') : '无筛选';
}

function timeline(entries) {
  if (!entries.length) {
    console.log(`  ${c.dim('暂无匹配的操作记录')}`);
    return;
  }

  for (const e of entries.slice(-40)) {
    const icon = ACTION_ICONS[e.action] || '•';
    const label = ACTION_LABELS[e.action] || e.action;
    const time = e.ts.slice(0, 19).replace('T', ' ');
    const user = e.user.split('<')[0].trim();
    console.log(
      `  ${icon}  ${chalk.cyan(time)}  ${chalk.bold(user)}  ${chalk.green(label)}  ${c.dim(e.detail)}`
    );
  }
}

async function run({ cwd, config, args, flags }) {
  const ops = readOpsLog(cwd);

  // CLI flag mode (non-interactive / CI)
  if (flags.user || flags.action || flags.since) {
    const filters = {
      branch: args[0] || null,
      user: flags.user || null,
      action: flags.action || null,
      since: flags.since || null,
    };
    showFiltered(ops, filters, cwd, config);
    return;
  }

  // Interactive mode
  const dim = await select({
    message: '按什么维度查询？',
    choices: [
      { name: '🔍  全字段搜索（分支/操作人/类型 通搜）', value: 'all' },
      { name: '📂  按分支', value: 'branch' },
      { name: '👤  按操作人', value: 'user' },
      { name: '🏷  按操作类型', value: 'action' },
      { name: '📋  全部操作记录', value: 'timeline_all' },
    ],
    loop: false,
  });

  const handlers = {
    timeline_all: () => showFiltered(ops, {}, cwd, config),
    all: () => searchAll(ops, cwd, config),
    branch: () => searchByBranch(ops, cwd, config),
    user: () => searchByUser(ops, cwd, config),
    action: () => searchByAction(ops, cwd, config),
  };
  const handler = handlers[dim];
  if (handler) await handler();
}

async function searchAll(ops, cwd, config) {
  const keyword = await search({
    message: '搜索（分支名/操作人/操作类型 通搜）：',
    source: async (term) => {
      const q = term.toLowerCase();
      const filtered = ops.filter(e =>
        !q || e.detail.toLowerCase().includes(q) ||
        e.user.toLowerCase().includes(q) ||
        e.action.toLowerCase().includes(q)
      );
      const count = filtered.length;
      return [{
        name: term
          ? `🔍  匹配 ${count} 条记录，回车查看详情`
          : `📋  共 ${count} 条记录，回车查看全部`,
        value: JSON.stringify({ type: 'keyword', keyword: term }),
      }];
    },
  });

  showFiltered(ops, { keyword: JSON.parse(keyword).keyword || '' }, cwd, config);
}

async function searchByBranch(ops, cwd, config) {
  const allBranches = git.branches(cwd);
  const branch = await search({
    message: '搜索分支名：',
    source: async (term) => {
      const filtered = allBranches.filter(b => {
        if (!term) return /^(feature|hotfix|refactor)\//.test(b);
        return b.toLowerCase().includes(term.toLowerCase());
      });
      return filtered.slice(0, 30).map(b => ({
        name: `${b}  [${classifyBranch(b, config)}]`,
        value: b,
      }));
    },
  });

  showFiltered(ops, { branch }, cwd, config);
}

async function searchByUser(ops, cwd, config) {
  const users = [...new Set(ops.map(e => e.user.split('<')[0].trim()))];
  const user = await search({
    message: '搜索操作人：',
    source: async (term) => {
      const q = term.toLowerCase();
      const filtered = users.filter(u => !q || u.toLowerCase().includes(q));
      return filtered.slice(0, 15).map(u => ({ name: `👤  ${u}`, value: u }));
    },
  });

  showFiltered(ops, { user }, cwd, config);
}

async function searchByAction(ops, cwd, config) {
  const action = await select({
    message: '选择操作类型：',
    choices: [
      { name: '📋  全部', value: '' },
      ...Object.entries(ACTION_LABELS).map(([val, label]) => ({
        name: `${ACTION_ICONS[val] || '•'}  ${label} (${val})`,
        value: val,
      })),
    ],
    loop: false,
  });

  showFiltered(ops, action ? { action } : {}, cwd, config);
}

function showFiltered(ops, filters, cwd, config) {
  let filtered = ops;

  if (filters.keyword) {
    const q = filters.keyword.toLowerCase();
    filtered = filtered.filter(e =>
      e.detail.toLowerCase().includes(q) ||
      e.user.toLowerCase().includes(q) ||
      e.action.toLowerCase().includes(q)
    );
  } else {
    filtered = applyFilters(filtered, filters);
  }

  divider();
  console.log(`${c.bold('筛选条件:')}  ${c.dim(filterDesc(filters))}`);
  console.log(`${c.bold('匹配记录:')}  ${filtered.length} 条\n`);

  if (filters.branch) {
    const { mergeBase, commits } = git.traceBranch(filters.branch, cwd, config.branches.production);
    console.log(`${c.bold('分支:')}  ${filters.branch}`);
    console.log(`${c.bold('基于:')}  ${mergeBase}\n`);

    if (commits.length) {
      console.log(`${c.bold('Git 提交:')}`);
      for (const commit of commits.slice(-10)) {
        console.log(`  ${c.dim(commit.hash)}  ${commit.message}  ${c.dim(commit.author)}`);
      }
      console.log();
    }
  }

  console.log(`${c.bold('操作时间线:')}`);
  timeline(filtered);
  divider();
}

module.exports = { run };
