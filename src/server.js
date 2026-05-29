'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const git = require('./git');
const { classifyBranch } = require('./policy');
const { ACTION_ICONS, BRANCH_COLORS, readOpsLog } = require('./types');

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildDashboardHTML(config, cwd) {
  const branchList = git.branches(cwd).map(b => ({
    name: b,
    kind: classifyBranch(b, config),
    current: b === git.currentBranch(cwd),
  }));

  const branchItems = branchList.map(b => {
    const color = BRANCH_COLORS[b.kind] || '#8b949e';
    return `<div class="branch-item ${b.current ? 'current' : ''}">
      <span class="branch-dot" style="background:${color}"></span>
      <span class="branch-name">${esc(b.name)}</span>
      <span class="branch-kind" style="color:${color}">${esc(b.kind)}</span>
    </div>`;
  }).join('');

  const ops = readOpsLog(cwd);
  const opsHTML = ops.slice(0, 20).map(op => {
    const icon = ACTION_ICONS[op.action] || '•';
    const time = op.ts.slice(0, 19).replace('T', ' ');
    const user = op.user.split('<')[0].trim();
    return `<div class="op-item">
      <span class="op-icon">${icon}</span>
      <span class="op-time">${time}</span>
      <span class="op-user">${esc(user)}</span>
      <span class="op-detail">${esc(op.detail)}</span>
    </div>`;
  }).join('');

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Rail Dashboard</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans SC',sans-serif;background:#0d1117;color:#e6edf3;padding:24px;display:flex;gap:24px;min-height:100vh}
.left{flex:1;max-width:380px}
.right{flex:1;min-width:0}
h1{font-size:20px;margin-bottom:4px}
.subtitle{color:#8b949e;font-size:13px;margin-bottom:20px}
.flow{display:flex;align-items:center;gap:8px;margin-bottom:20px;padding:14px;background:#161b22;border-radius:8px;font-size:13px;flex-wrap:wrap}
.flow-arrow{color:#8b949e}
.branch-list{display:flex;flex-direction:column;gap:4px}
.branch-item{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:6px;font-size:13px}
.branch-item.current{background:#1a2332;border:1px solid #30363d}
.branch-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0}
.branch-name{font-family:monospace;font-size:13px}
.branch-kind{font-size:11px;padding:1px 6px;border-radius:10px;background:#21262d}
.branch-item.current .branch-name{font-weight:600}
.section-title{font-size:11px;text-transform:uppercase;color:#8b949e;margin:20px 0 8px;letter-spacing:0.5px}
.forbidden{color:#f85149;font-size:12px;margin-top:12px;padding:8px 12px;background:rgba(248,81,73,.1);border:1px solid rgba(248,81,73,.2);border-radius:6px}
.ops-list{display:flex;flex-direction:column;gap:2px}
.op-item{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:6px;font-size:12px}
.op-item:hover{background:#1a2332}
.op-icon{flex-shrink:0;font-size:13px}
.op-time{color:#8b949e;font-family:monospace;font-size:11px;min-width:140px}
.op-user{color:#e6edf3;font-weight:500;min-width:80px;font-size:12px}
.op-detail{color:#8b949e;font-family:monospace;font-size:11px}
.empty{color:#484f58;font-size:13px;padding:12px;text-align:center}
.search-input{width:100%;padding:8px 12px;background:#0d1117;border:1px solid #30363d;border-radius:6px;color:#e6edf3;font-size:13px;margin:4px 0 12px;outline:none}
.search-input:focus{border-color:#58a6ff}
.search-input::placeholder{color:#484f58}
@media(max-width:768px){body{flex-direction:column}.left{max-width:100%}}
</style>
</head>
<body>

<div class="left">
  <h1>🚂 Rail Dashboard</h1>
  <p class="subtitle">${config.branches.production} / ${config.branches.prerelease} / ${config.branches.integration}</p>

  <div class="flow">
    <span style="color:#58a6ff">feature/*</span>
    <span class="flow-arrow">→</span>
    <span style="color:#7ee787">${config.branches.integration}</span>
    <span class="flow-arrow">→</span>
    <span style="color:#f0883e">${config.branches.prerelease}</span>
    <span class="flow-arrow">→</span>
    <span style="color:#e6edf3">${config.branches.production}</span>
    <span style="margin-left:4px;font-size:11px;color:#484f58">|</span>
    <span style="color:#f0883e">hotfix/*</span>
    <span class="flow-arrow">→</span>
    <span style="color:#7ee787">${config.branches.integration}</span>
  </div>

  <div class="forbidden">⛔ ${config.branches.integration} → feature/hotfix/refactor/pre/master (禁止)</div>

  <p class="section-title">所有分支</p>
  <input class="search-input" type="text" placeholder="🔍  搜索分支..." oninput="filterBranches(this.value)">
  <div class="branch-list" id="branchList">${branchItems || '<div class="empty">暂无分支</div>'}</div>
</div>

<div class="right">
  <p class="section-title" style="margin-top:0">操作记录</p>
  <div class="ops-list">${opsHTML || '<div class="empty">暂无操作记录</div>'}</div>
</div>

<script>
function filterBranches(query) {
  const items = document.querySelectorAll('#branchList .branch-item');
  const q = query.toLowerCase();
  items.forEach(item => {
    const name = item.querySelector('.branch-name').textContent.toLowerCase();
    item.style.display = !q || name.includes(q) ? '' : 'none';
  });
}
</script>

</body>
</html>`;
}

function startServer(cwd, config, port) {
  const server = http.createServer((req, res) => {
    if (req.url === '/' || req.url === '/index.html') {
      const html = buildDashboardHTML(config, cwd);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    } else if (req.url === '/api/branches') {
      const data = git.branches(cwd).map(b => ({
        name: b,
        kind: classifyBranch(b, config),
        current: b === git.currentBranch(cwd),
      }));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
    } else if (req.url === '/api/operations') {
      const ops = readOpsLog(cwd).slice(0, 50);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(ops));
    } else {
      res.writeHead(404);
      res.end();
    }
  });

  return new Promise((resolve) => {
    server.listen(port, () => resolve(server));
  });
}

module.exports = { startServer, buildDashboardHTML };
