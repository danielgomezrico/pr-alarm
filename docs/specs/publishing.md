# Publishing

The product is one Chrome extension. The Chrome Web Store reviews each version, and the version is live when the review passed.

## Decisions

### The first version is sent by hand

- **What**: `make deploy` sends new versions of an item that exists. The item, its listing and its privacy form are made once by a person.
- **Why**: The API of the store can not create an item, and browsers do not let a script touch the pages of the store.
- **Who**: The owner of the listing.
- **When**: 2026-12-28, accepted.
- **Where**: `scripts/store/deploy.sh`, `docs/store/listing.md`.
- **How**: The texts and pictures are ready in `docs/store/`.
- **How much**: Once.

### The item of the vault is found by its id

- **What**: `scripts/secrets/store.env` names the item by its title, and the door script puts the id in its place before it opens the vault.
- **Why**: With its title, `op run` picked a deleted item of the same title in 3 of 12 runs. With its id, in none of 12.
- **Who**: Whoever runs a command with keys.
- **When**: 2026-12-28, accepted.
- **Where**: `scripts/secrets/with_secrets.sh` (`by_id`), `scripts/secrets/store.env`.
- **How**: The script takes the active item with that title.
- **How much**: One more question to the manager for each run.

### Keys are read by a machine account

- **What**: `op` signs in with a service account and never with the application of a person.
- **Why**: Agents and CI have nobody to approve, and the vaults of a person stay closed to them.
- **Who**: Agents and CI.
- **When**: 2026-12-28, accepted.
- **Where**: `scripts/secrets/with_secrets.sh` (`sign_in`).
- **How**: The token comes from `OP_SERVICE_ACCOUNT_TOKEN` or from the keychain of macOS.
- **How much**: 1Password serves the old value for some seconds after a write.

### Only main ships

- **What**: `make deploy` refuses another branch and uncommitted changes.
- **Why**: Uncommitted changes would ship and be in no history.
- **Who**: Whoever deploys.
- **When**: 2026-12-28, accepted.
- **Where**: `scripts/store/deploy.sh`.
- **How**: `DRY_RUN=1` does everything but the upload, and is allowed anywhere.
- **How much**: The version in `package.json` goes up before each deploy: the store refuses a number that it has.

### The zip is tested before the upload, not after

- **What**: `make deploy` unpacks the zip that it built and plays the scenarios on the real GitHub with it, and only then sends it.
- **Why**: The store reviews a version for hours or days before anybody can get it, so a test after the upload has nothing to test.
- **Who**: Whoever deploys.
- **When**: 2026-12-31, accepted.
- **Where**: `scripts/store/deploy.sh`.
- **How**: `E2E_EXTENSION` tells the scenarios which folder to load.
- **How much**: One more run of the scenarios for each deploy.

### An earlier version comes back through the API of the store

- **What**: `make deploy_rollback VERSION=… REASON="…"` publishes an earlier version again, under a number above the live one.
- **Why**: A rollback of the store is live without a review, and a new deploy is not. The tool that sends versions has no command for it.
- **Who**: Whoever finds a broken version in the field.
- **When**: 2026-12-31, accepted.
- **Where**: `scripts/store/rollback.js` (`versionAfter`).
- **How**: `DRY_RUN=1` asks the store if it would work. After it, the version in `package.json` must go above the new number.
- **How much**: It needs two published versions. With one, the store answers `NO_PREVIOUS_VERSION`: seen on 2026-12-31.
- **Source**: [Method: publishers.items.rollback](https://developer.chrome.com/docs/webstore/api/reference/rest/v2/publishers.items/rollback)

## What a person did once

1. Uploaded the first version and wrote its listing with the texts of `docs/store/listing.md`.
2. Turned on the Chrome Web Store API in a Google Cloud project, and made a service account with a JSON key.
3. Added the mail address of the service account to the Account section of the dashboard.
4. Ran `make deploy_setup`, which checks the keys against the store and saves them in the vault.

The pictures of the store are `docs/store/screenshots.html?n=1` to `n=5` at 1280x800, and `?n=tile` at 440x280.
