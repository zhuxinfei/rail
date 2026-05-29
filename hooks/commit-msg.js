#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { validateCommitMessage } = require('../src/policy');

const file = process.argv[2];
const message = fs.readFileSync(file, 'utf8').split('\n')[0].trim();

if (!validateCommitMessage(message)) {
  console.error(`Invalid commit message: ${message}`);
  console.error('Expected: type(scope): message or type: message');
  process.exit(1);
}

