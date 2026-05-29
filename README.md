# Rail

交互式 Git 工作流助手 — 用选择代替记忆，让团队分支管理有规可循。

## 安装

```bash
npm install -g rail-git
```

## 快速开始

```bash
cd your-project/
rail init          # 初始化：配置分支名 + 安装 hooks + 生成 CI 配置
rail start         # 开始工作：选类型 → 写描述 → 自动建分支
rail save          # 提交代码：选 type → 默认文案 → 一键提交
rail push          # 推送到远程
rail ship          # 合入：选目标(dev/pre/master) → 确认合并
```

## 命令列表

| 命令 | 说明 |
|------|------|
| `rail init` | 初始化配置、安装 hooks、生成 CI 工作流 |
| `rail start` | 创建 feature/hotfix/refactor 分支 |
| `rail save` | 交互式提交（选 type + 默认文案） |
| `rail push` | 推送当前分支 |
| `rail ship` | 合并到 dev / pre / master |
| `rail switch` | 搜索并切换分支 |
| `rail update` | 拉取最新代码 |
| `rail status` | 查看分支状态、远程同步 |
| `rail log` | 按 type 着色的提交历史 |
| `rail diff` | 未暂存改动摘要 |
| `rail trace` | 多维度搜索操作历史 |
| `rail cleanup` | 勾选删除已合并分支 |
| `rail undo` | 安全撤销提交 |
| `rail release` | 发布 pre → master + 打 tag |
| `rail sync-dev` | 发布后同步 master → dev |
| `rail doctor` | 环境诊断 |
| `rail dashboard` | 启动 Web 可视化看板 |
| `rail ci` | CI 策略检查 |

## 选项

| 选项 | 说明 |
|------|------|
| `--dry-run` | 预览操作 |
| `--yes`, `-y` | 跳过确认 |
| `--no-interactive` | 禁用交互（CI/脚本用） |

## 分支模型

```
feature/* → dev → pre → master
hotfix/*  → dev → pre → master
refactor/* → dev → pre → master
master → dev (发布后同步)
```

核心铁律：**dev 永远不能合入 feature/hotfix/pre/master。**

## Type 体系

Commit: `feat` `fix` `docs` `style` `refactor` `perf` `test` `chore`

分支: `feature/YYYYMMDD-desc` `hotfix/YYYYMMDD-desc` `refactor/YYYYMMDD-desc`

## 改名

维护者在源码中执行：

```bash
npm run rename
```

或直接修改 `package.json` 中 `rail.displayName` 和 `rail.cmdName`。
