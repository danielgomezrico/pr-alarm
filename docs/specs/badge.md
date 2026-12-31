# Badge

The badge is under the title of a pull request on github.com. It shows the verdict and the production lines, and opens a panel with the reasons. On the page with the changed files, a button hides everything that is not production.

## Decisions

### Each layout of GitHub has one adapter

- **What**: All knowledge about the markup of GitHub is in one folder, with one adapter for the React layout and one for the classic one.
- **Why**: GitHub shows both layouts, and each has its own markup.
- **Who**: Whoever repairs the extension after a change of GitHub.
- **When**: 2026-12-28, accepted.
- **Where**: `src/github/layout.ts` (`LAYOUTS`).
- **How**: The first adapter that finds its header is the one of the page.
- **How much**: The badge hangs in the outer box of the React header, because its inner row does not wrap.

### The data in the page counts only for the pull request of the address

- **What**: The head commit and the number of files are read from the JSON in the page only when its number is the one of the address.
- **Why**: GitHub moves between pages without a reload and leaves the JSON of the page before.
- **Who**: The reviewer who opens one pull request after another.
- **When**: 2026-12-28, accepted.
- **Where**: `src/github/page-facts.ts` (`changesFacts`), `src/github/github-page.ts`.
- **How**: A page that shows only some commits gives no facts of its files.
- **How much**: Without facts the report is current for one minute.

### The production filter is a stylesheet

- **What**: Hidden files are hidden by CSS rules, one for each selector, and no element of GitHub is changed.
- **Why**: GitHub draws its list again at any time, which would undo a change of the elements. With one rule for each selector, an odd path breaks only its own rule.
- **Who**: The reviewer who filters a long list.
- **When**: 2026-12-28, accepted.
- **Where**: `src/github/github-page.ts` (`GitHubPage`).
- **How**: Files that the report does not know stay visible. GitHub names each file after the SHA-256 of its path.
- **How much**: Two rules for each hidden file.

### Escape closes the panel even when GitHub cancels the key

- **What**: The widget closes the panel itself on Escape.
- **Why**: GitHub sometimes cancels the key, and then the browser leaves the popover open. Seen in 3 of 12 loads of one page.
- **Who**: The reviewer with a keyboard.
- **When**: 2026-12-28, accepted.
- **Where**: `src/ui/widget.ts` (`Widget`).
- **How**: It listens in the capture phase, only while the panel is open.
- **How much**: One listener.

### A link into a hidden file shows the file first

- **What**: A click on a reason turns the production filter off.
- **Why**: A link into a hidden file would go nowhere.
- **Who**: The reviewer who filters and then follows a reason.
- **When**: 2026-12-28, accepted.
- **Where**: `src/ui/widget.ts` (`Widget`).
- **How**: The link presses the button of the filter.
- **How much**: No cost.

### An equal report draws nothing

- **What**: The page draws the badge again only when the report changed.
- **Why**: Saving the rules of any repository loads every open page again, and a new drawing would close an open panel.
- **Who**: The reviewer with several tabs.
- **When**: 2026-12-28, accepted.
- **Where**: `src/ui/page-controller.ts` (`PageController`), `src/core/same.ts` (`same`).
- **How**: `same` compares the data without the order of the keys, which the storage of the browser does not keep.
- **How much**: No cost.

### The extension runs on all of GitHub

- **What**: The content script is loaded on every page of github.com, not only on pull requests.
- **Why**: GitHub moves between its pages without a reload, so a script that is loaded only on pull requests would miss them.
- **Who**: Every user of GitHub with the extension.
- **When**: 2026-12-28, accepted.
- **Where**: `entrypoints/content.ts`.
- **How**: It does nothing on a page that is no pull request.
- **How much**: One small script for each page load.

### The badge takes the colors of the theme of GitHub

- **What**: The styles use the CSS variables of GitHub, with a fixed color as the spare.
- **Why**: They reach into the shadow root, so every theme of GitHub works by itself.
- **Who**: The reviewer with a dark or a high-contrast theme.
- **When**: 2026-12-28, accepted.
- **Where**: `src/ui/style.ts` (`STYLE`).
- **How**: `:host` maps them to short names.
- **How much**: No cost.
