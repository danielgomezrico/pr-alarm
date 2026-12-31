# Rules of this repository

Generated from `tools/ai/rules.json` by `rules render`. Edit the ledger, not this file.

## decisions-are-queryable

Each decision is recorded with its reason, and a command answers why a file is the way it is.

- **specs** (checked by a tool): Give every decision its entry in docs/specs or docs/architecture, and keep the files, names and tests that it names true. Why: make specs_why answers from these entries; one that is wrong misleads.

  Wrong, `docs/specs/probe-note.md`:

  ```md
  # Probe

  ## Decisions

  ### A limit is six

  - **What**: Six.
  - **Why**: It was not tuned.
  - **Who**: Reviewers.
  - **When**: 2026-12-31, accepted.
  - **Where**: `src/engine/never.ts`.
  - **How**: A number.
  - **How much**: Nothing.
  ```

  Right, `docs/specs/probe-note.md`:

  ```md
  # Probe

  ## Decisions

  ### A limit is six

  - **What**: Six.
  - **Why**: It was not tuned.
  - **Who**: Reviewers.
  - **When**: 2026-12-31, accepted.
  - **Where**: `src/engine/analyze.ts`.
  - **How**: A number.
  - **How much**: Nothing.
  ```

## tasks-follow-specs

Work is tracked in beads in the root of the repository, and its export is committed. Each open task names the spec entry that it makes true, and a command answers what is done and what is missing for a spec.

- **task-has-spec** (checked by a tool): Give each open task the spec entry that it makes true, with bd update <id> --spec-id, then make tasks_save. Why: A task without a spec can not say when it is done.

- **task-has-spec** (checked by a tool): Give each open task the spec entry that it makes true, with bd update <id> --spec-id, then make tasks_save. Why: A task without a spec can not say when it is done.

## tasks-hold-their-plan

Each ticket, epic and milestone holds its plan in 5W2H, all seven labels, from the moment it is filed. It is short, and it is corrected when the work went another way.

- **task-has-plan** (checked by a tool): Write the plan of a ticket in its description as What, Why, Who, When, Where, How and How much, short. Then make tasks_save. Why: The next agent reads what was followed, not what was meant.

## tickets-name-their-concept

Each ticket, epic and milestone has a conventional commit as its title, always with its scope, and the scope is a concept of the domain that has a spec. One command lists all that happened to a concept, oldest first. A skill in the repository holds the rules of tickets.

- **ticket-names-its-concept** (checked by a tool): Title a ticket `<type>(<scope>): <description>`, with the name of a file of docs/specs or docs/architecture as its scope. Why: One command then lists all that happened to a concept.

## commits-name-their-task

Each commit is a conventional commit, always with its scope, and its first line ends with the id of its beads task: <type>(<scope>): <description> (<task id>). One command goes from a task to its plan and its commits.

- **commit-names-task** (checked by a tool): Write `<type>(<scope>): <description> (<task id>)` as the first line of a commit. Why: From a line of code to the plan of its change in two commands.

  Wrong, `tools/ai/commit-sample.txt`:

  ```txt
  fix: make the badge bigger
  ```

  Right, `tools/ai/commit-sample.txt`:

  ```txt
  fix(badge): make the badge bigger (prdiff-9xx)
  ```

## project-says-what-it-is

project.yaml in the root says what the project is, its status, its platforms and each place where it runs, in the one format of all projects. It changes in the same commit that first deploys, moves or retires something. Nothing else repeats it.

- **project-file** (checked by a tool): Write the status, the platforms and the places where the extension runs only in project.yaml. Why: The list of all projects reads that file, and a second copy gets old.

## one-makefile

A Makefile in the root is the only door to the project, whatever its platform, language or framework: people, agents, hooks, CI and any other automation use it. The standard commands have the same name and the same meaning in all projects: run starts the product on this machine, test runs all tests or only the named ones, install puts on this machine the release build that deploy ships, deploy sends all of it to production. The rest is <thing>_<mode>, thing first: test_unit, deploy_staging. The bare thing does all of it. Each has a help text, and longer work is in a script.

- **commands** (checked by a tool): Add a process as <thing>_<mode> with a help text in the Makefile. Why: One door, with the same names in every project.

## automated-processes

