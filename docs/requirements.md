# Rail Requirements

Rail is a CLI-first Git workflow automation tool for a team branch model with `master`, `pre`, `dev`, `feature/*`, and `hotfix/*` branches.

## Goals

- Turn the written Git collaboration process into executable rules.
- Reduce manual Git command mistakes.
- Prevent `dev` from becoming an upstream source for stable or work branches.
- Standardize branch names and commit messages.
- Provide a safe, repeatable release flow and post-release `dev` sync.

## Branch Model

- `master`: production branch.
- `pre`: prerelease branch.
- `dev`: test integration branch.
- `feature/*`: feature development branch.
- `hotfix/*`: production bug fix branch.

## Branch Naming

Work branches must match:

```text
feature/YYYYMMDD-description
hotfix/YYYYMMDD-description
```

The description must be lowercase kebab case.

## Allowed Flow

- `master -> feature/*`: create feature branch.
- `master -> hotfix/*`: create hotfix branch.
- `feature/* -> dev`: submit to test environment.
- `hotfix/* -> dev`: submit to test environment.
- `feature/* -> pre`: submit to prerelease acceptance.
- `hotfix/* -> pre`: submit to prerelease acceptance.
- `pre -> master`: release.
- `master -> dev`: post-release guarded sync.

## Forbidden Flow

- `dev -> feature/*`
- `dev -> hotfix/*`
- `dev -> pre`
- `dev -> master`

## Commit Messages

Accepted formats:

```text
type(scope): message
type: message
```

Accepted types:

- `feat`
- `fix`
- `docs`
- `style`
- `refactor`
- `perf`
- `test`
- `chore`

## Open Questions

These are configurable defaults in the first implementation:

- Git platform integration is not included in the first version.
- `master`, `pre`, and `dev` are configurable but default to the documented names.
- Release is implemented as a local merge plus push-capable command, with dry-run support.
- `rail sync-dev` remains a separate command so the dangerous action is explicit.
- Historical commits are not rewritten; commit validation applies to new messages and checked ranges.
- Emergency bypass is not implemented in the first version.

