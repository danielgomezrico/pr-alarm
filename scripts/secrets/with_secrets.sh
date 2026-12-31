#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
vault="$(cat "$here/vault")"

die() {
	echo "$*" >&2
	exit 1
}

usage() {
	echo "Usage: $0 <set> -- <command> [args...]" >&2
	echo "       $0 --check" >&2
	echo "       $0 --save <item>    with the fields of the item as JSON on stdin" >&2
	exit 2
}

references() { grep -E '^[A-Z]' "$1" || true; }

only_our_vault() {
	local other
	other="$(references "$1" | sed 's/^[^=]*=//' | grep -v "^op://$vault/" || true)"
	[ -z "$other" ] || die "$1 names something else than op://$vault/: $other"
}

sign_in() {
	command -v op >/dev/null || die "Install the command of 1Password: brew install 1password-cli"
	command -v jq >/dev/null || die "Install jq: brew install jq"
	if [ -z "${OP_SERVICE_ACCOUNT_TOKEN:-}" ] && [ -x /usr/bin/security ]; then
		OP_SERVICE_ACCOUNT_TOKEN="$(/usr/bin/security find-generic-password -s claude-op-service-account -w 2>/dev/null || true)"
	fi
	[ -n "${OP_SERVICE_ACCOUNT_TOKEN:-}" ] || die "OP_SERVICE_ACCOUNT_TOKEN is missing. The account of a person is never used."
	export OP_SERVICE_ACCOUNT_TOKEN
	unset OP_ACCOUNT OP_BIOMETRIC_UNLOCK_ENABLED
}

id_of() {
	op item list --vault "$vault" --format json |
		jq -r --arg title "$1" 'map(select(.title == $title))[0].id // empty'
}

by_id() {
	local file="$1" item id text
	text="$(references "$file")"
	for item in $(references "$file" | sed -E "s|^[^=]*=op://$vault/([^/]*)/.*|\1|" | sort -u); do
		id="$(id_of "$item")"
		[ -n "$id" ] || die "The vault $vault has no item $item. Run make deploy_setup."
		text="${text//op:\/\/$vault\/$item\//op://$vault/$id/}"
	done
	printf '%s\n' "$text"
}

check() {
	local failed=0 sets=0 file name reference found
	if [ -n "${CI:-}" ] && [ -z "${OP_SERVICE_ACCOUNT_TOKEN:-}" ]; then
		echo "The vault was not opened: this machine of CI has no account for it."
		exit 0
	fi
	sign_in
	for file in "$here"/*.env; do
		sets=$((sets + 1))
		only_our_vault "$file"
		found="$(by_id "$file")"
		while IFS='=' read -r name reference; do
			if op read "$reference" >/dev/null 2>&1 </dev/null; then
				echo "$name: in $vault"
			else
				echo "$name: can not be read in $vault" >&2
				failed=1
			fi
		done <<<"$found"
	done
	echo "$sets sets of keys for $vault."
	exit "$failed"
}

save() {
	local id
	sign_in
	id="$(id_of "$1")"
	if [ -n "$id" ]; then
		op item edit "$id" --vault "$vault" >/dev/null
	else
		op item create - --vault "$vault" >/dev/null
	fi
	echo "Saved $1 in $vault."
	exit 0
}

[ "${1:-}" = --check ] && check
[ "${1:-}" = --save ] && [ $# -eq 2 ] && save "$2"
[ $# -ge 3 ] && [ "$2" = -- ] || usage
file="$here/$1.env"
shift 2
[ -f "$file" ] || die "There is no set $file."
only_our_vault "$file"
sign_in
resolved="$(mktemp)"
by_id "$file" >"$resolved" || { rm -f "$resolved"; exit 1; }
status=0
op run --env-file="$resolved" -- "$@" || status=$?
rm -f "$resolved"
exit "$status"
