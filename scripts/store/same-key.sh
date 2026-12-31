#!/usr/bin/env bash
set -euo pipefail

[ "$(printf %s "${CHROME_SERVICE_ACCOUNT_PRIVATE_KEY:?}")" = "$(jq -r .private_key "$1")" ]
