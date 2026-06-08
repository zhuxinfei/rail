#!/usr/bin/env node
'use strict';

const assert = require('assert');

// Test types.js
const { COMMIT_TYPES, BRANCH_TYPES, buildDefaultMessage, commitTypeChoices, branchTypeChoices } = require('../src/types');
assert.strictEqual(COMMIT_TYPES.length, 8);
assert.strictEqual(BRANCH_TYPES.length, 3);
assert.strictEqual(buildDefaultMessage('feat', 'auth', 'login'), 'add auth login feature');
assert.strictEqual(buildDefaultMessage('fix', '', 'crash'), 'fix crash issue');
assert.strictEqual(commitTypeChoices().length, 8);
assert.strictEqual(branchTypeChoices().length, 3);

// Test policy.js
const policy = require('../src/policy');
const { DEFAULT_CONFIG } = require('../src/config');

assert.strictEqual(policy.buildWorkBranchName('feature', 'Privacy Policy', new Date(2026, 4, 28)), 'feature/20260528-privacy-policy');
assert.strictEqual(policy.buildWorkBranchName('refactor', 'cleanup utils', new Date(2026, 4, 28)), 'refactor/20260528-cleanup-utils');
assert.strictEqual(policy.classifyBranch('refactor/20260528-cleanup-utils', DEFAULT_CONFIG), 'refactor');
assert.strictEqual(policy.canMerge('refactor/20260528-cleanup-utils', 'dev', DEFAULT_CONFIG), true);
assert.strictEqual(policy.canMerge('dev', 'master', DEFAULT_CONFIG), false);
assert.strictEqual(policy.canMerge('master', 'dev', DEFAULT_CONFIG, 'sync'), true);
assert.strictEqual(policy.validateCommitMessage('feat(auth): add login'), true);
assert.strictEqual(policy.validateCommitMessage('bad message'), false);

// Test config.js
const config = require('../src/config');
assert.strictEqual(config.DEFAULT_CONFIG.workBranchTypes.includes('refactor'), true);

// Test output.js
const output = require('../src/output');
assert.strictEqual(typeof output.c.ok, 'function');
assert.strictEqual(typeof output.done, 'function');

// Test cli.js
const cli = require('../src/cli');
assert.strictEqual(typeof cli.main, 'function');
assert.strictEqual(typeof cli.parseArgs, 'function');

// Test ai.js
const ai = require('../src/ai');
const oldEnv = { ...process.env };
delete process.env.RAIL_AI_API_KEY;
delete process.env.RAIL_AI_BASE_URL;
delete process.env.RAIL_AI_MODEL;
assert.strictEqual(ai.loadAIConfig().enabled, false);

process.env.RAIL_AI_API_KEY = 'test-key';
process.env.RAIL_AI_BASE_URL = 'https://ai.example.test/v1';
process.env.RAIL_AI_MODEL = 'test-model';
const aiConfig = ai.loadAIConfig();
assert.strictEqual(aiConfig.enabled, true);
assert.strictEqual(aiConfig.apiKey, 'test-key');
assert.strictEqual(aiConfig.baseUrl, 'https://ai.example.test/v1');
assert.strictEqual(aiConfig.model, 'test-model');

const truncated = ai.truncateDiff('a'.repeat(120), 20);
assert.strictEqual(truncated.includes('[diff truncated]'), true);
assert.strictEqual(truncated.length <= 60, true);
assert.match(ai.buildPrompt({ stat: 'README.md | 1 +', diff: '+hello' }), /commitSubject .*Chinese/i);

const parsed = ai.parseAIResponse({
  choices: [{ message: { content: JSON.stringify({
    commitSubject: 'feat(button): improve disabled state',
    plainSummary: 'Disabled buttons are clearer.',
    changelogItems: ['Improved Button disabled styling.']
  }) } }]
});
assert.strictEqual(parsed.commitSubject, 'feat(button): improve disabled state');
assert.strictEqual(parsed.plainSummary, 'Disabled buttons are clearer.');
assert.deepStrictEqual(parsed.changelogItems, ['Improved Button disabled styling.']);
process.env = oldEnv;

// Test git.js
const git = require('../src/git');
assert.strictEqual(typeof git.diffText, 'function');
assert.strictEqual(typeof git.diffStat, 'function');

// Test parseArgs
const { args, flags } = cli.parseArgs(['start', 'feature', '--dry-run']);
assert.strictEqual(args[0], 'feature');
assert.strictEqual(flags.dryRun, true);

const ciParse = cli.parseArgs(['ci', '--source', 'pre', '--target', 'master']);
assert.strictEqual(ciParse.flags.source, 'pre');
assert.strictEqual(ciParse.flags.target, 'master');

console.log('Unit tests passed.');
