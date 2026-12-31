# Privacy

Nothing that the user views leaves the browser. The README and the page of the store promise it.

## Decisions

### The extension talks only to GitHub

- **What**: No server of ours, no analytics, no account, no token and no language model.
- **Why**: The promise to the user: nothing that you view leaves your browser.
- **Who**: Everybody who installs it; whoever adds a request.
- **When**: 2026-12-28, accepted.
- **Where**: `wxt.config.ts`, `src/platform/http.ts` (`systemHttp`), `README.md`, `docs/store/listing.md`.
- **How**: The manifest allows three hosts, all of GitHub. The sign-in of the page goes only to `github.com`.
- **How much**: Problems in the field are not known unless somebody writes an issue.

### Reports stay in memory

- **What**: Reports are in the session storage of the browser and never on the disk. The settings are on the computer of the user.
- **Why**: The same promise: a report is about code that the user views.
- **Who**: Everybody who reviews private code.
- **When**: 2026-12-28, accepted.
- **Where**: `src/platform/report-store.ts` (`reportStoreIn`).
- **How**: The oldest reports go first when there are more than 60.
- **How much**: They are gone when the browser closes.
