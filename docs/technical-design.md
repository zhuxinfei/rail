# Rail Technical Design

## Shape

Rail is a Node.js CLI with no runtime dependencies in the first version. It wraps Git commands, applies a shared policy engine, installs local hooks, and exposes validation helpers.

The implementation must support macOS and Windows. Windows support assumes Git for Windows, whose hooks are executed by a POSIX-compatible shell. Hook installer paths are normalized to forward slashes for that reason.

## Architecture

```text
bin/rail.js
src/cli.js
src/policy.js
src/git.js
src/config.js
src/commands/*.js
hooks/commit-msg
hooks/pre-push
scripts/validate-policy.js
```

## Policy Engine

`src/policy.js` owns rules for:

- Branch classification.
- Branch name validation.
- Commit message validation.
- Allowed and forbidden merge directions.
- Command preconditions.

The policy engine must be pure where practical so it can be reused by CLI commands, hooks, and tests.

## Git Adapter

`src/git.js` wraps `git` with:

- command execution;
- dry-run output;
- clean worktree checks;
- current branch detection;
- branch switching;
- safe pull with `--ff-only`;
- guarded force push using `--force-with-lease`.

## Config

Rail reads `.rail/config.json` when present. Defaults are:

```json
{
  "branches": {
    "production": "master",
    "prerelease": "pre",
    "integration": "dev"
  },
  "workBranchTypes": ["feature", "hotfix"],
  "requireCleanWorktree": true
}
```

## Command Behavior

- `rail init`: create `.rail/config.json`, install hooks, and check Git repository state.
- `rail start <feature|hotfix> <description>`: create work branch from latest production branch.
- `rail commit`: create a validated commit message interactively or from flags.
- `rail test`: merge current work branch into integration branch.
- `rail accept`: merge current work branch into prerelease branch.
- `rail release`: merge prerelease into production branch.
- `rail sync-dev`: hard-sync integration from production with explicit confirmation.
- `rail status`: print current workflow context.
- `rail doctor`: validate Git, branches, hooks, and config.
- `rail ci`: validate source/target branch policy and optional commit message range in CI.

## Validation Strategy

Before implementation, run `scripts/validate-policy.js`. It models the expected policy and verifies the workflow matrix.

After implementation, run CLI scenario tests against temporary Git repositories.
