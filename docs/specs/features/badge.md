# Features of the badge

## Badge and panel

- **Id**: `badge.panel`
- **What**: The verdict and the count of lines are under the title, and a panel shows the reasons with links to the lines.
- **State**: ready
- **Where**: `src/ui/`, `src/github/layout.ts`, `src/core/same.ts`, `entrypoints/content.ts`
- **Tests**: `tests/e2e/run.ts` "conversation page: badge, panel, and GitHub's own header intact"
- **Spec**: [Badge](../badge.md)

## Production files only

- **Id**: `badge.filter`
- **What**: One button hides every file that is not production code.
- **State**: ready
- **Where**: `src/github/file-filter.ts`
- **Tests**: `tests/e2e/run.ts` "classic files page: production filter hides and restores"
- **Spec**: [The production filter is a stylesheet](../badge.md#the-production-filter-is-a-stylesheet)
