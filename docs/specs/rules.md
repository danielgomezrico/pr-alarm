# Rules

`tools/ai/rules.json` is the ledger of rules, and `docs/ai/rules.md` its readable form. Each rule has a planted violation that it must find: `make rules_prove`. Decisions are in `docs/specs`, and tickets in beads with their export in `.beads/issues.jsonl`.

## Decisions

### The export of the tickets names no person

- **What**: `make tasks_save` writes only the fields that describe the work. Names, addresses, notes and sessions stay in the local database.
- **Why**: The repository is public, and `bd export` writes the name and the mail address of whoever made a ticket, and notes that name private repositories and accounts.
- **Who**: The owner; whoever reads the repository.
- **When**: 2026-12-31, accepted.
- **Where**: `scripts/tasks/save.js`, `.beads/issues.jsonl`.
- **How**: A list of allowed fields, and a refusal when a mail address or a home folder is still in the text.
- **How much**: A new clone gets the tickets without their notes.
