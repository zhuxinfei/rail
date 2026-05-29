#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const ROOT = path.resolve(__dirname, '..');
const PKG_FILE = path.join(ROOT, 'package.json');

function ask(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => rl.question(q, ans => { rl.close(); resolve(ans.trim()); }));
}

async function main() {
  const pkg = JSON.parse(fs.readFileSync(PKG_FILE, 'utf8'));
  const oldCmd = pkg.rail.cmdName || 'rail';
  const oldDisplay = pkg.rail.displayName || 'Rail';

  console.log('⚠  此操作需维护者权限，将修改源码中的包名、命令名和 bin 文件。');
  console.log(`当前名称: ${oldDisplay}  (命令: ${oldCmd})`);
  console.log();

  const newCmd = await ask(`新命令名 (如 g2, grd, law): `);
  if (!newCmd) { console.log('已取消。'); return; }

  const newDisplay = await ask(`新显示名 (如 Git规, Guard): `);
  if (!newDisplay) { console.log('已取消。'); return; }

  // 1. Update package.json
  pkg.rail.cmdName = newCmd;
  pkg.rail.displayName = newDisplay;

  // Update bin entry
  const oldBinKey = Object.keys(pkg.bin)[0];
  delete pkg.bin[oldBinKey];
  pkg.bin[newCmd] = `./bin/${newCmd}.js`;

  fs.writeFileSync(PKG_FILE, JSON.stringify(pkg, null, 2) + '\n');

  // 2. Rename bin file
  const oldBin = path.join(ROOT, 'bin', `${oldCmd}.js`);
  const newBin = path.join(ROOT, 'bin', `${newCmd}.js`);
  if (fs.existsSync(oldBin)) {
    fs.renameSync(oldBin, newBin);
  }

  // 3. Update docs/index.html
  const docsFile = path.join(ROOT, 'docs', 'index.html');
  if (fs.existsSync(docsFile)) {
    let html = fs.readFileSync(docsFile, 'utf8');
    html = html.replace(new RegExp(oldCmd, 'g'), newCmd);
    html = html.replace(new RegExp(oldDisplay, 'g'), newDisplay);
    fs.writeFileSync(docsFile, html);
  }

  console.log();
  console.log(`✓ 已改名: ${oldCmd} → ${newCmd} / ${oldDisplay} → ${newDisplay}`);
  console.log(`  重新执行 npm link 生效`);
}

main().catch(e => { console.error(e.message); process.exit(1); });
