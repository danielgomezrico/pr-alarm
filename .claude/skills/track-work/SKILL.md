---
name: track-work
description: "Use when work is planned, split, filed, started, closed or looked up as tickets in beads (`bd`): a milestone, epic, feature, bug, chore, spike or decision; when a plan or a TODO list is about to be written; when a final message would list something still open, not checked, next, or for the user to decide; or when somebody asks what is done, what is missing or how one part of the domain evolved. Triggers on \"create a ticket\", \"file a bug\", \"plan the milestone\", \"break this into tasks\", \"epic\", \"what is left\", \"beads\", \"bd\"."
---

# Track Work In Beads

All work lives in beads, through its command line `bd` and not its MCP server. No TODO list in Markdown, in code or in a chat. `bd prime` prints the commands of the installed version and wins over this page about commands; this page wins about the form of a ticket. The `make` commands below exist where `ai-architecture:setup-decision-specs` ran, and there `make lint_specs` refuses an open ticket with a wrong title, scope or content.

## Title: a conventional commit, always with its scope

`<type>(<scope>): <description>`, for milestones and epics too. Types: feat, fix, ci, build, docs, test, refactor, perf, style, chore, revert.

- **The scope is one concept of the domain**, in the words of its users (the ubiquitous language of DDD): `orders`, `refunds`. Never a layer, folder, library or team: no `api`, `ui`, `backend`, `utils`. Work on the tools of the repository takes the spec that describes them, such as `rules` or `deployment`.
- Its name is the name of the spec of that concept: `docs/specs/orders.md` gives `orders`. A new concept gets its spec first. In a repository with no specs, take it from its glossary, else from the scopes that `bd list --all` shows, before you make a new one.
- The description is the result, or the problem in the words of who has it: `fix(orders): an old invoice changes with the price`, not `update price code`.
- Two concepts are two tickets, linked with `bd dep add`.
- `feat` and `fix` are for behavior that reaches users. A `decision` is `docs(<scope>): <the question>`.

The scope is what makes the story of a concept readable, so commits keep the scope of their ticket:

```bash
bd list --all --flat --title-contains "(orders)" --sort created --reverse   # oldest first
git log --reverse --oneline --grep "(orders)"
```

## Three levels

| Level | Is | Closes when |
|-------|----|-------------|
| `milestone` | A result that a user can see. Holds epics and no work of its own. Its scope is the concept that gains most | Its _How much_ is measured and true |
| `epic` | One problem of one concept | All its tickets are closed |
| `feature`, `story`, `bug`, `task`, `chore`, `spike`, `decision` | One change with one acceptance | The acceptance was run and passed |

- Children: `--parent <id>`. Order: `bd dep add <blocked> <blocker>`; what is not linked can run in parallel. A blocked epic hides its children from `bd ready`.
- Before you create an epic, find the milestone that it serves, and before a ticket its epic. A fix or a chore that serves none stands alone; do not make a parent to hold one child.
- `bd ready` lists milestones and epics as if they were work: `bd ready --exclude-type milestone,epic`.
- `bd epic close-eligible` closes finished epics, never milestones.
- Priority 0 (highest) to 4.

## Content: 5W2H, at every level

All seven labels, one short line each, 1200 characters in all. More than that is more than one ticket.

```md
- **What**: Orders store their price.
- **Why**: A later price change altered old invoices.
- **Who**: The buyer who opens an old invoice.
- **When**: After app-x1y; before the next price change.
- **Where**: `src/orders/price.ts`, the orders table.
- **How**: 1. Failing test. 2. Column and migration. 3. `placeOrder` copies the price.
- **How much**: One column; old rows take the price of today. Discounts stay out.
```

| Label | Milestone | Epic | Ticket |
|-------|-----------|------|--------|
| What | What the user can do after it | The problem that is gone | The change |
| Why | The goal of the product | The failure today, with its evidence | The same, for this change |
| Who | Who gets it | Who has the problem | The person or the code that it affects |
| When | What must be true before; what waits for it | Its place among the epics | What it waits for, or what makes it due |
| Where | The concepts that it crosses | The spec entries that it makes true | Files, tables, screens |
| How | Its epics, in order | Its tickets, in order | The steps, in order |
| How much | The measure that says it is reached | The same, and what stays out | Size, limits, cost, what stays out |

