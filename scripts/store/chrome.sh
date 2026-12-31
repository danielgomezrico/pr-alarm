#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export CHROME_API_VERSION=v2
unset DRY_RUN

case "${1:-}" in
status) exec pnpm exec wxt submit status ;;
check) exec pnpm exec wxt submit --dry-run --chrome-zip "$2" ;;
submit) exec pnpm exec wxt submit --chrome-zip "$2" ;;
*)
	echo "Usage: $0 status | check <zip> | submit <zip>" >&2
	exit 2
	;;
esac
