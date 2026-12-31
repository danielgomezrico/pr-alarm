# Tests

Unit tests cover the rules and the service. Scenarios in a real Chromium cover the page of GitHub and the settings.

## Decisions

### The speed test is loose on purpose

- **What**: The analysis of a diff of more than 1 MB with one very long line must end in a second.
- **Why**: It catches work that grows with the square of the size, not a slow machine.
- **Who**: Whoever adds a pattern.
- **When**: 2026-12-28, accepted.
- **Where**: `tests/engine/speed.test.ts`.
- **How**: One file with a very long line, and 60 files of 500 lines.
- **How much**: 44 to 65 ms for each MB on real pull requests.
