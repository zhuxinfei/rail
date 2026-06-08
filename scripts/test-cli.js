#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const rail = path.resolve(__dirname, '..', 'bin', 'rail.js');

function run(command, args, cwd, options = {}) {
  return spawnSync(command, args, {
    cwd, encoding: 'utf8',
    input: options.input,
    env: options.env || process.env,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
}

function must(command, args, cwd, options = {}) {
  const result = run(command, args, cwd, options);
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed [${result.status}]\n  stdout: ${result.stdout}\n  stderr: ${result.stderr}`);
  }
  return result;
}

function mustFail(command, args, cwd) {
  const result = run(command, args, cwd);
  assert.notStrictEqual(result.status, 0, `${command} ${args.join(' ')} should fail`);
  return result;
}

function waitForFile(file, timeout = 5000) {
  const start = Date.now();
  while (!fs.existsSync(file)) {
    if (Date.now() - start > timeout) {
      throw new Error(`Timed out waiting for ${file}`);
    }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
  }
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rail-v2-'));

// Setup git repo
must('git', ['init'], tmp);
must('git', ['checkout', '-b', 'master'], tmp);
must('git', ['config', 'user.email', 'rail@example.com'], tmp);
must('git', ['config', 'user.name', 'Rail Test'], tmp);
fs.writeFileSync(path.join(tmp, 'README.md'), 'initial\n');
must('git', ['add', 'README.md'], tmp);
must('git', ['commit', '-m', 'feat: initial commit'], tmp);

// Create required branches
must('git', ['checkout', '-b', 'pre'], tmp);
must('git', ['checkout', 'master'], tmp);
must('git', ['checkout', '-b', 'dev'], tmp);
must('git', ['checkout', 'master'], tmp);

// Init
must('node', [rail, 'init', '--no-interactive'], tmp);
must('git', ['add', '.rail/config.json'], tmp);
must('git', ['commit', '-m', 'chore: init rail'], tmp);

// Doctor
const doctor = must('node', [rail, 'doctor'], tmp);
assert.match(doctor.stdout, /必要分支/);

// Status
const status = must('node', [rail, 'status'], tmp);
assert.match(status.stdout, /master/);

// CI tests
const ciPass = must('node', [rail, 'ci', '--source', 'pre', '--target', 'master'], tmp);
assert.match(ciPass.stdout, /CI policy passed/);

const ciFail = mustFail('node', [rail, 'ci', '--source', 'dev', '--target', 'pre'], tmp);
assert.match(ciFail.stderr, /forbidden/);

// Commit message hook test
fs.writeFileSync(path.join(tmp, '.git', 'COMMIT_EDITMSG'), 'bad message\n');
const hookFail = mustFail('node', [path.resolve(__dirname, '..', 'hooks', 'commit-msg.js'), path.join(tmp, '.git', 'COMMIT_EDITMSG')], tmp);
assert.match(hookFail.stderr, /Invalid commit message/);

fs.writeFileSync(path.join(tmp, '.git', 'COMMIT_EDITMSG'), 'feat(core): add feature\n');
must('node', [path.resolve(__dirname, '..', 'hooks', 'commit-msg.js'), path.join(tmp, '.git', 'COMMIT_EDITMSG')], tmp);

// Dirty worktree rejection
fs.appendFileSync(path.join(tmp, 'README.md'), 'dirty\n');
const dirtyReject = mustFail('node', [rail, 'start', 'feature', 'test-feature', '--no-interactive'], tmp);
assert.match(dirtyReject.stderr, /not clean/);

// Manual save still works without AI config
const manualSave = must('node', [rail, 'save', '--no-interactive', '--type', 'docs', '--message', 'update readme'], tmp, {
  env: {
    ...process.env,
    RAIL_AI_API_KEY: '',
    RAIL_AI_BASE_URL: '',
    RAIL_AI_MODEL: '',
  },
});
assert.match(manualSave.stdout, /docs: update readme/);

// AI-assisted save can use an OpenAI-compatible endpoint
const serverFile = path.join(tmp, 'ai-server.js');
const portFile = path.join(tmp, 'ai-port.txt');
fs.writeFileSync(serverFile, `
const fs = require('fs');
const http = require('http');
const server = http.createServer((req, res) => {
  req.resume();
  req.on('end', () => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({
        commitSubject: 'docs(readme): 补充 AI 提交流程说明',
        plainSummary: '这次更新补充了 README 里的 AI 提交流程说明。',
        changelogItems: ['补充 AI 提交流程说明。']
      }) } }]
    }));
  });
});
server.listen(0, '127.0.0.1', () => {
  fs.writeFileSync(${JSON.stringify(portFile)}, String(server.address().port));
});
process.on('SIGTERM', () => server.close(() => process.exit(0)));
`);
const server = spawn(process.execPath, [serverFile], {
  cwd: tmp,
  encoding: 'utf8',
  stdio: 'ignore',
});
try {
  waitForFile(portFile);
  const aiPort = fs.readFileSync(portFile, 'utf8').trim();

  fs.appendFileSync(path.join(tmp, 'README.md'), 'ai save\n');
  const aiSave = must('node', [rail, 'save', '--no-interactive'], tmp, {
    env: {
      ...process.env,
      RAIL_AI_API_KEY: 'test-key',
      RAIL_AI_BASE_URL: `http://127.0.0.1:${aiPort}/v1`,
      RAIL_AI_MODEL: 'test-model',
    },
  });
  assert.match(aiSave.stdout, /docs\(readme\): 补充 AI 提交流程说明/);
  const changesLog = fs.readFileSync(path.join(tmp, '.rail', 'logs', 'changes.log'), 'utf8');
  assert.match(changesLog, /AI 提交流程说明/);
} finally {
  server.kill();
}

console.log('CLI scenario tests passed.');