Every process of the project is one command that an agent can run from start to end: setup of a new machine, run, build, tests, data migration, dependency updates, release, deploy, rollback, logs. No prompt, no step by hand, safe to run twice, exit code 0 only when it worked, and the last lines say what happened.

- **processes-run-alone** (checked by a tool): Name a make command in a document, never the steps behind it. A script takes its answers as variables and never asks. Why: An agent can not answer a question of a script, and steps in a document get old.

  Wrong, `docs/probe-note.md`:

  ```md
  # Probe

  ```bash
  pnpm exec wxt build
  ```
  ```

  Wrong, `scripts/probe-note.sh`:

  ```sh
  #!/usr/bin/env bash
  read -p 'Go on? ' answer
  echo "$answer"
  ```

  Right, `docs/probe-note.md`:

  ```md
  # Probe

  ```bash
  make build
  ```
  ```

## deploy-through-make

Every deploy, release and publication is a make command that holds all its steps. CI, scheduled jobs and other scripts only call it, so everybody takes the same way to production.

- **one-way-to-the-store** (checked by a tool): Ship only with make deploy. CI, hooks and other scripts call it and no step of it. Why: A step that only one place has is a step that the next deploy forgets.

## fixed-versions

Everything that the product is built from has one exact version in git: direct dependencies in the manifest, the rest in the lock file, and also the runtime, the SDK, the tools, the actions of CI and the base images. setup, CI and deploy take just those, and fail when manifest and lock file differ. A version changes only through make deps_update, in a commit of its own that passed make check.

- **exact-versions** (checked by a tool): Write one exact version, and change it only with make deps_update. Why: The same commit builds the same extension a year later.

## managed-toolchain

Where the stack has a living version manager for its runtime, SDK or package manager, the project uses it. One file in git holds the version, setup installs it, and every make command runs through it.

- **managed-node** (checked by a tool): Run a tool through pnpm exec. package.json alone holds the versions of Node and pnpm. Why: The Node of the machine may be another one.

  Wrong, `.nvmrc`:

  ```
  24
  ```

## announced-landing

Search engines know each public web page that is deployed. When the new version is live, make deploy runs make seo_ping, which sends every public address to IndexNow. The site and its sitemap are in the webmaster consoles of Google, Bing, Yandex and Naver.

- Exempt: No public web page of this project is deployed. The page in the store belongs to Google: project.yaml

## managed-variables

Every environment variable and key comes from a variable manager: the one that the project uses, else 1Password. The repository holds only names and references. One script starts the process with its values, through a service account and with nobody to approve, and no agent sees one. One list in the repository names each variable, what it is for and where it lives.

- **no-keys-in-git** (checked by a tool): Keep a key in the vault and its reference in a set of scripts/secrets; never write its value in a file. Why: A key in the history must be rotated.

  Right, `src/core/key-note.ts`:

  ```ts
  export const keyOf = (keys: { store: string }): string => keys.store;
  ```

- **variables-are-listed** (checked by a tool): Name each variable that the code reads in tools/ai/variables.json: what it is for and where it comes from. No file holds a value. Why: A new machine knows what it needs before it fails.

  Wrong, `scripts/region-note.sh`:

  ```sh
  #!/usr/bin/env bash
  echo "${STORE_REGION:?}"
  ```

  Wrong, `scripts/secrets/try.env`:

  ```env
  STORE_TOKEN=invented-for-the-probe
  ```

  Right, `scripts/region-note.sh`:

  ```sh
  #!/usr/bin/env bash
  echo "${SAMPLES:?}"
  ```

## project-vault-only

Each project has its own vault in the manager, named proj-<project>, and one file of the repository holds that name. Agents use only that one. The machine identity of the agents may be shared by all projects, but it opens vaults with the prefix proj- only: a personal or private vault is out of its reach.

- **only-our-vault** (checked by a tool): Refer only to op:// and the vault of scripts/secrets/vault, and open it only through make secrets_run. Why: The key of another project must not reach this one.

  Wrong, `scripts/vault-note.sh`:

  ```sh
  #!/usr/bin/env bash
  op read op://Private/bank/token
  ```

  Right, `scripts/vault-note.sh`:

  ```sh
  #!/usr/bin/env bash
  scripts/secrets/with_secrets.sh store -- make build
  ```

