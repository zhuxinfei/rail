'use strict';

const git = require('../git');
const { c, divider } = require('../output');

async function run({ cwd, config, flags }) {
  const commits = git.commitLog(20, cwd);

  divider();
  for (const commit of commits) {
    const typeMatch = commit.message.match(/^(\w+)/);
    const type = typeMatch ? typeMatch[1] : '';
    console.log(
      `  ${c.dim(commit.hash)}  ${c.commitType(type)}  ${commit.message}  ${c.dim(commit.author + ', ' + commit.relative)}`
    );
  }
  divider();
}

module.exports = { run };
