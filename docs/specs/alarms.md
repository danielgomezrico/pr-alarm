# Alarms

An alarm is a rule that matched the changes of a pull request. A `hard` alarm advises a human review alone. The other alarms add points, and the review is advised when the points reach the limit of the settings. `raiseAlarms` finds them, and `analyze` turns them into the verdict.

How the rules were measured: `docs/calibration.md` and `docs/languages.md`.

## Decisions

### The alarms are a policy, not a prediction

- **What**: The verdict says `Human review advised` or `No alarm`. No text says that a change is safe or correct.
- **Why**: Measured on 312 merged pull requests, the alarms did not tell reverted ones from ordinary ones, and 83% of the reverted ones had no alarm.
- **Who**: The reviewer who reads the badge.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/analyze.ts` (`analyze`), `src/ui/text.ts` (`verdictText`), `docs/calibration.md`.
- **How**: The badge leads with the count of production lines, the part that the data supports.
- **How much**: AUC inside one repository: 0.49 for hard alarms, 0.56 for points, 0.5 is a coin flip.

### Six points advise a review, and the limit was not tuned

- **What**: The default limit is 6 points.
- **Why**: Limit 3 looked good on the tuning half of the repositories (24% against 12%) and failed on the holdout (30% against 35%), so nothing was fitted to the sample.
- **Who**: Whoever wants to change a weight or the limit.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/analyze.ts` (`DEFAULT_SETTINGS`), `scripts/samples/score.ts`.
- **How**: A repository can have its own limit in the settings.
- **How much**: 16% of ordinary pull requests alarm at 6.

### A diff that can not be read asks for a human

- **What**: A diff that is empty, cut off or shorter than the list of files of the page gives the verdict `human`.
- **Why**: When in doubt, a human looks: the missing part can hold the dangerous change.
- **Who**: The reviewer of a pull request that GitHub sends only in part or refuses to send.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/parse.ts` (`parseDiff`), `src/engine/analyze.ts` (`analyze`).
- **How**: `parseDiff` counts the rows that each hunk header promises and names the `problem`.
- **How much**: The panel then shows no numbers, only the problem and `Try again`.

### An edited row that had the problem before is no new problem

- **What**: The rules `error-handling` and `suppression` count only what the change adds over what it removes in the same file.
- **Why**: An edited row that had the same problem before does not add one.
- **Who**: The author of the change.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/alarm-patterns.ts` (`NET_NEW`), `src/engine/row-alarms.ts`.
- **How**: Each removed match cancels one added match.
- **How much**: Per file, not per pull request.

### A skip that depends on the platform is no weakened test

- **What**: `skipif` and `test.skip(!condition)` raise no alarm. `it.skip("name")` does.
- **Why**: The test stays alive on the other platforms.
- **Who**: The author of a test for several platforms.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/alarm-patterns.ts` (`SKIPPED_TEST`), `docs/languages.md`.
- **How**: The pattern refuses a skip whose first argument starts with a name or with `!`.
- **How much**: Seen as a false alarm in the check across languages.

### A sensitive topic comes from the path, not from the content

- **What**: The rules `auth`, `crypto` and `payments` read only the words of the path.
- **Why**: Words of the content would alarm more ordinary pull requests, and that was not measured yet.
- **Who**: The reviewer of a security fix in a file with an ordinary name.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/sensitive-topics.ts` (`sensitiveTopic`), `docs/languages.md`.
- **How**: The path is cut into words, camel case included. Style files are left out.
- **How much**: Three real security fixes were seen without an alarm.

### The API dump of Kotlin shows what left the public API

- **What**: A removed row that starts with `public` in an `api/*.api` file raises `public-api`.
- **Why**: The binary compatibility validator of Kotlin writes one row for each public declaration, so a removed row is a removed declaration.
- **Who**: The user of a Kotlin library.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/alarm-patterns.ts` (`API_DUMP`), `src/engine/alarms.ts` (`scanApiDump`).
- **How**: A row that comes back in the same file does not count.
- **How much**: Only that format.

## Facts of the code with no recorded reason

- The rule `secret` can not be turned off in the settings (`UNMUTABLE`).
- The points of each rule, such as 4 for `code-injection` and 1 for `config`.