## readers-see-source

Git, search, the code graph and each other tool that lists the files for an agent see all the source and nothing else: no secret, no local state, no build output, no bulk that nobody searches. What git must ignore is ignored by the repository and not by the machine of one person. Agents are denied the secrets.

- **readers-see-the-source** (checked by a tool): Correct .gitignore, .rgignore or .gitnexusignore when a tool misses a source file or reads noise. Why: An agent believes that what search does not show does not exist.

## fast-feedback

make check checks everything and make check_quick only the changed files. Hooks and CI run them. Each message says how to fix the problem.

- **connected** (checked by a tool): Keep the hooks, the CI jobs and the edit hook that run the checks. Why: A check that runs only when somebody remembers it finds nothing.

## one-format

One tool formats everything, with no choice left to the writer. Its options are the ones that cost the fewest tokens without a loss of agent success.

- **format** (checked by a tool): Write code as you like and run make format: one tool decides the shape of every file. Why: A diff shows only what changed, and nobody spends output on the shape.

  Wrong, `src/core/draft-note.ts`:

  ```ts
  export const limits = { low:1,high:2 }
  ```

  Right, `src/core/draft-note.ts`:

  ```ts
  export const limits = { low: 1, high: 2 };
  ```

## no-comments

Code has no comments. Names, types and tests say it. A reason moves to a decision, a described behavior moves to a test, before the comment goes.

- **no-comments** (checked by a tool): Write no comment. Put a reason in a decision entry of docs/specs, a behavior in a test, and the rest in a name. Why: A comment that no longer fits the code misleads. The reasons that the code had in comments are in docs/specs.

  Wrong, `src/core/draft-note.ts`:

  ```ts
  // six was not tuned
  export const LIMIT = 6;
  ```

  Wrong, `entrypoints/options/draft-note.css`:

  ```css
  /* old */
  body {
  	margin: 0;
  }
  ```

  Right, `src/core/draft-note.ts`:

  ```ts
  export const LIMIT = 6;
  ```

## static-analysis

The strictest static analysis and type checks that the stack offers run as errors. Suppressions are counted.

- **types** (checked by a tool): Fix every type error at its cause; never cast it away. Why: The compiler tells an agent about its own mistake at once.

  Wrong, `src/core/draft-note.ts`:

  ```ts
  export const limit: number = "six";
  ```

  Right, `src/core/draft-note.ts`:

  ```ts
  export const limit: number = 6;
  ```

- **lint** (checked by a tool): Follow the message of the linter. Do not suppress it. Why: No rule of biome.json has a finding today, so each new one is yours.

  Wrong, `src/core/draft-note.ts`:

  ```ts
  export const same = (a: number, b: number): boolean => a == b;
  ```

  Right, `src/core/draft-note.ts`:

  ```ts
  export const same = (a: number, b: number): boolean => a === b;
  ```

- **no-suppression** (checked by a tool): Fix the code; do not switch a check off with biome-ignore, @ts-ignore, @ts-expect-error or @ts-nocheck. Why: A suppression hides the next fault of the same line too.

  Wrong, `src/core/draft-note.ts`:

  ```ts
  // @ts-expect-error
  export const limit: number = "six";
  ```

  Right, `src/core/draft-note.ts`:

  ```ts
  export const limit = 6;
  ```

- **dead-code** (checked by a tool): Delete an export, a file or a package that nothing uses. Why: An agent reads dead code and copies it.

  Wrong, `src/core/draft-note.ts`:

  ```ts
  export const never = 1;
  ```

  Right, `tests/draft-note.test.ts`:

  ```ts
  import { expect, it } from "vitest";

  it("is used by its runner", () => {
  	expect(1).toBe(1);
  });
  ```

## strict-layers

Each layer of the chosen architecture has one written responsibility and may use only the layer next to it. Two exceptions, both named in the table: the wiring sees all, and the logger is seen by all. An automatic test proves it, with a third-party architecture-test library when the stack has a living one.

