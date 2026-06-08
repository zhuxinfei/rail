# AI Commit Summary Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add AI-assisted commit suggestions to `rail save` while preserving the existing manual commit flow whenever AI is unavailable.

**Architecture:** Add a focused `src/ai.js` module for environment detection, diff preparation, OpenAI-compatible requests, response parsing, and changes-log writing. Extend `src/git.js` with diff capture helpers. Update `src/commands/save.js` to try AI before the existing commit prompts and to fall back cleanly.

**Tech Stack:** Node.js CommonJS, built-in `fetch` available on Node 18+, existing `@inquirer/prompts`, existing `assert`-based tests.

---

## File Map

- Create `src/ai.js`: AI config, diff truncation, prompt construction, chat completion request, response parsing, and changes-log append.
- Modify `src/git.js`: add captured diff helpers for unstaged/staged content.
- Modify `src/commands/save.js`: insert AI suggestion flow before current manual commit prompt.
- Modify `src/cli.js`: no new command needed.
- Modify `scripts/test-unit.js`: unit tests for AI helpers.
- Modify `scripts/test-cli.js`: CLI scenario coverage for fallback behavior and AI-assisted non-interactive commit.

## Task 1: AI Helper Module

**Files:**
- Create: `src/ai.js`
- Modify: `scripts/test-unit.js`

- [ ] **Step 1: Write failing unit tests for AI helpers**

Add tests to `scripts/test-unit.js`:

```javascript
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
```

- [ ] **Step 2: Run unit tests and verify failure**

Run: `npm.cmd run test:unit`

Expected: failure because `../src/ai` does not exist.

- [ ] **Step 3: Implement `src/ai.js`**

Create `src/ai.js` with these exports:

```javascript
'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULT_DIFF_LIMIT = 12000;

function loadAIConfig(env = process.env) {
  const apiKey = env.RAIL_AI_API_KEY;
  const baseUrl = env.RAIL_AI_BASE_URL;
  const model = env.RAIL_AI_MODEL;
  return {
    enabled: Boolean(apiKey && baseUrl && model),
    apiKey,
    baseUrl,
    model,
  };
}

function truncateDiff(diff, limit = DEFAULT_DIFF_LIMIT) {
  if (!diff || diff.length <= limit) return diff || '';
  return `${diff.slice(0, limit)}\n\n[diff truncated]`;
}

function buildPrompt({ stat, diff }) {
  return [
    'You write clear Git commit text for a component library or frontend project.',
    'Return strict JSON only with keys: commitSubject, plainSummary, changelogItems.',
    'commitSubject must be a valid Conventional Commit subject: type(optional-scope): message.',
    'Use one of these types: feat, fix, docs, style, refactor, perf, test, chore.',
    'plainSummary should be natural plain language in Chinese unless the diff clearly uses English docs.',
    'changelogItems should be concise user-facing Chinese bullet texts for release notes.',
    '',
    'Diff stat:',
    stat || '(none)',
    '',
    'Diff:',
    truncateDiff(diff || ''),
  ].join('\n');
}

function parseAIResponse(body) {
  const content = body && body.choices && body.choices[0] &&
    body.choices[0].message && body.choices[0].message.content;
  if (!content) throw new Error('AI response missing message content');

  const cleaned = content.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
  const parsed = JSON.parse(cleaned);
  if (!parsed.commitSubject || !parsed.plainSummary || !Array.isArray(parsed.changelogItems)) {
    throw new Error('AI response missing required fields');
  }
  return {
    commitSubject: String(parsed.commitSubject).trim(),
    plainSummary: String(parsed.plainSummary).trim(),
    changelogItems: parsed.changelogItems.map(item => String(item).trim()).filter(Boolean),
  };
}

async function suggestCommit({ stat, diff, config = loadAIConfig(), fetchImpl = fetch }) {
  if (!config.enabled) return null;
  const url = `${config.baseUrl.replace(/\/$/, '')}/chat/completions`;
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      messages: [
        { role: 'system', content: 'You are a senior engineer helping write accurate commit messages.' },
        { role: 'user', content: buildPrompt({ stat, diff }) },
      ],
      temperature: 0.2,
    }),
  });
  if (!res.ok) throw new Error(`AI request failed: ${res.status}`);
  return parseAIResponse(await res.json());
}

function appendChangeLog(cwd, entry) {
  const logDir = path.join(cwd, '.rail', 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  const logFile = path.join(logDir, 'changes.log');
  fs.appendFileSync(logFile, JSON.stringify(entry) + '\n');
}

module.exports = {
  DEFAULT_DIFF_LIMIT,
  loadAIConfig,
  truncateDiff,
  buildPrompt,
  parseAIResponse,
  suggestCommit,
  appendChangeLog,
};
```

