# Features of the alarms

## Verdict of a pull request

- **Id**: `alarms.verdict`
- **What**: The reviewer reads if a human review is advised, and why.
- **State**: ready
- **Where**: `src/engine/alarms.ts`, `src/engine/alarm-collector.ts`, `src/engine/alarm-patterns.ts`, `src/engine/alarm-rules.ts`, `src/engine/alarm-scan.ts`, `src/engine/row-alarms.ts`, `src/engine/exported-names.ts`, `src/engine/sensitive-topics.ts`, `src/engine/analyze.ts`
- **Tests**: `tests/engine/analyze.test.ts` "adds up size and missing tests until a human is needed", `tests/engine/analyze.test.ts` "points at the exact line"
- **Spec**: [Alarms](../alarms.md)