- **layers** (checked by a tool): Import only from the layers that tools/ai/layers.json allows: engine, then core, then github, platform and ui, which do not know each other. Pass the rest in from src/wiring. Why: A screen that knows the markup of GitHub or the storage can not be changed alone.

  Wrong, `src/ui/bell-note.ts`:

  ```ts
  import { systemClock } from "../platform/clock.ts";

  export const hour = (): number => systemClock().now();
  ```

  Right, `src/ui/bell-note.ts`:

  ```ts
  import type { Clock } from "../core/clock.ts";

  export const hour = (clock: Clock): number => clock.now();
  ```

## wrapped-dependencies

Each third-party library, and each platform interface for network, storage and navigation, is used in one wrapper of ours and nowhere else. Its types do not leave the wrapper, so tests can replace it and an update or a change of library edits one place. Test libraries have their wrappers in the test support folder.

- **wrapped** (checked by a tool): Use the wrapper that tools/ai/checks/wrappers.json names, not the package or the browser global. Add what is missing to the wrapper, in our words. Why: A test can replace a wrapper, and an update of a package edits one file.

  Wrong, `src/core/kept-note.ts`:

  ```ts
  export const kept = (): string | null => globalThis["localStorage"].getItem("limit");
  ```

  Wrong, `tests/random-note.test.ts`:

  ```ts
  import * as fc from "fast-check";
  import { expect, it } from "vitest";

  it("is random", () => {
  	expect(fc.nat()).toBeDefined();
  });
  ```

  Right, `src/core/kept-note.ts`:

  ```ts
  export const kept = (store: { read(key: string): string | null }): string | null => store.read("limit");
  ```

- **wrapper-surface** (checked by a tool): A wrapper exports our own names and types, never the types of the package. Why: A foreign type in a signature ties every caller to the package.

## dependency-injection

Any code gets the instance it needs from one dependency injection container, a library or framework of the stack, and a test replaces any instance in one line. Everything is wired in one place.

- **services** (checked by a tool): Take a service as a parameter. Only src/wiring and src/platform build one, and no module exports an instance. Why: A test replaces any service with wireBackground({ http: github }).

  Wrong, `src/ui/source-note.ts`:

  ```ts
  import { ReportService as Service } from "../core/report-service.ts";

  export const service = (needs: ConstructorParameters<typeof Service>[0]): Service => new Service(needs);
  ```

  Right, `src/ui/source-note.ts`:

  ```ts
  import type { Reports } from "../core/report.ts";

  export const reportsOf = (reports: Reports): Reports => reports;
  ```

## short-logger

One logger of ours, called by bare name from anywhere: d(...) for debug, w(...) for warning, e(...) for error. No class or object before the name. Where the lines go is decided in one place.

- **bare-logger** (checked by a tool): Log with d(…), w(…) or e(…) from src/log/log.ts. Never use console. Why: One place decides where a line goes, and what a release writes.

  Wrong, `src/core/said-note.ts`:

  ```ts
  export const said = (text: string): void => window.console.log(text);
  ```

  Right, `src/core/said-note.ts`:

  ```ts
  import { d } from "../log/log.ts";

  export const said = (text: string): void => d("said", { text });
  ```

- **log-by-name** (checked by a tool): Import d, w and e by their names; do not import the logger as one object or rename them. Why: A call reads the same in every file.

  Wrong, `src/core/said-note.ts`:

  ```ts
  import * as log from "../log/log.ts";

  export const said = (text: string): void => log.d(text);
  ```

  Right, `src/core/said-note.ts`:

  ```ts
  import { d } from "../log/log.ts";

  export const said = (text: string): void => d(text);
  ```

## typed-router

One router of ours does all navigation. It receives a page object, and that object has the parameters that its page requires, so a missing one does not compile or fails the type check. A navigation library, if any, stays inside.

- **page-needs** (checked by a tool): Go to a page with router.go({ name, … }) and all that the page needs. Add a page in src/core/pages.ts. Why: The settings without their repository change the rules of all repositories.

  Wrong, `src/ui/page-note.ts`:

  ```ts
  import type { Router } from "../core/pages.ts";

  export const rules = (router: Router): Promise<void> => router.go({ name: "settings" });
  ```

  Right, `src/ui/page-note.ts`:

  ```ts
  import type { Router } from "../core/pages.ts";

  export const rules = (router: Router): Promise<void> => router.go({ name: "settings", repo: "o/r" });
  ```