- [ ] **Step 4: Run unit tests and verify pass**

Run: `npm.cmd run test:unit`

Expected: `Unit tests passed.`

## Task 2: Git Diff Helpers

**Files:**
- Modify: `src/git.js`
- Modify: `scripts/test-unit.js`

- [ ] **Step 1: Write failing tests for exported helper names**

Add to `scripts/test-unit.js`:

```javascript
const git = require('../src/git');
assert.strictEqual(typeof git.diffText, 'function');
assert.strictEqual(typeof git.diffStat, 'function');
```

- [ ] **Step 2: Run unit tests and verify failure**

Run: `npm.cmd run test:unit`

Expected: failure because `diffText` and `diffStat` are not exported.

- [ ] **Step 3: Implement helpers**

In `src/git.js`, add:

```javascript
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
```

Export both functions from `module.exports`.

- [ ] **Step 4: Run unit tests and verify pass**

Run: `npm.cmd run test:unit`

Expected: `Unit tests passed.`

## Task 3: Save Command AI Flow

**Files:**
- Modify: `src/commands/save.js`
- Modify: `scripts/test-cli.js`

- [ ] **Step 1: Write CLI test for fallback without AI**

Extend `scripts/test-cli.js` after the dirty worktree rejection section with a clean manual non-interactive save scenario:

```javascript
must('git', ['checkout', 'master'], tmp);
fs.appendFileSync(path.join(tmp, 'README.md'), 'manual save\n');
const manualSave = must('node', [rail, 'save', '--no-interactive', '--type', 'docs', '--message', 'update readme'], tmp);
assert.match(manualSave.stdout, /docs: update readme/);
```

- [ ] **Step 2: Write CLI test for AI-assisted non-interactive save**

Use a tiny local HTTP server inside `scripts/test-cli.js` to return an OpenAI-compatible response, then run `rail save --no-interactive` with AI env vars:

```javascript
const http = require('http');

async function withAIServer(handler) {
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        choices: [{ message: { content: JSON.stringify({
          commitSubject: 'docs(readme): describe ai save flow',
          plainSummary: '杩欐鏇存柊琛ュ厖浜?README 閲岀殑 AI 鎻愪氦娴佺▼璇存槑銆?,
          changelogItems: ['琛ュ厖 AI 鎻愪氦娴佺▼璇存槑銆?]
        }) } }]
      }));
    });
  });
  await new Promise(resolve => server.listen(0, resolve));
  try {
    await handler(`http://127.0.0.1:${server.address().port}/v1`);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

