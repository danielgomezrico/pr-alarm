#!/usr/bin/env bash
# Checks the Chrome Web Store credentials against the store, then saves them in 1Password.
# The key never reaches a command line, the repo or the shell history.
set -euo pipefail
cd "$(dirname "$0")"
readonly VAULT=proj-pr-alarm ITEM=chrome-web-store

# shellcheck source=scripts/store/op-auth.sh
source ./op-auth.sh
command -v jq >/dev/null || { echo "Missing jq: brew install jq" >&2; exit 1; }

cat <<'TEXT'
Needed once, by hand:
  1. Upload the first version (pnpm run zip) and fill in its listing: https://chrome.google.com/webstore/devconsole
  2. Enable the API: https://console.cloud.google.com/apis/library/chromewebstore.googleapis.com
  3. Create a service account and a JSON key: https://console.cloud.google.com/iam-admin/serviceaccounts
  4. Add the service account's email in the Developer Dashboard, Account section

TEXT

read -rp "Extension ID (32 letters): " extension_id
[[ "$extension_id" =~ ^[a-p]{32}$ ]] || { echo "✗ Not an extension ID." >&2; exit 1; }
read -rp "Publisher ID (dashboard, Publisher > Settings): " publisher_id
[ -n "$publisher_id" ] || { echo "✗ No publisher ID." >&2; exit 1; }
read -erp "Path to the JSON key: " key_file
key_file="${key_file/#\~/$HOME}"
jq -e '.type == "service_account" and .client_email and .private_key' "$key_file" >/dev/null ||
	{ echo "✗ Not a service account key: $key_file" >&2; exit 1; }

CHROME_EXTENSION_ID="$extension_id" \
	CHROME_PUBLISHER_ID="$publisher_id" \
	CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL="$(jq -r .client_email "$key_file")" \
	CHROME_SERVICE_ACCOUNT_PRIVATE_KEY="$(jq -r .private_key "$key_file")" \
	./chrome.sh status || { echo "✗ The store refused these credentials. Nothing saved." >&2; exit 1; }

save=(create -)
if op item list --vault "$VAULT" --format json | jq -e --arg title "$ITEM" 'any(.[]; .title == $title)' >/dev/null; then
	save=(edit "$ITEM")
fi
extension_id="$extension_id" publisher_id="$publisher_id" title="$ITEM" jq '{
	title: env.title, category: "API_CREDENTIAL",
	fields: [
		{id: "extension_id", label: "extension_id", type: "STRING", value: env.extension_id},
		{id: "publisher_id", label: "publisher_id", type: "STRING", value: env.publisher_id},
		{id: "client_email", label: "client_email", type: "STRING", value: .client_email},
		{id: "private_key", label: "private_key", type: "CONCEALED", value: .private_key}
	]}' "$key_file" | op item "${save[@]}" --vault "$VAULT" >/dev/null

# 1Password serves the previous value for some seconds after a write.
# shellcheck disable=SC2016
reads_back() {
	WANT="$(jq -r .private_key "$key_file")" ./with-secrets.sh \
		sh -c '[ "$(printf %s "$CHROME_SERVICE_ACCOUNT_PRIVATE_KEY")" = "$WANT" ]' 2>/dev/null
}
for _ in {1..30}; do
	if reads_back; then saved=1 && break; fi
	sleep 2
done
[ "${saved:-0}" = 1 ] || { echo "✗ Saved, but 1Password does not return the new key yet. Check: make deploy-status" >&2; exit 1; }

echo "✔ Saved in 1Password: $VAULT/$ITEM. Now delete $key_file"
