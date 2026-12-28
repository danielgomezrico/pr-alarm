# PR Alarm

Chrome extension that reads a GitHub pull request's diff, strips it down to real production code, and says whether a human must review it.

## Status

- **Stage:** WIP
- **Deployed:** nowhere

## Privacy

Nothing you view leaves your browser. No server, analytics, account, token or LLM.

- Talks only to GitHub, to download the diff of a pull request you open or point at.
- Reports stay in memory until the browser closes. Your rules stay on your computer.

## What you see

**No alarm:** no rule fired. It does not mean the change is correct.

![No alarm: 8 of 185 changed lines are production code](docs/pictures/no-alarm.png)

**Human review required:** a hard rule matched (auth, payments, migrations, CI, new dependencies, secrets...).

![Human review required, with links to the lines that caused it](docs/pictures/human-review.png)

**Points add up:** size, spread or missing tests reach the limit without any hard rule.

![Human review required from points alone](docs/pictures/points.png)

**No production code:** only docs, tests, generated files and similar.

![No alarm on a docs-only pull request](docs/pictures/no-production.png)

**Diff not fully read:** when in doubt, a human looks.

![Human review required because the diff could not be read](docs/pictures/unreadable.png)

**Production files only:** one click hides the rest.

![Files changed tab showing 3 of 6 files](docs/pictures/production-only.png)

**Your rules:** limit, paths and alarms, everywhere or per repo.

![Rules page](docs/pictures/rules.png)

The alarms are a policy, not a prediction: they did not tell reverted PRs from ordinary ones ([numbers](docs/calibration.md)).

## Install (unpacked)

1. `make build`
2. Open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick `build/`.
3. Open any pull request.

## Development

```bash
pnpm dev
pnpm test
pnpm typecheck
pnpm lint
pnpm build && pnpm e2e                 # real GitHub in Chromium; set CHROMIUM if none is found
pnpm build && pnpm e2e docs/pictures   # same, and retakes the pictures above
```

Generated-file rules are adapted from [github-linguist](https://github.com/github-linguist/linguist) (MIT).