- **page-address** (checked by a tool): Write no address of our pages by hand: router.go({ name, … }) goes there, and only src/core/pages.ts knows it. Why: An address in two places is one broken link after a change.

  Wrong, `src/ui/link-note.ts`:

  ```ts
  export const rules = "/options.html?repo=";
  ```

  Right, `src/ui/link-note.ts`:

  ```ts
  import type { Router } from "../core/pages.ts";

  export const rules = (router: Router): Promise<void> => router.go({ name: "settings", repo: "" });
  ```

## detachable-analytics

All product events go through one analytics abstraction with typed events. It sends to a list of services that share one interface; attaching or detaching a service is one line in the wiring. A service that fails never breaks the app or the other services.

- Exempt: The product promises in its privacy policy that it collects nothing, so there is no product event to send: docs/specs/privacy.md

## detachable-monitoring

All errors, crashes and performance signals go through one monitoring abstraction. It sends to a list of services that share one interface; attaching or detaching a service is one line in the wiring. A service that fails never breaks the app or the other services.

- **reported-failure** (checked by a tool): Send a failure to monitoring.failed(name, error), or log it with d(…) when it is expected. Never lose it in an empty catch. Why: Eight failures left no trace here, and a badge that never comes explains nothing.

  Wrong, `src/core/lost-note.ts`:

  ```ts
  export const load = (ask: () => Promise<void>): Promise<void> => ask().catch(() => undefined);
  ```

  Right, `src/core/lost-note.ts`:

  ```ts
  import { d } from "../log/log.ts";

  export const load = (ask: () => Promise<void>): Promise<void> =>
  	ask().catch((error) => d("page.load", { error }));
  ```

- **detachable-services** (checked by a tool): Keep the fan-out: a service that throws or rejects stops neither the caller nor the others. Why: Monitoring must never be the reason of a fault.

## small-changes

A usual change stays in few files, and an agent can read all that it needs for it in one go.

- **file-size** (checked by a tool): Keep a file under 400 lines. Split it where its parts change for different reasons. Why: An agent reads a file of 400 lines in one go.

- **function-size** (checked by a tool): Keep a function under 80 lines. Why: A long function hides which lines depend on each other.

  Right, `src/core/tall-note.ts`:

  ```ts
  export const sum = (list: number[]): number => list.reduce((total, n) => total + n, 0);
  ```

- **simple-functions** (checked by a tool): Keep the branches of a function few: return early, or give a part its own name. Why: Over a cognitive complexity of 15 a reader loses the state.

  Wrong, `src/core/deep-note.ts`:

  ```ts
  export function deep(a: number[], b: number): number {
  	let n = 0;
  	for (const x of a) if (x > b) for (const y of a) if (y > x) n++;
  	for (const x of a) if (x > b) for (const y of a) if (y > x) n++;
  	for (const x of a) if (x > b) for (const y of a) if (y > x) n++;
  	for (const x of a) if (x > b) for (const y of a) if (y > x) n++;
  	return n;
  }
  ```

  Right, `src/core/deep-note.ts`:

  ```ts
  export const count = (list: number[], least: number): number => list.filter((n) => n > least).length;
  ```

## object-mothers

Test data comes from Object Mothers. A test states only the values that it asserts on.

- **object-mothers** (checked by a tool): Build a domain object with its mother in tests/support/mothers and state only the values that the test asserts on. Why: A new field changes one mother, not each test.

  Wrong, `tests/draft-note.test.ts`:

  ```ts
  import { expect, it } from "vitest";
  import type { PullRequest } from "../src/core/pull-request.ts";

  it("has a number", () => {
  	const pr: PullRequest = { owner: "o", repo: "r", number: 7 };
  	expect(pr.number).toBe(7);
  });
  ```

  Right, `tests/draft-note.test.ts`:

  ```ts
  import { expect, it } from "vitest";
  import { aPull } from "./support/mothers/pulls.ts";

  it("has a number", () => {
  	expect(aPull({ number: 7 }).number).toBe(7);
  });
  ```

## one-subject

One subject factory in each test file builds the code under test with its fakes.

