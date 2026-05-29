'use strict';

const pkg = require('../package.json');
const rail = pkg.rail || {};

module.exports = {
  displayName: rail.displayName || 'Rail',
  cmdName: rail.cmdName || 'rail',
};
