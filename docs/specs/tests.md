# Tests

Unit tests cover the rules and the service. Scenarios in a real Chromium cover the page of GitHub and the settings.

## Decisions

### The speed test is loose on purpose

- **What**: The analysis of a diff of more than 1 MB with one very long line must end in a second.
- **Why**: It catches work that grows with the square of the size, not a slow machine.
- **Who**: Whoever adds a pattern.
- **When**: 2026-12-28, accepted.
- **Where**: `tests/engine/speed.test.ts`.
- **How**: One file with a very long line, and 60 files of 500 lines.
- **How much**: 44 to 65 ms for each MB on real pull requests.

### The same scenarios play on a fake GitHub and on the real one

- **What**: `make test_e2e` plays every scenario on a fake GitHub, and `make test_e2e_real` plays the same files on github.com.
- **Why**: The fake one needs no network and always answers the same. Only the real one shows a change of the markup.
- **Who**: Whoever changes the badge or the settings; CI.
- **When**: 2026-12-31, accepted.
- **Where**: `tests/e2e/support/backend.ts` (`backendOf`), `tests/e2e/support/pulls.ts` (`PULLS`).
- **How**: `E2E_BACKEND` is the switch. The fake one resolves no name, so nothing can leave the computer, and a request that it does not know fails the scenario.
- **How much**: 11 scenarios. The real mode only reads public pull requests that are merged.

### The new layout of GitHub is played by a page of ours in both modes

- **What**: The scenario of the React layout, and the one of a refused download, use an answer that the test writes, also on the real GitHub.
- **Why**: A visitor without an account gets the classic page of the files, and nobody can ask GitHub to refuse a request.
- **Who**: Whoever reads a green run of the real mode.
- **When**: 2026-12-31, accepted.
- **Where**: `tests/e2e/robots/reviewer.ts` (`Reviewer`), `tests/e2e/support/github-pages.ts` (`newLayoutPage`).
- **How**: The answer is set for one address only.
- **How much**: A change of the React markup is not seen by any test. It is seen by a run with an account.

### Each scenario has its own browser

- **What**: A scenario starts a new Chromium with no window and an empty profile, and loads the built extension in it.
- **Why**: The settings of one scenario would change the badge of another, and two runs at once would disturb each other.
- **Who**: Whoever runs the scenarios.
- **When**: 2026-12-31, accepted.
- **Where**: `tests/e2e/support/installed-browser.ts` (`InstalledBrowser`), `playwright.config.ts`.
- **How**: A persistent context with a temporary folder, because Chromium loads extensions only there.
- **How much**: One start of the browser for each scenario, three at a time.
- **Source**: [Playwright: Chrome extensions](https://playwright.dev/docs/chrome-extensions)

### Every pattern is broken on purpose

- **What**: Stryker breaks each condition, text and regular expression of the rules, and a test must fail each time.
- **Why**: The product is a list of patterns. A pattern that no test needs can be changed by mistake, and the badge then says something else with all tests green.
- **Who**: Whoever adds or changes a pattern.
- **When**: 2026-12-31, accepted.
- **Where**: `stryker.config.json`, `tools/ai/checks/mutate-changed.mjs`, `tools/ai/checks/rule-files.mjs`.
- **How**: `make check` breaks only the lines that changed since main, and skips a run that was green with the same files. `make test_mutation` breaks all. The incremental mode of Stryker is off: it kept old answers for patterns at the top of a file, and it does not see a change in a file of samples.
- **How much**: Names and colors of buckets, selectors of GitHub and the code that touches the browser are not broken: a copy of them in a test proves nothing, and the scenarios see them.
- **Source**: [Stryker: incremental](https://stryker-mutator.io/docs/stryker-js/incremental/)

### The samples of the patterns are small and made up

- **What**: `tests/engine/samples/` holds pairs of an input and its result. Each input is the shortest one that tells a pattern from a broken copy of it.
- **Why**: Real diffs are long, belong to other people and leave most parts of a pattern untested. A short input shows which character decides.
- **Who**: Whoever sees one of them turn red.
- **When**: 2026-12-31, accepted.
- **Where**: `tests/engine/samples.test.ts`, `tests/support/tell.ts` (`tell`), `tests/support/samples.ts` (`samplesOf`).
- **How**: A search broke each pattern, looked for an input with another result, and cut it until nothing more could go. When a pattern changes on purpose, correct the results that it changes, one by one, and read each. A string with the form of a key is split, so that no scanner takes it for one.
- **How much**: Some inputs look like nothing that a person would write. What a person would write is in the other tests of the folder.
