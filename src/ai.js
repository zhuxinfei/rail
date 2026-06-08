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
  const text = diff || '';
  if (text.length <= limit) return text;
  return `${text.slice(0, limit)}\n\n[diff truncated]`;
}

function buildPrompt({ stat, diff }) {
  return [
    'You write clear Git commit text for a component library or frontend project.',
    'Return strict JSON only with keys: commitSubject, plainSummary, changelogItems.',
    'commitSubject must be a valid Conventional Commit subject: type(optional-scope): Chinese message.',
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

function stripCodeFence(content) {
  return content
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
}

function parseAIResponse(body) {
  const content = body && body.choices && body.choices[0] &&
    body.choices[0].message && body.choices[0].message.content;
  if (!content) throw new Error('AI response missing message content');

  const parsed = JSON.parse(stripCodeFence(content));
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
  if (typeof fetchImpl !== 'function') throw new Error('fetch is not available');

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
  fs.appendFileSync(logFile, `${JSON.stringify(entry)}\n`);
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
