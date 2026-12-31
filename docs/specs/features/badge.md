# Features of the badge

## Badge and panel

- **Id**: `badge.panel`
- **What**: The verdict and the count of lines are under the title, and a panel shows the reasons with links to the lines.
- **State**: ready
- **Where**: `src/ui/`, `src/github/layout.ts`, `src/github/page-facts.ts`, `src/github/github-page.ts`, `src/core/pull-page.ts`, `src/core/same.ts`, `src/core/pages.ts`, `src/wiring/content.ts`, `entrypoints/content.ts`
- **Tests**: `tests/e2e/pull-request.e2e.ts` "the badge gives the verdict, and its panel closes even when GitHub cancels the key"
- **Spec**: [Badge](../badge.md)

## Production files only

- **Id**: `badge.filter`
- **What**: One button hides every file that is not production code.
- **State**: ready
- **Where**: `src/github/github-page.ts`, `src/github/path-digest.ts`, `src/ui/filter-button.ts`
- **Tests**: `tests/e2e/pull-request.e2e.ts` "the reviewer sees only production files, and then all of them"
- **Spec**: [The production filter is a stylesheet](../badge.md#the-production-filter-is-a-stylesheet)
