'use strict';

const { spawnSync } = require('child_process');

function runGit(args, options = {}) {
  const cwd = options.cwd || process.cwd();
  if (options.dryRun) {
    console.log(`[dry-run] git ${args.join(' ')}`);
    return '';
  }

  const result = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      ...(options.env || {})
    },
    stdio: options.capture ? ['ignore', 'pipe', 'pipe'] : 'inherit'
  });

  if (result.status !== 0) {
    const detail = result.stderr ? result.stderr.trim() : `git ${args.join(' ')} failed`;
    throw new Error(detail);
  }

  return result.stdout ? result.stdout.trim() : '';
}

function captureGit(args, cwd) {
  return runGit(args, { cwd, capture: true });
}

function isGitRepository(cwd) {
  try {
    return captureGit(['rev-parse', '--is-inside-work-tree'], cwd) === 'true';
  } catch (_) {
    return false;
  }
}

function currentBranch(cwd) {
  return captureGit(['rev-parse', '--abbrev-ref', 'HEAD'], cwd);
}

function hasBranch(branch, cwd) {
  try {
    captureGit(['rev-parse', '--verify', branch], cwd);
    return true;
  } catch (_) {
    return false;
  }
}

function hasRemote(cwd) {
  try {
    return captureGit(['remote'], cwd).split('\n').filter(Boolean).length > 0;
  } catch (_) {
    return false;
  }
}

function ensureCleanWorktree(cwd) {
  const status = captureGit(['status', '--porcelain'], cwd);
  if (status) {
    throw new Error('Working tree is not clean. Commit or stash changes before running this command.');
  }
}

function switchBranch(branch, cwd, options = {}) {
  runGit(['checkout', branch], { cwd, dryRun: options.dryRun });
}

function createBranch(branch, cwd, options = {}) {
  runGit(['checkout', '-b', branch], { cwd, dryRun: options.dryRun });
}

function maybeFetch(cwd, options = {}) {
  if (hasRemote(cwd) || options.dryRun) {
    runGit(['fetch', 'origin'], { cwd, dryRun: options.dryRun });
  }
}

function maybePull(branch, cwd, options = {}) {
  if (hasRemote(cwd) || options.dryRun) {
    runGit(['pull', '--ff-only', 'origin', branch], { cwd, dryRun: options.dryRun });
  }
}

function maybePush(branch, cwd, options = {}) {
  if (hasRemote(cwd) || options.dryRun) {
    runGit(['push', 'origin', branch], { cwd, dryRun: options.dryRun });
  }
}

function stageAll(cwd) {
  runGit(['add', '-A'], { cwd });
}

function branches(cwd) {
  return captureGit(['branch', '--format=%(refname:short)'], cwd)
    .split('\n').filter(Boolean);
}

function mergedBranches(target, cwd, config) {
  const protectedBranches = config
    ? Object.values(config.branches)
    : ['master', 'pre', 'dev'];
  const exclude = new Set([target, ...protectedBranches]);
  return captureGit(['branch', '--merged', target, '--format=%(refname:short)'], cwd)
    .split('\n').filter(b => b && !exclude.has(b));
}

function deleteBranch(branch, cwd, forceRemote = false) {
  runGit(['branch', '-d', branch], { cwd });
  if (forceRemote && hasRemote(cwd)) {
    try { runGit(['push', 'origin', '--delete', branch], { cwd }); } catch (_) {
      console.error(`Warning: failed to delete remote branch ${branch}`);
    }
  }
}

function commitLog(count = 20, cwd) {
  return captureGit([
    'log', `-${count}`, '--format=%h|%s|%an|%ar'
  ], cwd).split('\n').filter(Boolean).map(line => {
    const [hash, message, author, relative] = line.split('|');
    return { hash, message, author, relative };
  });
}

function diffSummary(cwd, staged = false) {
  const args = ['diff', '--stat'];
  if (staged) args.push('--staged');
  return captureGit(args, cwd);
}

function diffText(cwd, staged = false) {
  const args = ['diff'];
  if (staged) args.push('--staged');
  return captureGit(args, cwd);
}

function diffStat(cwd, staged = false) {
  const args = ['diff', '--stat'];
  if (staged) args.push('--staged');
  return captureGit(args, cwd);
}