- _When_ holds a date only if the user gave it. _How much_ is never time or effort.
- Not known yet: write `unknown, <how to find out>`. Never invent.
- A `decision`: _What_ is the question, _Who_ decides, _How_ the options and your recommendation, _How much_ what each costs and whether it can be undone.
- This is the plan, and the only place of the plan. The work goes another way: correct it before you close.
- The acceptance is not a label: `--acceptance`, something that a command can show.

```bash
bd create "fix(orders): an old invoice changes with the price" -t bug -p 1 --parent <epic> \
  --spec-id "docs/specs/orders.md#orders-keep-their-price" \
  --acceptance "make test_unit passes with the new property" --body-file <file>
```

Where specs exist, each ticket names the entry that it makes true, `<file.md>#<heading>`: a milestone or an epic may name the whole file, a bug the entry that the product breaks. New behavior: first the feature entry with the state `planned: <reason>`. Only a `chore` or a `spike` may have none. A reason that you find goes in a decision entry, not in the ticket.

## Before a plan

1. `bd human list`: answers that the user owes, and that may change the plan.
2. What exists: `bd ready`, `bd list --all`, `bd search <text>`, `bd show <id>`; for each spec, `make tasks_list SPEC=<file or heading>`.
3. What was done: `bd list --all --closed-after <date>`, `bd history <id> --events`, `make tasks_show T=<id>` for the plan and the commits.
4. Then milestones, epics, tickets, top down. Update a ticket that exists instead of a second one.

## Work

1. `bd ready`, complete the 5W2H (`bd update <id> --body-file <file>`), `bd update <id> --claim`. One agent for each ticket.
2. Commits name it: `<type>(<scope>): <description> (<id>)`, one ticket for each commit.
3. Something new comes up: `bd create … --deps discovered-from:<id>`, and go on.
4. The acceptance passed, the 5W2H says what was done, and a `planned` feature is `ready`. Finish in this order:
   1. `bd close <id> --reason "<what proves it>"`, then `bd epic close-eligible`.
   2. `make tasks_save`, and commit the export with the work.
   3. `make rules_prove` when a rule, its config or its scripts changed, and commit `tools/ai/proofs.json` with the same id. The same when `NOT PROVEN` names a change that came from the base: the proof goes under your ticket.
   4. `make check`. Red: repair it under the same id, from 2.
5. `bd orphans` lists tickets that have commits and are still open.

A fact worth keeping about the work: `bd remember "…"`, read with `bd recall <key>`. A fact about the product goes in the specs.

## Nothing stays open only in the chat

Before the final message of a turn, each thing that it would list as still open, not checked, known issue, next, or for the user to decide is a ticket. Search first and update what exists.

- Work: enough in the 5W2H to start cold, with `--deps discovered-from:<id>` when it came from a ticket.
- A decision of the user: `-t decision -l human`. When they answer: `bd human respond <id>`, then file the work that follows.
- The message shows the id next to each open item. No id means not filed, and the turn is not finished.

## One database for each project

`.beads/` is in the root of the repository, never in a parent folder that holds several. `bd where` shows the place, and `bd list` fails when there is no database: then `bd init` in the root before you track anything. A git worktree uses the database of its main checkout.

`bd dolt push` and `bd dolt pull` only when the user asks. An edit can push too: export `BD_DOLT_AUTO_PUSH=false` first. Where the export `.beads/issues.jsonl` is in git:

- `make tasks_save` runs in the worktree. It writes the ready tickets of all sessions, and no person. It leaves out a ticket that is not ready or holds a private text, and says why: repair yours, and leave those of other sessions.
- After a pull: `make tasks_load`. It skips rows that are older than yours.
- In a new clone: `make setup`. When `bd list` fails it runs `bd bootstrap --yes`, which reads the export only when `.beads/metadata.json` is in git too, and then compares the prefix with the ids of the export: when it differs, `bd rename-prefix <prefix>`, or new tickets get wrong ids.
- A conflict in the file: never by hand. Take either side, `make tasks_load` for each of both versions, then `make tasks_save`.
