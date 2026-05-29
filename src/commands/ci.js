'use strict';

const { canMerge, validateCommitMessage } = require('../policy');
const git = require('../git');

async function run({ cwd, config, flags }) {
  const source = flags.source;
  const target = flags.target;
  if (!source || !target) {
    console.error('rail ci requires --source <branch> and --target <branch>.');
    process.exit(1);
  }

  if (!canMerge(source, target, config)) {
    console.error(`CI rejected forbidden flow: ${source} -> ${target}`);
    process.exit(1);
  }

  if (flags.range) {
    const messages = git.captureGit(['log', '--format=%s', flags.range], cwd)
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const invalid = messages.filter((message) => !validateCommitMessage(message));
    if (invalid.length) {
      console.error(`CI rejected invalid commit message: ${invalid[0]}`);
      process.exit(1);
    }
  }

  console.log(`CI policy passed: ${source} -> ${target}`);
}

module.exports = { run };