- **one-subject** (checked by a tool): Make the class under test only inside one function named subject in each test file. Why: A new parameter of a constructor changes one line of the tests.

  Wrong, `tests/draft-note.test.ts`:

  ```ts
  import { expect, it } from "vitest";
  import { GitHubDiffs } from "../src/core/diff-source.ts";
  import { FakeGitHub } from "./support/fake-github.ts";
  import { aPull } from "./support/mothers/pulls.ts";

  const needs = { http: new FakeGitHub(), monitoring: { failed: () => undefined } };

  it("finds nothing", async () => {
  	expect(await new GitHubDiffs(needs).load(aPull())).toMatchObject({ ok: false });
  });
  ```

  Right, `tests/draft-note.test.ts`:

  ```ts
  import { expect, it } from "vitest";
  import { GitHubDiffs } from "../src/core/diff-source.ts";
  import { FakeGitHub } from "./support/fake-github.ts";
  import { aPull } from "./support/mothers/pulls.ts";

  const needs = { http: new FakeGitHub(), monitoring: { failed: () => undefined } };
  const subject = () => new GitHubDiffs(needs);

  it("finds nothing", async () => {
  	expect(await subject().load(aPull())).toMatchObject({ ok: false });
  });
  ```

## no-sleeps

No test waits on real time, ever. Async code runs on simulated time that the test moves.

- **no-sleeps** (checked by a tool): Move time yourself: pass a clock or use vi.useFakeTimers. Why: A wait on real time is slow on a good day and red on a bad one.

  Wrong, `tests/draft-note.test.ts`:

  ```ts
  import { expect, it } from "vitest";

  it("waits", async () => {
  	await new Promise((done) => setTimeout(done, 50));
  	expect(1).toBe(1);
  });
  ```

  Right, `tests/draft-note.test.ts`:

  ```ts
  import { expect, it, vi } from "vitest";

  it("waits", async () => {
  	vi.useFakeTimers();
  	const later = vi.fn();
  	setTimeout(later, 50);
  	await vi.advanceTimersByTimeAsync(50);
  	expect(later).toHaveBeenCalled();
  	vi.useRealTimers();
  });
  ```

## property-tests

Pure rules have property-based tests, each with one concrete example as anchor. Generators live in the mothers.

- **property-tests** (checked by a tool): Give a pure rule file a property test in tests/properties: one example, then what holds for any input. Why: One example shows one diff; a property shows all of them.

  Wrong, `src/engine/toss-note.ts`:

  ```ts
  export const toss = (n: number): number => n % 2;
  ```

  Right, `src/engine/toss-note.ts`:

  ```ts
  export const toss = (n: number): number => n % 2;
  ```

  Right, `tests/properties/toss-note.property.test.ts`:

  ```ts
  import { expect } from "vitest";
  import { toss } from "../../src/engine/toss-note.ts";
  import { gen, property } from "../support/property.ts";

  property("is heads or tails", gen.int(0, 99), 4, (n) => {
  	expect([0, 1]).toContain(toss(n));
  });
  ```

## tests-catch-regressions

Tests fail when behavior breaks. Changed code is checked by breaking it on purpose. Accepted tests do not change to make code pass.

- **no-skips** (checked by a tool): Fix a red test or say that it contradicts the spec. Do not skip it or run it alone. Why: A skipped test hides the fault that it was written for.

  Wrong, `tests/draft-note.test.ts`:

  ```ts
  import { expect, it } from "vitest";

  it.skip("counts", () => {
  	expect(1).toBe(1);
  });
  ```

  Right, `tests/draft-note.test.ts`:

  ```ts
  import { expect, it } from "vitest";

  it("counts", () => {
  	expect(1).toBe(1);
  });
  ```

- **mutants-die** (checked by a tool): Write the test that turns red when the line that you changed is broken on purpose. Why: A rule that can be broken with all tests green will be.

## fast-unit-tests

Unit tests give an answer in seconds. The runner is the fastest living one of the stack: warm workers, incremental compile, all cores, failed tests first, only the affected tests on request.

