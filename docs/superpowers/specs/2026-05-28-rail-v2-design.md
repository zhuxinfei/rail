# Rail v0.2.0 Design Spec

## Goal

Transform Rail from a CLI command wrapper into an **interactive guided Git workflow assistant**.
Replace "remember commands + flags" with "follow prompts + make choices".

## UX Principles

1. **Zero git memorization** — users only need 6 verbs: start / save / push / ship / switch / update
2. **Default everything** — every prompt has a sensible default, power users can just hit Enter
3. **Dangerous ops require confirmation** — release, sync-dev, undo must explicitly confirm
4. **Non-interactive mode preserved** — all commands keep CLI flags for CI/automation
5. **Visual when needed** — `rail dashboard` for team-wide branch overview

## Command System

### Daily Commands (high frequency)

| Command | What it does | Interactive flow |
|---------|-------------|-----------------|
| `rail start` | Create work branch | Select type (feature/hotfix/refactor) → input description → auto-name → checkout |
| `rail save` | Stage + commit | Auto stage all → select type (8 options) → optional scope → default message → confirm |
| `rail push` | Push current branch | Push to origin, show result |
| `rail ship` | Merge to target | Select target (dev/pre/master) → confirm → merge --no-ff → push → checkout back |
| `rail switch` | Switch branch | List local branches → arrow-key select → checkout |
| `rail update` | Pull latest | Fetch + pull --ff-only, show ahead/behind |

### Regular Commands

| Command | What it does |
|---------|-------------|
| `rail status` | Rich status: branch, worktree, remote sync, recent commits |
| `rail log` | Colored commit history grouped by type |
| `rail diff` | Change summary (files changed, insertions/deletions) |
| `rail cleanup` | Select + delete merged branches |

### Occasional Commands

| Command | What it does |
|---------|-------------|
| `rail trace` | Trace branch provenance: who created, where merged, who merged |
| `rail undo` | Safe undo: revert commit / reset soft / reset hard (with warnings) |
| `rail release` | Release checklist → pre→master merge → tag → push |
| `rail sync-dev` | Hard sync dev from master (with strong confirmation) |
| `rail doctor` | Environment health check |
| `rail dashboard` | Launch local Web dashboard |

## Type System

### Commit Types (with defaults)

| Type | Label | Default message template |
|------|-------|------------------------|
| feat | ✨ 新功能 | add [scope] [desc] feature |
| fix | 🐛 修复 | fix [scope] [desc] issue |
| docs | 📝 文档 | update [scope] documentation |
| style | 🎨 样式 | adjust [scope] styles |
| refactor | 🔧 重构 | refactor [scope] code |
| perf | ⚡ 性能 | optimize [scope] performance |
| test | ✅ 测试 | add [scope] tests |
| chore | 📦 杂项 | update [scope] config |

### Branch Types

| Type | Label | Naming | Base |
|------|-------|--------|------|
| feature | 🚀 新功能 | feature/YYYYMMDD-desc | master |
| hotfix | 🐛 紧急修复 | hotfix/YYYYMMDD-desc | master |
| refactor | 🔧 重构 | refactor/YYYYMMDD-desc | master |

## Architecture

```
Layers:
  bin/rail.js          — Entry point
  src/commands/*.js    — Interactive command handlers (NEW)
  src/output.js        — Terminal formatting: chalk, tables (NEW)
  src/types.js         — Type definitions + default message templates (NEW)
  src/cli.js           — Command router + arg parser (REFACTOR)
  src/policy.js        — Policy engine (KEEP)
  src/git.js           — Git wrapper (MINOR EXTEND)
  src/config.js        — Config loader + type config (EXTEND)
  src/server.js        — Web dashboard HTTP server (NEW)
  hooks/               — Git hooks (KEEP)
```

### New Dependencies

- `@inquirer/prompts` — interactive prompts (search, select, input, confirm)
- `chalk` — terminal colors

### Zero-Dependency Web Server

`rail dashboard` starts a local HTTP server. The dashboard is a single HTML page with inline CSS/JS served at `localhost:PORT`. Shows:
- Active branches list with status (in-progress, testing, prerelease, released)
- Branch flow topology (feature/* → dev → pre → master)
- Policy compliance check

## Implementation Order

1. Install dependencies, create `src/types.js` + `src/output.js`
2. Rewrite `src/cli.js` as router with interactive command dispatch
3. Implement daily commands: start, save, push, ship, switch, update
4. Implement regular commands: status, log, diff, cleanup
5. Implement occasional commands: trace, undo, release, sync-dev, doctor
6. Build `src/server.js` + dashboard HTML
7. Update git hooks for new commit type system
8. Update tests for all commands
9. Verify full workflow end-to-end

## What Stays the Same

- Zero runtime dependencies other than @inquirer/prompts and chalk
- `.rail/config.json` format backwards-compatible
- Git hooks (commit-msg, pre-push) keep same behavior
- `--dry-run`, `--yes` flags preserved
- `rail ci` for CI validation preserved
- Policy engine rules: dev must never be upstream source
- macOS + Windows support
