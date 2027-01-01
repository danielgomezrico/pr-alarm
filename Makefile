.DEFAULT_GOAL := help
SHELL := /bin/bash
MAKEFLAGS += --no-print-directory
unexport OTEL_EXPORTER_OTLP_ENDPOINT OTEL_EXPORTER_OTLP_HEADERS OTEL_EXPORTER_OTLP_PROTOCOL

NODE = pnpm exec node
RULES = python3 tools/ai/rules
SPECS = python3 tools/ai/specs
CHANGED = $(shell { git diff --name-only --diff-filter=d HEAD; git ls-files --others --exclude-standard; } | sort -u)
CODE = $(filter %.ts %.js %.mjs %.css %.json %.html,$(FILES))
TESTED = $(filter src/% entrypoints/% tests/%,$(filter %.ts,$(FILES)))
FILES ?= $(CHANGED)
export ONLY SAMPLES

.PHONY: $(shell sed -n 's/^\([a-z][a-z0-9_]*\):.*/\1/p' $(MAKEFILE_LIST))

help: ## Show every command
	@awk -F ':.*## ' '/^[a-z][a-z0-9_]*:.*## / { printf "  %-16s %s\n", $$1, $$2 }' $(MAKEFILE_LIST)

setup: ## Prepare a new machine or worktree: Node, packages, browser, git hooks, tickets
	@command -v rg >/dev/null || { [ -n "$(CI)" ] || { echo "Install ripgrep: brew install ripgrep" >&2; exit 1; }; sudo apt-get install --yes --quiet --no-install-recommends ripgrep >/dev/null; }
	pnpm install --frozen-lockfile
	pnpm exec playwright install $(if $(CI),--with-deps) --no-shell chromium
	git config core.hooksPath .githooks
	@if command -v bd >/dev/null; then chmod 700 .beads; bd list --limit 1 >/dev/null 2>&1 || bd bootstrap --yes; else echo "No bd here: the tickets stay in .beads/issues.jsonl."; fi
	@echo "Ready. make run starts a browser with the extension, make install puts the release build in build/."

clean: ## Remove what the build and the tests wrote
	rm -rf .output .stryker .stryker-tmp test-results node_modules/.pr-alarm

run: ## Start a browser with the extension and load each edit at once
	pnpm exec wxt

build: ## Build the release into .output/, with the zip that the store takes
	pnpm exec wxt zip

install: build ## Put the release build in build/, the folder that Chrome loads unpacked
	rm -rf build
	cp -R .output/chrome-mv3 build
	@echo "Installed in $(CURDIR)/build. First time: chrome://extensions, Developer mode, Load unpacked. Later: the reload button there."

uninstall: ## Remove build/, and with it the unpacked extension
	rm -rf build
	@echo "Removed build/. Chrome drops the extension when it starts again."

test: ## Run all tests that need no server; ONLY="<file or name>" runs just those
	@$(NODE) scripts/test/run.js unit mocked

test_unit: ## Run the unit tests; ONLY="<file or name>" runs just those
	@$(NODE) scripts/test/run.js unit

test_e2e: ## Play the scenarios headless on a fake GitHub; ONLY="<file or name>" runs just those
	@$(NODE) scripts/test/run.js mocked

test_e2e_real: ## Play the same scenarios on the real GitHub, read-only; ONLY="<file or name>"
	@$(NODE) scripts/test/run.js real

pictures: ## Take the pictures of the README and the store again, on the real GitHub
	E2E_PICTURES=docs/pictures $(MAKE) test_e2e_real

test_mutation: ## Break every rule on purpose and expect red tests; SINCE=HEAD only the lines changed since then
	@$(if $(SINCE),$(NODE) tools/ai/checks/mutate-changed.mjs $(SINCE),pnpm exec stryker run)

samples_fetch: ## Download merged pull requests with gh, to measure the rules: SET=reverts|languages|holdout
	@$(NODE) scripts/samples/fetch.ts $(SET)

samples_score: ## Score them: SET=reverts|languages|holdout SHOW="misses|false|alarm:<id>|bucket:<name>"
	@$(NODE) scripts/samples/score.ts "$(SET)" "$(SHOW)"

samples_speed: ## Time the analysis of a diff and show its report: FILES="<path>…"
	@$(NODE) scripts/samples/speed.ts $(FILES)

