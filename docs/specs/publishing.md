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

- **What**: The door script asks the vault for the id of the item, and the references use the id.
- **Why**: With its title, `op run` picked a deleted item of the same title in 3 of 12 runs. With its id, in none of 12.
- **Who**: Whoever runs a command with keys.
- **When**: 2026-12-28, accepted.
- **Where**: `scripts/store/with-secrets.sh`, `scripts/store/op-auth.sh`, `scripts/store/secrets.env`.
- **How**: The script takes the active item with that title.
- **How much**: One more question to the manager for each run.

### Keys are read by a machine account

- **What**: `op` signs in with a service account and never with the application of a person.
- **Why**: Agents and CI have nobody to approve, and the vaults of a person stay closed to them.
- **Who**: Agents and CI.
- **When**: 2026-12-28, accepted.
- **Where**: `scripts/store/op-auth.sh`.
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
