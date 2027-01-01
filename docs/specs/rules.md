# Rules

`tools/ai/rules.json` is the ledger of rules, and `docs/ai/rules.md` its readable form. Each rule has a planted violation that it must find: `make rules_prove`. Decisions are in `docs/specs`, and tickets in beads with their export in `.beads/issues.jsonl`.

## Decisions

### The export of the tickets names no person

- **What**: `make tasks_save` writes only the fields that describe the work. Names, addresses, notes and sessions stay in the local database.
- **Why**: The repository is public, and `bd export` writes the name and the mail address of whoever made a ticket, and notes that name private repositories and accounts.
- **Who**: The owner; whoever reads the repository.
- **When**: 2026-12-31, accepted.
- **Where**: `scripts/tasks/fields.js`, `.beads/issues.jsonl`.
- **How**: The engine leaves out persons, and refuses a mail address or a home folder in a text. It keeps the notes, so a list of public fields goes before it. `make tasks_load` puts the private fields of the local database back, or a newer row from git would clear the notes.
- **How much**: A new clone gets the tickets without their notes.

### A rule that no tool has is a small script of ours

- **What**: Format, lint and simple functions are checked by Biome, layers by dependency-cruiser, and unused code by knip. What none of them can say is a script in `tools/ai/checks/`.
- **Why**: Comments, places of the logger, services, pages and wrapped packages are agreements of this project, and a rule in prose is forgotten.
- **Who**: Whoever adds a rule.
- **When**: 2026-12-31, accepted.
- **Where**: `tools/ai/checks/`, `biome.json`, `knip.json`, `tools/ai/rules.json`.
- **How**: Each script prints `file:line:column rule text`, and code 2 means that the script itself failed. Those that read code use the tree that TypeScript makes, so text inside a string is no finding.
- **How much**: Each rule has a planted violation and a correct sample. A rule that does not see its violation fails `make rules_prove`.

### No command checks project.yaml

- **What**: `project.yaml` is the only place of the status, the platforms and the deployments, and the README does not repeat them. No command looks at either.
- **Why**: The check was part of `make lint` and needed a program of another project. When that program left the machine, the lint was red for a description.
- **Who**: The owner; whoever deploys or retires something writes the file by hand.
- **When**: 2027-01-01, accepted.
- **Where**: `project.yaml`, `README.md`, `tools/ai/rules.json`, `knip.json`.
- **How**: The rule `project-file` and its outcome are in `retired`.
- **How much**: A wrong file or a second status is seen only by a reader. A description must not stop a build, a run, a test or a deploy.

### The rules look at the built extension and at a running scenario too

- **What**: `make check` plays the scenarios on the fake GitHub twice at once, and weighs the script that each page of GitHub loads: 40 kB at most.
- **Why**: Two runs that share a port, a folder or a profile disturb each other, and only two runs at once show it. The weight is paid by everybody who opens GitHub.
- **Who**: Whoever changes the badge, the build or the scenarios.
- **When**: 2026-12-31, accepted.
- **Where**: `tools/ai/checks/scenarios.mjs`, `tools/ai/rules.json`.
- **How**: The scenarios on the real GitHub are not part of it, because GitHub belongs to somebody else and can fail with no change here. `make deploy` and CI play them.
- **How much**: 34.9 kB on the day of the decision.

### Agents do not search what nobody reads

- **What**: Git, search and the code graph each have a list of files that they skip, and one file says which.
- **Why**: The lock file and the export of the tickets answer every search with noise.
- **Who**: Agents that search.
- **When**: 2026-12-31, accepted.
- **Where**: `tools/ai/ignores.json`, `.gitnexusignore`.
- **How**: `make lint_ignores` compares the lists with the files. GitNexus skips each folder named `log` by itself, so `.gitnexusignore` takes it back. It never opens a hidden folder.
- **How much**: A new kind of generated file needs one line in each list.
