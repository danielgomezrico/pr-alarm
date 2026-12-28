#!/usr/bin/env bash
# The only place that knows which tool talks to the Chrome Web Store.
# Reads the CHROME_* variables named in secrets.env.
#
#   chrome.sh status         what is published and what is in review
#   chrome.sh check <zip>    sign in and find the item; uploads nothing
#   chrome.sh submit <zip>   upload and send to review; goes live once approved
set -euo pipefail
cd "$(dirname "$0")/../.."
export CHROME_API_VERSION=v2
# The tool reads DRY_RUN too; here only the subcommand decides.
unset DRY_RUN

case "${1:-}" in
status) exec pnpm exec wxt submit status ;;
check) exec pnpm exec wxt submit --dry-run --chrome-zip "$2" ;;
submit) exec pnpm exec wxt submit --chrome-zip "$2" ;;
*) echo "Usage: $0 status | check <zip> | submit <zip>" >&2; exit 2 ;;
esac
