# AI Commit Summary Design

## Context

Rail currently helps teams manage Git branch flow and commit conventions. The `rail save` command stages all changes, asks the user for commit type, optional scope, and message, then commits with a Conventional Commit subject after validation.

The new need is to improve commit text before each commit by using an OpenAI-compatible API to analyze the actual code changes. The generated text should be natural, accurate, and useful for later component-library version change documentation.

## Goals

- Add AI-assisted commit text generation to the fixed `rail save` flow.
- Analyze the current diff and produce a clearer commit suggestion before commit.
- Keep the current manual commit flow fully available.
- Treat AI as an enhancement only. Missing, invalid, or failing AI configuration must fall back to the existing behavior.
- Capture AI-generated plain-language summaries and changelog-oriented entries so future release documentation can be clearer.

## Non-Goals

- Do not add a separate `rail ai` command.
- Do not store API keys in project files.
- Do not require AI for committing.
- Do not implement a full changelog generation command in this iteration.
- Do not publish or upload project configuration automatically.

## Configuration

Rail reads AI configuration from environment variables:

- `RAIL_AI_API_KEY`: required to call the AI endpoint.
- `RAIL_AI_BASE_URL`: required endpoint base URL for the OpenAI-compatible relay or direct node.
- `RAIL_AI_MODEL`: required model name.

If any variable is missing, Rail skips AI analysis and continues with the current `rail save` behavior.

## Save Flow

When the user runs `rail save`:

1. Rail checks merge state, conflicts, and whether there are changes as it does today.
2. For normal commits, Rail reads `git diff --stat` and `git diff` before staging.
3. If AI environment variables are complete, Rail sends a bounded diff summary to the configured endpoint.
4. If the call succeeds, Rail displays:
   - a Conventional Commit subject suggestion,
   - a plain-language explanation,
   - changelog-oriented items.
5. The user can accept the suggested commit subject, edit it, or skip it and use the existing type/scope/message prompts.
6. The final commit subject is still validated with the existing `validateCommitMessage` rule.
7. After a successful commit, Rail appends the plain summary and changelog items to a local `.rail/logs/changes.log` file.

## Error Handling

AI errors must not block commits. These cases fall back to the current manual flow:

- missing AI environment variables,
- network error,
- authentication error,
- timeout,
- invalid JSON response,
- generated commit subject that does not pass validation.

When AI was configured but failed, Rail may print a short warning such as `AI suggestion unavailable; falling back to manual commit text.`

## Privacy and Safety

The API key is only read from the local environment. It is never written to `.rail/config.json`, logs, or generated documentation.

The diff sent to AI is bounded. Rail should include `git diff --stat` and a truncated `git diff`, with a clear marker when content is truncated. This keeps requests predictable and reduces accidental exposure of very large changes.

## Data Format

The AI module returns:

```json
{
  "commitSubject": "feat(button): improve disabled state",
  "plainSummary": "This change makes the disabled button state clearer and prevents hover styles from looking clickable.",
  "changelogItems": [
    "Improved the disabled state styling for Button components."
  ]
}
```

The local changes log stores JSON lines so future tooling can parse it safely:

```json
{"ts":"2026-06-05T00:00:00.000Z","branch":"feature/20260605-button-state","commit":"abc1234","subject":"feat(button): improve disabled state","plainSummary":"...","changelogItems":["..."]}
```

## Testing

Tests should cover:

- AI config detection when variables are missing or present.
- AI response parsing from OpenAI-compatible chat completion responses.
- Diff truncation behavior.
- Fallback behavior when AI is unavailable.
- `rail save --no-interactive` continuing to work without AI configuration.
- Changes log writing after successful AI-assisted commit.
