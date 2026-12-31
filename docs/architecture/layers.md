# Layers

The code is in layers, each with one responsibility. `tools/ai/layers.json` is the table, and `make lint_rules` refuses an import that it does not allow.

## Decisions

### The screens know only the core

- **What**: `src/engine` holds the rules, `src/core` what the product does with them, and `src/github`, `src/platform` and `src/ui` stand around the core and do not know each other. `src/wiring` puts them together.
- **Why**: The badge imported the engine, the markup of GitHub and the storage, so a change of one was a change of all, and nothing could be tested without a browser.
- **Who**: Whoever adds a feature or a test.
- **When**: 2026-12-31, accepted.
- **Where**: `src/core/pull-page.ts` (`PullPage`), `src/core/report.ts` (`Reports`), `src/core/rule-book.ts` (`RULE_BOOK`), `src/ui/page-controller.ts` (`PageController`).
- **How**: The core names what it needs as interfaces. The other layers implement them.
- **How much**: The core repeats a few names of the engine for the screens.

### Ditox is the container

- **What**: Every service is made by a container, once, and each of the three programs of the extension has one file with its makers: background, content script and settings.
- **Why**: The content script loads on each page of GitHub, so its size counts. Bundled alone, ditox takes 2.8 kB (1.1 kB with gzip) and awilix 13.6 kB (4.5 kB).
- **Who**: Whoever adds a service.
- **When**: 2026-12-31, accepted.
- **Where**: `src/platform/container.ts` (`containerOf`), `src/wiring/background.ts` (`wireBackground`), `src/wiring/content.ts` (`wireContent`), `src/wiring/settings.ts` (`wireSettings`).
- **How**: `containerOf` takes one maker for each service, and a test gives replacements. Three files and not one, so that the content script does not carry the engine.
- **How much**: Ditox finds no circles, so the wrapper does.
- **Source**: [ditox](https://ditox.js.org)

### Failures go to a list of services, and only the log is on it

- **What**: Every caught failure, crash and measured time goes through `Monitoring`, which tells each service of a list. The log is the only one.
- **Why**: Eight failures were swallowed with no trace. A service of a third party would break the promise that nothing leaves the browser.
- **Who**: Whoever looks for a fault.
- **When**: 2026-12-31, accepted.
- **Where**: `src/core/monitoring.ts` (`Monitoring`), `src/platform/monitoring.ts` (`monitoringOf`).
- **How**: `watch` is for work that nobody waits for. A service that fails is logged, and the others go on.
- **How much**: Crashes are heard in the background and in the settings, not on the page of GitHub, where the errors of GitHub itself would arrive too.

### The log has three words

- **What**: `d`, `w` and `e`, imported by name, are the only way to write a line.
- **Why**: One place decides where lines go, and what a release writes.
- **Who**: Everybody who writes code here.
- **When**: 2026-12-31, accepted.
- **Where**: `src/log/log.ts`, `src/wiring/log.ts` (`startLog`).
- **How**: `make run` writes from `d` up, a release from `w` up.
- **How much**: The lines are in the console of the browser of the user and go nowhere else.

### A page is an object with its parameters

- **What**: Navigation is `router.go({ name: "settings", repo })`. Only `src/core/pages.ts` knows the address of a page.
- **Why**: The address was written in the background and read in the settings, and a missing repository was no error.
- **Who**: Whoever adds a page.
- **When**: 2026-12-31, accepted.
- **Where**: `src/core/pages.ts` (`addressOf`, `pageAt`), `src/platform/router.ts` (`tabRouter`), `src/platform/messenger.ts` (`remoteRouter`).
- **How**: The content script may not open a tab, so its router sends the page to the background.
- **How much**: One page today.

### The browser is behind one interface

- **What**: `src/platform/browser.ts` is the only file that knows the extension API. It gives messages, tabs and two storage areas.
- **Why**: Tests run the whole background and the whole settings on a copy in memory.
- **Who**: Whoever writes a test.
- **When**: 2026-12-31, accepted.
- **Where**: `src/platform/browser.ts` (`Extension`), `tests/support/memory-extension.ts` (`memoryExtension`).
- **How**: The stores and the messages are built on `Extension`. What arrives in a message is read by `readMessage`, not trusted.
- **How much**: The entry points still import the two `define` functions of WXT, because WXT finds them by reading the file.