format: ## Format every file
	pnpm exec biome check --write .

lint: ## Types, lint and unused code
	pnpm exec tsc --noEmit
	pnpm exec biome check --error-on-warnings .
	pnpm exec knip

lint_rules: ## Check every rule of the ledger; RULE="layers wrapped" for some
	$(RULES) check $(RULE)

lint_specs: ## Check the format, paths and links of the specs and the tickets
	$(SPECS) check

lint_ignores: ## Check that git, search and the code graph see the source and nothing else
	python3 tools/ai/ignores.py check --all

lint_commit: ## Check one commit message: FILE=path
	@$(SPECS) commit "$(FILE)"

check: secrets_check lint lint_rules lint_specs lint_ignores check_change test_unit ## Check everything

check_quick: ## Check only the changed files, or FILES="a.ts b.ts"
	@$(if $(CODE),pnpm exec biome check --error-on-warnings --no-errors-on-unmatched $(CODE))
	@$(if $(FILES),$(RULES) quick $(FILES))
	@$(if $(TESTED),pnpm exec vitest related --run --passWithNoTests --reporter=dot $(TESTED))

check_change: ## Check this change, its commits and its tickets against the specs
	$(SPECS) gate

deploy: ## Check, build, test the zip and send it to the review of the Chrome Web Store; DRY_RUN=1 sends nothing
	@DRY_RUN=$(DRY_RUN) scripts/store/deploy.sh

deploy_setup: ## Save the keys of the store in the vault: EXTENSION_ID=… PUBLISHER_ID=… KEY_FILE=…
	@EXTENSION_ID="$(EXTENSION_ID)" PUBLISHER_ID="$(PUBLISHER_ID)" KEY_FILE="$(KEY_FILE)" scripts/store/setup.sh

deploy_status: ## Say which version is published and which one is in review
	@scripts/secrets/with_secrets.sh store -- scripts/store/chrome.sh status

deploy_rollback: ## Publish an earlier version again: VERSION=0.1.0 REASON="…"; DRY_RUN=1 only asks the store
	@VERSION="$(VERSION)" REASON="$(REASON)" DRY_RUN=$(DRY_RUN) scripts/secrets/with_secrets.sh store -- $(NODE) scripts/store/rollback.js

deps_update: ## Update every package and the runtime to the newest version, then check
	pnpm update --latest
	@$(MAKE) check build

secrets_check: ## Fail when a file looks like it holds a secret, or a key is not in the vault
	@$(NODE) scripts/check/secrets.js
	@scripts/secrets/with_secrets.sh --check

secrets_run: ## Start CMD="..." with the keys of SET=store
	@scripts/secrets/with_secrets.sh "$(SET)" -- $(CMD)

specs_ask: export SPEC_INPUT = $(Q)
specs_ask: ## Find the spec sections that answer Q="..."
	@$(SPECS) ask "$$SPEC_INPUT"

specs_why: ## Show the decisions that govern FILE=...
	@$(SPECS) why "$(FILE)"

specs_log: ## List the decisions by date; SINCE=2026-01-01
	@$(SPECS) log --since "$(SINCE)"

specs_show: ## Show the code and the tests of the feature F=id
	@$(SPECS) show "$(F)"

specs_tests: ## List the tests of the features that this change touches
	@$(SPECS) tests

tasks_list: ## What is done and what is missing; SPEC=diffs.md
	@found=$$($(SPECS) tasks "$(SPEC)") && echo "$${found:-No saved ticket names $(or $(SPEC),a spec). make tasks_save writes the new ones.}"

tasks_show: ## The plan and the commits of one ticket: T=id
	@$(SPECS) task "$(T)"

tasks_save: ## Write the tickets that are ready to .beads/issues.jsonl, without names of persons
	@set -o pipefail; bd export | $(NODE) scripts/tasks/fields.js to-git | $(SPECS) save

tasks_load: ## Read the tickets of .beads/issues.jsonl into the local database, and keep its persons and notes
	@set -o pipefail; bd export | $(SPECS) load | $(NODE) scripts/tasks/fields.js from-git | bd import -

rules_prove: ## Prove that every rule catches its own violation; RULE="layers wrapped" for some
	$(RULES) prove $(RULE)

rules_due: ## List the rules that time or a new tool made old
	$(RULES) due
