# Features of the settings

## Rules of the user

- **Id**: `settings.rules`
- **What**: The user turns rules off, sets the limit of points and the bucket of a path, for all repositories or for one.
- **State**: ready
- **Where**: `entrypoints/options/`, `src/ui/settings/`, `src/core/settings.ts`, `src/core/rule-book.ts`, `src/core/pages.ts`, `src/platform/settings-store.ts`, `src/platform/router.ts`, `src/platform/address-bar.ts`, `src/wiring/settings.ts`
- **Tests**: `tests/e2e/settings.e2e.ts` "the rules of a repository are kept", `tests/e2e/settings.e2e.ts` "saved rules reach only the pages of their repository"
- **Spec**: [Settings](../settings.md)
