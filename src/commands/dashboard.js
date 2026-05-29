'use strict';

const { startServer } = require('../server');

async function run({ cwd, config, flags }) {
  const port = 3456;
  const server = await startServer(cwd, config, port);
  console.log(`\n  🚂 Rail Dashboard 已启动: http://localhost:${port}`);
  console.log('  按 Ctrl+C 停止\n');

  process.on('SIGINT', () => {
    server.close();
    console.log('\n看板已停止。');
    process.exit(0);
  });
}

module.exports = { run };
