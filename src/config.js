'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULT_CONFIG = {
  branches: {
    production: 'master',
    prerelease: 'pre',
    integration: 'dev'
  },
  workBranchTypes: ['feature', 'hotfix', 'refactor'],
  requireCleanWorktree: true
};

function configPath(cwd) {
  return path.join(cwd, '.rail', 'config.json');
}

function loadConfig(cwd) {
  const file = configPath(cwd);
  if (!fs.existsSync(file)) {
    return DEFAULT_CONFIG;
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      branches: {
        ...DEFAULT_CONFIG.branches,
        ...(parsed.branches || {})
      },
      workBranchTypes: parsed.workBranchTypes || DEFAULT_CONFIG.workBranchTypes
    };
  } catch (e) {
    console.error(`Failed to parse ${file}: ${e.message}`);
    return DEFAULT_CONFIG;
  }
}

function writeDefaultConfig(cwd) {
  const dir = path.join(cwd, '.rail');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(configPath(cwd), `${JSON.stringify(DEFAULT_CONFIG, null, 2)}\n`);
}

module.exports = {
  DEFAULT_CONFIG,
  configPath,
  loadConfig,
  writeDefaultConfig
};

