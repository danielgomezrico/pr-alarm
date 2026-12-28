#!/usr/bin/env bash
# Checks, zips and submits the version in package.json to the Chrome Web Store.
#
#   DRY_RUN=1   does everything except the upload; any branch, uncommitted changes allowed
set -euo pipefail
cd "$(dirname "$0")/../.."
readonly DRY_RUN="${DRY_RUN:-0}"

die() { echo "✗ $*" >&2; exit 1; }
case "$DRY_RUN" in 0 | 1) ;; *) die "DRY_RUN must be 0 or 1, got '$DRY_RUN'." ;; esac

if [ "$DRY_RUN" = 0 ]; then
	[ "$(git branch --show-current)" = main ] || die "Only main ships. Try DRY_RUN=1 on other branches."
	[ -z "$(git status --porcelain)" ] || die "Uncommitted changes would ship. Commit them first."
fi

scripts/store/with-secrets.sh true || die "Cannot read the store credentials from 1Password. First time: make deploy-setup"

pnpm lint
pnpm typecheck
pnpm test

rm -f .output/*-chrome.zip
pnpm run zip
zips=(.output/*-chrome.zip)
[ -s "${zips[0]}" ] || die "wxt zip made no zip."

if [ "$DRY_RUN" = 1 ]; then
	scripts/store/with-secrets.sh scripts/store/chrome.sh check "${zips[0]}"
	echo "✔ Dry run OK. Nothing uploaded."
	exit 0
fi
scripts/store/with-secrets.sh scripts/store/chrome.sh submit "${zips[0]}" ||
	die "Not submitted (error above). If the store already has this version, raise \"version\" in package.json."
echo "✔ Sent to review: ${zips[0]##*/}. It goes live once approved. Follow it: make deploy-status"
