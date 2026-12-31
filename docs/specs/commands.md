# Commands

The Makefile is the only door to the project, for people, agents, hooks and CI. `make help` lists all commands. `make install` leaves a copy of the extension in `build/`, ready for `Load unpacked`.

## Decisions

### pnpm gives the project its Node

- **What**: `package.json` names the exact Node, and pnpm downloads it into `node_modules`. Every command of the Makefile runs it with `pnpm exec`.
- **Why**: The build and the tests must not depend on the Node that the machine happens to have, and the lock file then holds its checksum too.
- **Who**: Whoever sets up a machine, and CI.
- **When**: 2026-12-31, accepted.
- **Where**: `package.json`, `pnpm-lock.yaml`, `Makefile`.
- **How**: `devEngines.runtime` with `onFail: download`. `packageManager` names the exact pnpm.
- **How much**: One download of Node for each new version. The edit hook starts with the Node of the machine, because it only calls make.
- **Source**: [pnpm: package.json](https://pnpm.io/package_json)

### The git hooks of the project call those of beads

- **What**: `.githooks/` is the folder of hooks, and each file there also starts the one of beads.
- **Why**: Git knows one folder of hooks only, and beads had already taken it.
- **Who**: Whoever commits.
- **When**: 2026-12-31, accepted.
- **Where**: `.githooks/`, `Makefile`.
- **How**: `make setup` points git to it.
- **How much**: A new hook of beads needs its own small file.

## Facts of the code with no recorded reason

- `make install` copies the build to `build/`, and does not point Chrome to the folder that `make build` writes.
