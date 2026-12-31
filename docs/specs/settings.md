# Settings

The settings hold the limit of points, the rules that are turned off and the path rules. There is one shared set, and each repository can have its own copy.

## Decisions

### A pattern that can never match says so

- **What**: A path pattern that starts with `/` or ends with `/` gets a message with the right form.
- **Why**: People expect the rules of `.gitignore` here.
- **Who**: Whoever writes a path rule.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/globs.ts` (`globProblem`).
- **How**: The message holds the corrected pattern.
- **How much**: The pattern is saved anyway.

### The change of another tab takes the undo away

- **What**: When the settings change in another tab, this one draws again and its undo is gone.
- **Why**: Undo would bring back the state from before the change of the other tab.
- **Who**: Whoever has the settings open twice.
- **When**: 2026-12-28, accepted.
- **Where**: `src/ui/settings/settings-page.ts` (`SettingsPage`).
- **How**: An own save that is newer than the message wins.
- **How much**: No cost.

### The font of the page is set on the body

- **What**: The size of the text is set on `body`, not on `:root`.
- **Why**: Chrome gives the body of extension pages a font size of 75%. A page that is served over http does not show it.
- **Who**: Whoever changes the styles.
- **When**: 2026-12-28, accepted.
- **Where**: `entrypoints/options/style.css`.
- **How**: One rule.
- **How much**: No cost.

## Facts of the code with no recorded reason

- The first change for a repository copies all shared rules, and from then on a change of the shared ones does not reach it.
