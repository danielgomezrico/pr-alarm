#!/usr/bin/env bash
# Runs a command with the secrets of secrets.env in its environment.
#
#   with-secrets.sh <command> [args...]
set -euo pipefail
dir="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=scripts/store/op-auth.sh
source "$dir/op-auth.sh"
ITEM_ID="$(item_id)"
[ -n "$ITEM_ID" ] || { echo "No item $ITEM in the 1Password vault $VAULT." >&2; exit 1; }
export VAULT ITEM_ID
exec op run --env-file="$dir/secrets.env" -- "$@"
