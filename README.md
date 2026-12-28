# PR Alarm

Chrome extension that reads a GitHub pull request's diff, strips it down to real production code, and says whether a human must review it.

## Status

- **Stage:** WIP
- **Deployed:** nowhere

## How it decides

Every changed line lands in one bucket: production, tests, docs, specs, generated, dependencies, infra, schema, config, agents or assets. Unknown files count as production. Moved, whitespace-only and comment-only lines are subtracted from production.

- **Hard alarm:** any one means `Human review required` (auth, payments, migrations, CI, new dependencies, secrets, ...).
- **Soft score:** size, spread, missing tests and similar add up; reaching the threshold means the same.
- **Fail safe:** a missing or truncated diff also means `Human review required`.

`No alarm` means no rule fired. It does not mean the change is correct.

All rules run locally, with no LLM and no token. Diffs never leave the browser.

## Development

```bash
pnpm install
pnpm test
pnpm typecheck
pnpm lint
node scripts/report.ts some.diff   # what the engine thinks, and how fast
```

- `src/engine/`: pure TypeScript, no browser APIs, no dependencies.

Generated-file rules are adapted from [github-linguist](https://github.com/github-linguist/linguist) (MIT).
