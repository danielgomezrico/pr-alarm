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

The alarms are a policy, not a prediction: they did not tell reverted PRs from ordinary ones ([numbers](docs/calibration.md)).

## Install (unpacked)

1. `pnpm install && pnpm build`
2. Open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick `.output/chrome-mv3`.
3. Open any pull request.

## Development

```bash
pnpm dev
pnpm test
pnpm typecheck
pnpm lint
pnpm build && pnpm e2e             # real GitHub in Chromium; set CHROMIUM if none is found
node scripts/report.ts some.diff   # what the engine thinks, and how fast
```

- `src/engine/`: diff in, report out. Pure TypeScript, no browser APIs, no dependencies.
- `src/core/`: download, cache and prefetch rules.
- `src/github/`: everything that depends on GitHub's markup, one adapter per layout.
- `src/platform/`: the only code that calls browser extension APIs.
- `src/ui/`, `entrypoints/`: badge, panel, options page.

Generated-file rules are adapted from [github-linguist](https://github.com/github-linguist/linguist) (MIT).
