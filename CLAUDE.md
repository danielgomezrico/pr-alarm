# PR Alarm

A Chrome extension that says whether a person should review a pull request. The repository is public: no private name, address, path or repository goes into a file, a ticket or a commit.

## Commands

- Every command goes through `make`, in CI and scripts too; `make help` lists them. `make setup` prepares a new machine or worktree. `make run` starts a browser with the extension, `make test ONLY="…"` runs some tests, `make install` puts the release build in `build/`.
- After an edit: `make check_quick FILES="…"`. Done means `make check` passes (lints, rules, `make check_change`, and tests). It reads the vault to see that each key is there, and prints none. It says `NOT PROVEN` when a rule, its config or a file in its `uses` changed, by you or before you: commit, `make rules_prove RULE="<ids>"`, commit `tools/ai/proofs.json`.
- `make check` breaks every line that the branch changed since `main` and plays the scenarios twice, and says nothing meanwhile. The narrow ways are `make lint_rules RULE="<ids>"` and `make test_mutation SINCE=HEAD`.
- Rules with their reasons, wrong and right samples: `docs/ai/rules.md`, from `tools/ai/rules.json`. Change a rule only with the skill `ai-architecture:evolve-ai-rules`.
- Do not weaken a test, a rule or a limit. When a test contradicts the spec, stop and say so.
- Versions are exact and change only with `make deps_update`.
- Only a person starts `make deploy`: it sends a version to all users. `make deploy DRY_RUN=1` sends nothing.
- `project.yaml` holds status, platforms and deployments, and nothing else does. Change it in the commit that deploys, moves or retires something.
- Variables and keys come from 1Password via `make secrets_run SET=… CMD="…"` (backed by `scripts/secrets/with_secrets.sh`), and only from the vault `proj-pr-alarm`. Never open another vault, never print a value, never write a `.env` file. One is missing: say its name and stop.

## Why is the code like this?

- Ask before you read code or guess: `make specs_ask Q="…"` (ranked spec sections) and `make specs_why FILE=<path>` (decisions that govern a file).
- Code has no comments. A reason that the code cannot show is a decision entry in the spec of its area (`docs/specs/README.md`).
- A change that makes an entry wrong edits the entry in the same commit. `make check_change` checks the change.

## Tickets

- They live in beads (`bd`), never in a Markdown list. Before you plan, file, start or close one, read `.claude/skills/track-work/SKILL.md`. What is done and missing: `make tasks_list SPEC=<file>`. In a new clone `make setup` loads them.
- A ticket names a decision (`--spec-id docs/specs/buckets.md#<heading>`), or its feature in `docs/specs/features/` when no decision covers it.
- Start: `bd ready`, write the plan (5W2H, short) in the description, `bd update <id> --claim`. End: correct the plan to what was done, `bd close <id> --reason "…"`, `make tasks_save`, and the export goes in the same commit as the work. Run `make check` before that commit, and `make check_change` after it, because it reads the commit too.
- Commits: `<type>(<scope>): <description> (<ticket id>)`, such as `fix(buckets): count a Rust module as tests only once (prdiff-x1y)`. Always the scope, one ticket for each commit. The scope is the name of a spec. `make tasks_show T=<id>` gives the plan and the commits of a ticket.

## Surprises

- A new pattern for a bucket or an alarm changes the result of pull requests that you did not think of. `make samples_fetch SET=…` downloads real ones, and `make samples_score SET=… SHOW="alarm:<id>"` shows what the pattern does to them. Do it for each new pattern; with no `gh` that is signed in, say that it was not measured.
- The test of a path goes into the lists of `tests/engine/classify.test.ts`, and that of a row into `tests/engine/analyze.test.ts`.
- `.calibration/` holds code of other people. Never commit it, and never copy it into a test.
- The ids of alarms and buckets are in the settings that users saved. Never rename one.
- `make test_e2e` cannot see that GitHub changed its page. `make test_e2e_real` can, and it only reads public pull requests.
