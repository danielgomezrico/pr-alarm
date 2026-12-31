#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."

die() {
	echo "Nothing was saved: $*" >&2
	exit 1
}

usage='make deploy_setup EXTENSION_ID=<32 letters> PUBLISHER_ID=<Publisher, Settings> KEY_FILE=<JSON key of the service account>'
[[ "${EXTENSION_ID:-}" =~ ^[a-p]{32}$ ]] || die "EXTENSION_ID is missing or wrong. $usage"
[ -n "${PUBLISHER_ID:-}" ] || die "PUBLISHER_ID is missing. $usage"
[ -f "${KEY_FILE:-}" ] || die "KEY_FILE is missing. $usage"
jq -e '.type == "service_account" and .client_email and .private_key' "$KEY_FILE" >/dev/null ||
	die "$KEY_FILE is not the key of a service account."

CHROME_EXTENSION_ID="$EXTENSION_ID" \
	CHROME_PUBLISHER_ID="$PUBLISHER_ID" \
	CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL="$(jq -r .client_email "$KEY_FILE")" \
	CHROME_SERVICE_ACCOUNT_PRIVATE_KEY="$(jq -r .private_key "$KEY_FILE")" \
	scripts/store/chrome.sh status || die "the store refused these keys. docs/specs/publishing.md says how to get them."

export EXTENSION_ID PUBLISHER_ID
jq '{
	title: "chrome-web-store", category: "API_CREDENTIAL",
	fields: [
		{id: "extension_id", label: "extension_id", type: "STRING", value: env.EXTENSION_ID},
		{id: "publisher_id", label: "publisher_id", type: "STRING", value: env.PUBLISHER_ID},
		{id: "client_email", label: "client_email", type: "STRING", value: .client_email},
		{id: "private_key", label: "private_key", type: "CONCEALED", value: .private_key}
	]}' "$KEY_FILE" | scripts/secrets/with_secrets.sh --save chrome-web-store

for _ in {1..30}; do
	if scripts/secrets/with_secrets.sh store -- scripts/store/same-key.sh "$KEY_FILE" 2>/dev/null; then
		echo "The vault returns the new keys. Now delete $KEY_FILE."
		exit 0
	fi
	sleep 2
done
echo "Saved, but the vault does not return the new key yet. Check: make deploy_status" >&2
exit 1