- **no-servers** (checked by a tool): Test a rule in this process. What needs a server or a browser is a scenario in tests/e2e. Why: One started server costs more than the whole unit suite.

  Wrong, `tests/draft-note.test.ts`:

  ```ts
  import { createServer } from "node:http";
  import { expect, it } from "vitest";

  it("serves", () => {
  	expect(createServer().listening).toBe(false);
  });
  ```

  Right, `tests/draft-note.test.ts`:

  ```ts
  import { expect, it } from "vitest";
  import { FakeGitHub } from "./support/fake-github.ts";

  it("answers", () => {
  	expect(new FakeGitHub().asked).toEqual([]);
  });
  ```

- **unit-budget** (checked by a tool): Keep a test file under 2 seconds of its own time and the suite under 15 seconds, in any order. Why: Agents run the tests after each step.

  Wrong, `tests/draft-note.test.ts`:

  ```ts
  import { expect, it } from "vitest";

  it("burns time", () => {
  	const from = process.threadCpuUsage();
  	let n = 0;
  	while (process.threadCpuUsage(from).user < 2_500_000) for (let i = 0; i < 1_000_000; i++) n++;
  	expect(n).toBeGreaterThan(0);
  });
  ```

  Right, `tests/draft-note.test.ts`:

  ```ts
  import { expect, it } from "vitest";

  it("is quick", () => {
  	expect(1).toBe(1);
  });
  ```

## ui-robots

End-to-end scenarios speak the language of the user through robots. Only robots know the screen.

- **robots** (checked by a tool): Say in a scenario what the reviewer does. Put selectors and driver calls in a robot of tests/e2e/robots. Why: A changed screen edits one robot.

  Wrong, `tests/e2e/draft-note.e2e.ts`:

  ```ts
  import { scenario } from "./support/scenario.ts";

  scenario("a reviewer looks", async ({ page }) => {
  	await page.locator(".badge").click();
  });
  ```

  Right, `tests/e2e/draft-note.e2e.ts`:

  ```ts
  import { scenario } from "./support/scenario.ts";

  scenario("a reviewer looks", async ({ reviewer }) => {
  	await reviewer.opens("small");
  });
  ```

## two-e2e-modes

The same end-to-end scenarios run against a mocked backend and against a real one, chosen by one switch.

- **scenarios** (checked by a tool): Keep every scenario green on the fake GitHub, where no request leaves the machine, and on the real one with make test_e2e_real. Why: The fake shows a fault of ours at once. The real one shows a change of GitHub, each week and before each deploy; an outage there must not stop a push.

  Wrong, `tests/e2e/draft-note.e2e.ts`:

  ```ts
  import { scenario } from "./support/scenario.ts";

  scenario("a small pull request is risky", async ({ reviewer }) => {
  	const pull = await reviewer.opens("small");
  	await pull.says("Human review advised");
  });
  ```

  Right, `tests/e2e/draft-note.e2e.ts`:

  ```ts
  import { scenario } from "./support/scenario.ts";

  scenario("a small pull request is quiet", async ({ reviewer }) => {
  	const pull = await reviewer.opens("small");
  	await pull.says("No alarm");
  });
  ```

## light-e2e

End-to-end tests run with no window: a headless browser, a headless emulator or a plain process. Several runs work at the same time, each with its own port, data and session.

- **no-window** (checked by a tool): Keep the browser headless and give each run its own folder, so that two runs at once do not meet. Why: Several agents play on one machine.

## efficient-wire

Client and backend exchange the fewest bytes and round trips, over a typed contract. The format is chosen by measuring the real payloads of this product.

- **small-wire** (checked by a tool): Add a field to a report or a message, do not rename one. Keep the budgets of tests/contract/wire.test.ts. Why: The settings of an earlier version stay on the machine of the user, and each download counts against the limit of GitHub.

- **light-page** (checked by a tool): Keep the script that each page of GitHub loads under 40 kB. Why: Everybody who opens GitHub pays for it.

## one-instruction-file

CLAUDE.md in the root holds the guidelines. AGENTS.md is next to it, in git, and only points to it, so every agent tool starts from the same text.

- **one-instruction-file** (checked by a tool): Write a guideline for agents in CLAUDE.md. AGENTS.md only points to it. Why: Two files of rules say different things after a month.

## true-instructions

The instruction files of agents hold only commands, prohibitions and surprises, and all of it is true.

- **true-instructions** (checked by a tool): Name in CLAUDE.md only commands and files that exist. Why: A stale instruction misleads more than none.
