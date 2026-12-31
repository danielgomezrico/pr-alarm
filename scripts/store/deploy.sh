#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
readonly DRY_RUN="${DRY_RUN:-0}"
readonly SHIPPED=.output/shipped

die() {
	echo "Not deployed: $*" >&2
	exit 1
}
store() { scripts/secrets/with_secrets.sh store -- scripts/store/chrome.sh "$@"; }

case "$DRY_RUN" in 0 | 1) ;; *) die "DRY_RUN is 0 or 1, not '$DRY_RUN'." ;; esac
if [ "$DRY_RUN" = 0 ]; then
	[ "$(git branch --show-current)" = main ] || die "only main ships. DRY_RUN=1 runs on any branch."
	[ -z "$(git status --porcelain)" ] || die "uncommitted changes would ship. Commit them first."
fi

make check || die "make check is red."
rm -rf .output/*-chrome.zip "$SHIPPED"
make build
zips=(.output/*-chrome.zip)
[ -s "${zips[0]}" ] || die "make build made no zip."
unzip -q "${zips[0]}" -d "$SHIPPED"
E2E_EXTENSION="$SHIPPED" make test_e2e_real || die "the scenarios are red with the extension of the zip."

if [ "$DRY_RUN" = 1 ]; then
	store check "${zips[0]}" || die "the store refused the zip or the keys."
	echo "Dry run ok: ${zips[0]##*/} is ready and nothing was sent."
	exit 0
fi
store submit "${zips[0]}" ||
	die "the store refused it. Does it have this version already? Then raise \"version\" in package.json."
echo "Sent to review: ${zips[0]##*/}. It is live when the review passes. make deploy_status follows it."
