# Features of the buckets

## Production lines

- **Id**: `buckets.lines`
- **What**: The reviewer sees how many changed lines are production code, and what the others are.
- **State**: ready
- **Where**: `src/engine/classify.ts`, `src/engine/noise.ts`, `src/engine/dependencies.ts`, `src/engine/types.ts`
- **Tests**: `tests/engine/classify.test.ts` "lets a user override win over the built-in rules", `tests/engine/noise.test.ts` "drops a block moved between files but not trivial matches"
- **Spec**: [Buckets](../buckets.md)
