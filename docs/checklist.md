# Rail Checklist

## Pre-Implementation

- [x] Requirements converted into executable policy categories.
- [x] Open questions identified and first-version assumptions documented.
- [x] Technical design documented.
- [x] Validation plan documented.
- [x] Policy validation script passes.

## Policy Coverage

- [x] Valid feature branch creation from `master`.
- [x] Valid hotfix branch creation from `master`.
- [x] Invalid branch names rejected.
- [x] Work branches from `dev` rejected.
- [x] `feature/* -> dev` allowed.
- [x] `hotfix/* -> dev` allowed.
- [x] `feature/* -> pre` allowed.
- [x] `hotfix/* -> pre` allowed.
- [x] `dev -> pre` rejected.
- [x] `dev -> master` rejected.
- [x] `pre -> master` allowed.
- [x] `master -> dev` guarded sync allowed.
- [x] Commit message pass/fail cases covered.
- [x] Dirty worktree handling designed.
- [x] Remote divergence handling designed.
- [x] Merge conflict handling designed.
- [x] Dry-run output designed.

## Implementation Gate

Implementation may start only after the policy validation script passes and this checklist is updated.

Status: implementation gate passed.
