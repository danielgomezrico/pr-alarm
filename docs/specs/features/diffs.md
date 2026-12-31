# Features of the diffs

## Report of the open pull request

- **Id**: `diffs.report`
- **What**: The extension downloads the diff of the open pull request once and keeps its report.
- **State**: ready
- **Where**: `src/core/diff-source.ts`, `src/core/pull-request.ts`, `src/core/report.ts`, `src/core/report-service.ts`, `src/core/messages.ts`, `src/core/http.ts`, `src/engine/parse.ts`, `src/engine/git-paths.ts`, `src/platform/browser.ts`, `src/platform/http.ts`, `src/platform/messenger.ts`, `src/platform/report-store.ts`, `src/wiring/background.ts`, `entrypoints/background.ts`
- **Tests**: `tests/core/report-service.test.ts` "downloads once per head commit", `tests/engine/parse.test.ts` "reads paths, status and line numbers"
- **Spec**: [Diffs](../diffs.md)

## Load ahead

- **Id**: `diffs.ahead`
- **What**: Pointing at the link of a pull request downloads its diff before the click.
- **State**: ready
- **Where**: `src/ui/page-watcher.ts`, `src/core/report-service.ts`
- **Tests**: `tests/core/report-service.test.ts` "prefetches one at a time and pauses after throttling"
- **Spec**: [A link under the pointer loads one report ahead](../diffs.md#a-link-under-the-pointer-loads-one-report-ahead)
