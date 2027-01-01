# PR Alarm

[![Chrome Web Store](https://img.shields.io/chrome-web-store/v/bkpeeoacojmplkhcglgkejfncgomigdj)](https://chromewebstore.google.com/detail/pr-alarm/bkpeeoacojmplkhcglgkejfncgomigdj)

Chrome extension that reads a GitHub pull request's diff, strips it down to real production code, and says whether a human should review it.

## Privacy

Nothing you view leaves your browser. No server, analytics, account, token or LLM.

- Talks only to GitHub, to download the diff of a pull request you open or point at.
- Reports stay in memory until the browser closes. Your rules stay on your computer.

## What you see

**No alarm:** no rule fired. It does not mean the change is correct.

![No alarm: 8 of 185 changed lines are production code](docs/pictures/no-alarm.png)

**Human review advised:** a hard rule matched (auth, payments, migrations, CI, new dependencies, secrets...).

![Human review advised, with links to the lines that caused it](docs/pictures/human-review.png)

**Points add up:** size, spread or missing tests reach the limit without any hard rule.

![Human review advised from points alone](docs/pictures/points.png)

**No production code:** only docs, tests, generated files and similar.

![No alarm on a docs-only pull request](docs/pictures/no-production.png)

**Diff not fully read:** when in doubt, a human looks.

![Human review advised because the diff could not be read](docs/pictures/unreadable.png)

**Production files only:** one click hides the rest.

![Files changed tab showing 3 of 6 files](docs/pictures/production-only.png)

**Your rules:** what always advises a review, what adds points, the limit and file types, everywhere or per repo.

![Settings page: rules that always advise a review, or points that reach a limit](docs/pictures/rules.png)

The alarms are a policy, not a prediction: they did not tell reverted PRs from ordinary ones ([numbers](docs/calibration.md)). Buckets and alarms were checked by hand on PRs in [88 languages](docs/languages.md).

## Install

[Add it to Chrome from the Chrome Web Store](https://chromewebstore.google.com/detail/pr-alarm/bkpeeoacojmplkhcglgkejfncgomigdj), then open any pull request.

From this repository:

1. `make setup`, once.
2. `make install`
3. Open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick `build/`.

## Work on it

`make help` lists every command. `make run` starts a browser with the extension, `make test` tests it, `make check` checks everything.

[Decisions](docs/specs/README.md) say why the code is as it is.

## Publish

`make deploy` checks, builds, tests the zip and sends it to the review of the Chrome Web Store. `make deploy DRY_RUN=1` does the same and sends nothing. [Publishing](docs/specs/publishing.md) says what comes before.

Generated-file rules are adapted from [github-linguist](https://github.com/github-linguist/linguist) (MIT).
