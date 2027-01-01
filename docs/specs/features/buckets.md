# Features of the buckets

## Production lines

- **Id**: `buckets.lines`
- **What**: The reviewer sees how many changed lines are production code, and what the others are.
- **State**: ready
- **Where**: `src/engine/classify.ts`, `src/engine/path-patterns.ts`, `src/engine/globs.ts`, `src/engine/marks.ts`, `src/engine/file-view.ts`, `src/engine/comments.ts`, `src/engine/languages.ts`, `src/engine/whitespace.ts`, `src/engine/moved.ts`, `src/engine/rust-tests.ts`, `src/engine/tally.ts`, `src/engine/dependencies.ts`, `src/engine/manifests.ts`, `src/engine/types.ts`, `src/engine/pieces.ts`
- **Tests**: `tests/engine/classify.test.ts` "lets a user override win over the built-in rules", `tests/engine/noise.test.ts` "drops a block moved between files but not trivial matches"
- **Spec**: [Buckets](../buckets.md)
