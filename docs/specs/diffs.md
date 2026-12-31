# Diffs

The extension reads the diff of a pull request from GitHub, in the service worker, and keeps the report of each head commit until the browser closes.

## Decisions

### The web diff comes first and the API is the spare

- **What**: `github.com/<repo>/pull/<n>.diff` is asked first, and `api.github.com` only when it fails.
- **Why**: The web diff has no limit of files and uses the sign-in of the page. The API stops at 300 files. The web address answers 429 after some dozens of requests.
- **Who**: The reviewer; whoever changes how a diff is read.
- **When**: 2026-12-28, accepted.
- **Where**: `src/core/diff-source.ts` (`GitHubDiffs`), `src/platform/http.ts` (`systemHttp`).
- **How**: When both fail, the panel shows the reason of the first: it explains more than the one of the spare.
- **How much**: A pull request with 1,287 files arrived complete, 3.2 MB.

### A report is kept for its head commit

- **What**: A report is used again while the head commit and the settings are the same. With no head commit it is current for one minute.
- **Why**: The same diff must not be downloaded twice, and an old report must not be shown for new code. The classic page of GitHub does not reveal the head commit.
- **Who**: The reviewer who goes back and forth between the tabs of a pull request.
- **When**: 2026-12-28, accepted.
- **Where**: `src/core/report-service.ts` (`ReportService`).
- **How**: A report with fewer files than the page lists is not current either.
- **How much**: 60 reports, in the memory of the browser.

### A link under the pointer loads one report ahead

- **What**: Pointing at a link of a pull request for 150 ms downloads its diff before the click. One at a time, and not at all for 10 minutes after GitHub limited the requests.
- **Why**: The badge is ready when the page opens. More downloads would use up what GitHub allows.
- **Who**: The reviewer who works through a list.
- **When**: 2026-12-28, accepted.
- **Where**: `src/core/report-service.ts` (`ReportService`), `src/ui/page-watcher.ts` (`watchPage`).
- **How**: A link to the open pull request is skipped.
- **How much**: One download for each pointed link that is not known yet.

### Rows are counted from the header of the hunk

- **What**: A hunk ends when it has the number of rows that its header says, not at the next text that looks like a header.
- **Why**: The changed file can itself be a diff, and its content looks like a header.
- **Who**: Whoever changes the parser.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/parse.ts` (`readHunk`).
- **How**: Missing rows mean that the diff was cut off.
- **How much**: No cost.

### A path with spaces is read from the middle of the git header

- **What**: `diff --git a/x y b/x y` is split in half.
- **Why**: Without a rename both halves are the same path, so the middle is right even with spaces.
- **Who**: Whoever changes the parser.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/git-paths.ts` (`pathsInGitHeader`).
- **How**: When the halves differ, the last ` b/` splits it, and the rows `rename from` and `+++` correct the rest.
- **How much**: No cost.

### The calibration reads diffs from the API

- **What**: The scripts that download samples use `gh api`, not the web diff.
- **Why**: The host of the web diff answers 429 after a few dozen requests.
- **Who**: Whoever repeats the calibration.
- **When**: 2026-12-28, accepted.
- **Where**: `scripts/samples/choose.ts`, `scripts/samples/github.ts`.
- **How**: `gh` is signed in as the person who runs it.
- **How much**: Pull requests with more than 300 files are missing in the samples.

### Reports travel as plain objects

- **What**: The background sends the page a report as the browser copies it, with no format of its own. One report costs one download, and one that is known costs none.
- **Why**: A message never leaves the machine. Over 1806 real diffs the middle report is 1 kB and one of a hundred passes 15 kB, where the diff has 236 kB.
- **Who**: Whoever adds a field to a report or a message.
- **When**: 2026-12-31, accepted.
- **Where**: `src/core/messages.ts` (`readMessage`), `src/platform/messenger.ts` (`remoteReports`), `tests/contract/wire.test.ts`.
- **How**: Add a field, do not rename one. `tests/contract/shipped.json` has the settings of version 0.1.0, because they stay on the machine of the user after an update.
- **How much**: Up to 300 bytes for each file, and 40 kB for the script that each page of GitHub loads.