function traceBranch(branch, cwd, productionBranch = 'master') {
  const base = mergeBase(productionBranch, branch, cwd);
  const log = captureGit([
    'log', '--format=%h|%an|%ar|%s', `${base}..${branch}`
  ], cwd).split('\n').filter(Boolean).map(line => {
    const [hash, author, relative, ...msg] = line.split('|');
    return { hash, author, relative, message: msg.join('|') };
  });
  const mergeCommits = captureGit([
    'log', '--format=%h|%an|%ar|%s', '--merges', '--grep', branch
  ], cwd).split('\n').filter(Boolean).map(line => {
    const [hash, author, relative, ...msg] = line.split('|');
    return { hash, author, relative, message: msg.join('|') };
  });
  return { mergeBase: base, commits: log, merges: mergeCommits };
}

function mergeBase(source, target, cwd) {
  try {
    return captureGit(['merge-base', source, target], cwd);
  } catch (_) {
    return '';
  }
}

function mergePreview(source, target, cwd) {
  const base = mergeBase(target, source, cwd);
  if (!base) return { files: [], commits: [], base: '' };

  const commits = captureGit([
    'log', '--format=%h|%an|%s', `${base}..${source}`
  ], cwd).split('\n').filter(Boolean).map(line => {
    const [hash, author, ...msg] = line.split('|');
    return { hash, author: author || '', message: msg.join('|') };
  });

  const filesChanged = captureGit([
    'diff', '--name-only', `${target}...${source}`
  ], cwd).split('\n').filter(Boolean);

  const conflictFiles = [];
  try {
    const result = captureGit(['diff', '--name-only', '--diff-filter=U', `${target}...${source}`], cwd);
    if (result) conflictFiles.push(...result.split('\n').filter(Boolean));
  } catch (_) {}

  // Files also changed on target since fork
  const hotFiles = [];
  try {
    const baseTarget = captureGit(['merge-base', target, source], cwd);
    const changed = captureGit(['diff', '--name-only', baseTarget, target], cwd)
      .split('\n').filter(Boolean);
    const sourceChanged = new Set(filesChanged);
    hotFiles.push(...changed.filter(f => sourceChanged.has(f)));
  } catch (_) {}

  return { files: filesChanged, commits, hotFiles, base };
}

function aheadBehind(branch, cwd) {
  if (!hasRemote(cwd)) return { ahead: 0, behind: 0 };
  try {
    const ahead = parseInt(captureGit(['rev-list', '--count', `origin/${branch}..${branch}`], cwd)) || 0;
    const behind = parseInt(captureGit(['rev-list', '--count', `${branch}..origin/${branch}`], cwd)) || 0;
    return { ahead, behind };
  } catch (_) {
    return { ahead: 0, behind: 0 };
  }
}

function currentCommit(cwd) {
  return captureGit(['rev-parse', '--short', 'HEAD'], cwd);
}

function hasUnstagedChanges(cwd) {
  return captureGit(['status', '--porcelain'], cwd).length > 0;
}

function gitUser(cwd) {
  try {
    const name = captureGit(['config', 'user.name'], cwd);
    const email = captureGit(['config', 'user.email'], cwd);
    return name ? `${name} <${email}>` : '';
  } catch (_) {
    return '';
  }
}

function mergeStatus(cwd) {
  try {
    const state = captureGit(['status', '--porcelain'], cwd);
    const hasConflict = state.split('\n').some(line => /^(U.|.U|AA|DD)/.test(line));
    const mergeHead = (() => { try { return captureGit(['rev-parse', 'MERGE_HEAD'], cwd); } catch (_) { return ''; } })();
    return { inProgress: !!mergeHead, hasConflict, mergeHead };
  } catch (_) {
    return { inProgress: false, hasConflict: false, mergeHead: '' };
  }
}

function abortMerge(cwd) {
  try { runGit(['merge', '--abort'], { cwd }); return true; } catch (_) { return false; }
}

module.exports = {
  gitUser,
  runGit,
  captureGit,
  isGitRepository,
  currentBranch,
  hasBranch,
  hasRemote,
  ensureCleanWorktree,
  switchBranch,
  createBranch,
  maybeFetch,
  maybePull,
  maybePush,
  stageAll,
  branches,
  mergedBranches,
  deleteBranch,
  commitLog,
  diffSummary,
  diffText,
  diffStat,
  traceBranch,
  aheadBehind,
  currentCommit,
  hasUnstagedChanges,
  mergeStatus,
  abortMerge,
  mergePreview
};
