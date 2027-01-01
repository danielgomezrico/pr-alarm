# Buckets

Each changed line belongs to exactly one bucket, such as `production`, `tests` or `docs`. The bucket comes from the path, and `production` is the answer when nothing else matches. Production lines that only moved, changed their spaces or are comments are noise: they are counted apart and are not effective lines.

## Decisions

### What is unknown is production

- **What**: A path that no pattern knows is `production`.
- **Why**: A file in the wrong bucket disappears from the count that the reviewer trusts, so the error must be on the side that shows more.
- **Who**: The reviewer of a repository with unusual folders.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/classify.ts` (`pathClassifier`).
- **How**: The settings hold path rules for the rest, and the first match wins.
- **How much**: Checked on 1,494 pull requests in 88 languages, `docs/languages.md`.

### The list of generated files leaves the broad entries of linguist out

- **What**: The patterns are a subset of `generated.rb` and `vendor.yml` of github-linguist (MIT). `cache/`, `env/`, `*.d.ts` and `.github/` are not in it.
- **Why**: Those entries would hide production code.
- **Who**: Whoever adds a pattern.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/path-patterns.ts` (`GENERATED`), `README.md`.
- **How**: The README names the source and its license.
- **How much**: No cost.

### Third-party code and examples have buckets of their own

- **What**: `third_party/` and `examples/` are neither generated files nor documents.
- **Why**: Some projects develop their product there, such as aptos-core and three.js, and it was hidden inside other buckets.
- **Who**: The reviewer of such a repository.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/path-patterns.ts` (`THIRD_PARTY`, `EXAMPLES`), `src/engine/types.ts` (`BUCKETS`).
- **How**: A path rule in the settings makes them production.
- **How much**: `com/example` is a placeholder of package names in JVM code and does not count as an example.

### Case and extension decide where words are shared

- **What**: Test classes, document names and the build file of Bazel are matched with their case.
- **Why**: `Latest.java` and `ABTest.kt` are no tests, `src/security.ts` is no document, `Build.hs` is code. `ConnectionSpec.kt` is a specification and `ParserSpec.scala` is a test.
- **Who**: Whoever adds a pattern.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/path-patterns.ts` (`TEST_CLASS`, `DOC_FILE`, `BAZEL`).
- **How**: These patterns have no `i` flag, the others do.
- **How much**: No cost.

### SQL that reads and code that rewrites code are no schema

- **What**: SQL in `models/`, `macros/`, `analyses/` and `queries/` is production, and a codemod is no migration.
- **Why**: dbt and sqlc keep queries there, which do not change a table. A codemod rewrites source code once, not a database.
- **Who**: The reviewer of a data project.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/path-patterns.ts` (`SQL_CODE`, `CODEMOD`).
- **How**: Both are asked together with the schema patterns.
- **How much**: Files named `schema` stay schema.

### Bots that label and greet are configuration, not infrastructure

- **What**: `.github/labeler.yml`, `stale.yml`, greetings and spell-check lists are `config`.
- **Why**: Nothing in them builds or ships.
- **Who**: The author of a housekeeping change.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/path-patterns.ts` (`REPO_BOTS`).
- **How**: Asked before the rest of `.github/`.
- **How much**: One point instead of an advised review.

### Manifests inside tests and examples are not the project's own

- **What**: A lock file inside a test or an example raises no `lockfile-only` alarm.
- **Why**: Tests and examples can hold whole projects, with manifests and lock files of their own.
- **Who**: The author of a fixture.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/classify.ts` (`isSideProject`).
- **How**: The path decides.
- **How much**: No cost.

### Only a mark at the top of the new file makes it generated

- **What**: `@generated` and similar texts count only in the first 10 lines of the new file.
- **Why**: Generators write it there.
- **Who**: The reviewer of a generator.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/marks.ts` (`hasGeneratedMarker`).
- **How**: Such a file is `generated`, and its lines still raise alarms, because only the change itself says it: `selfDeclared`.
- **How much**: 10 lines.

### A submodule is a dependency

- **What**: A changed submodule is in the bucket `dependencies`.
- **Why**: It is a pinned version of another repository, not a file.
- **Who**: The reviewer of a new submodule.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/marks.ts` (`isSubmodule`), `src/engine/alarms.ts` (`scanManifest`).
- **How**: Its diff has only rows `Subproject commit <sha>`.
- **How much**: A new one raises `new-dependency`.

### A comment that starts before the hunk counts only when its end is seen

- **What**: Rows that start with `*` are a comment only when they run down to `*/` in the same hunk.
- **Why**: A hunk can start inside a block comment, so the start is not there to prove it.
- **Who**: The reviewer who reads the count of production lines.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/comments.ts` (`starRowsThatClose`).
- **How**: In doubt the row is code.
- **How much**: Rows that a tool reads as instructions, such as `@ts-ignore`, are never noise.

### A package is new only when the manifest did not show it before

- **What**: Removed rows and unchanged rows tell which packages were there. Under a known section that holds no packages, a row is skipped.
- **Why**: A new version of a package that is already used is no new dependency.
- **Who**: The author of an update.
- **When**: 2026-12-28, accepted.
- **Where**: `src/engine/dependencies.ts` (`readDependencies`).
- **How**: In TOML a key such as `dev` says nothing alone, so the table around it decides. In `package.json` a key that names a package below another, a glob or a range sits only in `overrides` or `resolutions`, so it tells the section of its neighbors.
- **How much**: A pin whose hunk shows neither the section nor such a key still reads as new.
