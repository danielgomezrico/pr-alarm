# shellcheck shell=bash
# Sourced, not run. Signs op in with a service account, never with the local 1Password app:
# OP_SERVICE_ACCOUNT_TOKEN, else the macOS Keychain item OP_KEYCHAIN_SERVICE.
command -v op >/dev/null || { echo "Missing op: brew install 1password-cli" >&2; exit 1; }
keychain_service="${OP_KEYCHAIN_SERVICE:-claude-op-service-account}"
if [ -z "${OP_SERVICE_ACCOUNT_TOKEN:-}" ] && [ -x /usr/bin/security ]; then
	OP_SERVICE_ACCOUNT_TOKEN="$(/usr/bin/security find-generic-password -s "$keychain_service" -w 2>/dev/null || true)"
fi
if [ -z "${OP_SERVICE_ACCOUNT_TOKEN:-}" ]; then
	echo "No 1Password service account token. Export OP_SERVICE_ACCOUNT_TOKEN, or save it:" >&2
	echo "  security add-generic-password -a \"\$USER\" -s $keychain_service -w" >&2
	exit 1
fi
export OP_SERVICE_ACCOUNT_TOKEN
unset OP_ACCOUNT OP_BIOMETRIC_UNLOCK_ENABLED

readonly VAULT=proj-pr-alarm ITEM=chrome-web-store
command -v jq >/dev/null || { echo "Missing jq: brew install jq" >&2; exit 1; }
# Empty when there is none. By ID, because op run given a title sometimes picks a deleted item with that title.
item_id() {
	op item list --vault "$VAULT" --format json |
		jq -r --arg title "$ITEM" 'map(select(.title == $title))[0].id // empty'
}