withAIServer(async (baseUrl) => {
  fs.appendFileSync(path.join(tmp, 'README.md'), 'ai save\n');
  const result = run('node', [rail, 'save', '--no-interactive'], tmp, {
    env: {
      ...process.env,
      RAIL_AI_API_KEY: 'test-key',
      RAIL_AI_BASE_URL: baseUrl,
      RAIL_AI_MODEL: 'test-model',
    },
  });
  if (result.status !== 0) {
    throw new Error(`AI save failed\nstdout: ${result.stdout}\nstderr: ${result.stderr}`);
  }
  assert.match(result.stdout, /docs\(readme\): describe ai save flow/);
  const changesLog = fs.readFileSync(path.join(tmp, '.rail', 'logs', 'changes.log'), 'utf8');
  assert.match(changesLog, /AI 鎻愪氦娴佺▼璇存槑/);
});
```

Also update the local `run()` helper in `scripts/test-cli.js` to pass optional env:

```javascript
env: options.env || process.env,
```

- [ ] **Step 3: Run CLI tests and verify failure**

Run: `npm.cmd run test:cli`

Expected: failure because `save` does not call AI yet.

- [ ] **Step 4: Implement AI flow in `save.js`**

At the top of `src/commands/save.js`, import:

```javascript
const ai = require('../ai');
```

Before manual prompt logic in normal commit mode:

```javascript
const stat = git.diffStat(cwd);
const diff = git.diffText(cwd);
let aiSuggestion = null;
try {
  aiSuggestion = await ai.suggestCommit({ stat, diff });
} catch (e) {
  console.log(c.warn('AI suggestion unavailable; falling back to manual commit text.'));
}
```

In non-interactive mode, use the AI subject only if present and valid:

```javascript
if (flags.interactive === false && aiSuggestion && validateCommitMessage(aiSuggestion.commitSubject)) {
  const full = aiSuggestion.commitSubject;
  step('鏆傚瓨鎵€鏈夋敼鍔?..');
  git.stageAll(cwd);
  git.runGit(['commit', '-m', full], { cwd });
  const hash = git.currentCommit(cwd);
  const branch = git.currentBranch(cwd);
  ai.appendChangeLog(cwd, {
    ts: new Date().toISOString(),
    branch,
    commit: hash,
    subject: full,
    plainSummary: aiSuggestion.plainSummary,
    changelogItems: aiSuggestion.changelogItems,
  });
  opLog(cwd, 'save', `commit ${hash} on ${branch}`);
  done(`${full}  (${hash})`);
  return;
}
```

In interactive mode, display the suggestion and use `select` plus `input` to accept, edit, or skip:

```javascript
if (flags.interactive !== false && aiSuggestion && validateCommitMessage(aiSuggestion.commitSubject)) {
  console.log(c.bold('\nAI 寤鸿:'));
  console.log(`  ${aiSuggestion.commitSubject}`);
  console.log(c.dim(`  ${aiSuggestion.plainSummary}`));
  const choice = await select({
    message: '浣跨敤 AI 鎻愪氦淇℃伅锛?,
    choices: [
      { name: '浣跨敤寤鸿', value: 'accept' },
      { name: '缂栬緫寤鸿', value: 'edit' },
      { name: '鎵嬪姩濉啓', value: 'manual' },
    ],
    loop: false,
  });
  if (choice !== 'manual') {
    const full = choice === 'edit'
      ? await input({ message: '鎻愪氦淇℃伅:', default: aiSuggestion.commitSubject })
      : aiSuggestion.commitSubject;
    if (!validateCommitMessage(full)) {
      console.error(`鎻愪氦淇℃伅鏍煎紡涓嶆纭? ${full}`);
      process.exit(1);
    }
    step('鏆傚瓨鎵€鏈夋敼鍔?..');
    git.stageAll(cwd);
    git.runGit(['commit', '-m', full], { cwd });
    const hash = git.currentCommit(cwd);
    const branch = git.currentBranch(cwd);
    ai.appendChangeLog(cwd, {
      ts: new Date().toISOString(),
      branch,
      commit: hash,
      subject: full,
      plainSummary: aiSuggestion.plainSummary,
      changelogItems: aiSuggestion.changelogItems,
    });
    opLog(cwd, 'save', `commit ${hash} on ${branch}`);
    done(`${full}  (${hash})`);
    return;
  }
}
```

Leave the existing manual type/scope/message logic unchanged after this block.

- [ ] **Step 5: Run CLI tests and verify pass**

Run: `npm.cmd run test:cli`

Expected: `CLI scenario tests passed.`

## Task 4: Full Verification

**Files:**
- No source edits.

- [ ] **Step 1: Run policy validation**

Run: `npm.cmd run validate:policy`

Expected: command exits `0`.

- [ ] **Step 2: Run unit tests**

Run: `npm.cmd run test:unit`

Expected: `Unit tests passed.`

- [ ] **Step 3: Run CLI tests**

Run: `npm.cmd run test:cli`

Expected: `CLI scenario tests passed.`

- [ ] **Step 4: Run full test script**

Run: `npm.cmd test`

Expected: validation, unit tests, and CLI tests all pass.
