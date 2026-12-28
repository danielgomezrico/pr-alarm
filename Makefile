# "build" is also the output folder, so make must not treat it as up to date.
.PHONY: build deploy deploy-setup deploy-status

build: node_modules
	pnpm build
	rm -rf build
	cp -R .output/chrome-mv3 build
	@echo "Load unpacked: $(CURDIR)/build"

# Chrome Web Store, with credentials from 1Password (vault proj-pr-alarm).
# DRY_RUN=1 does everything except the upload.
export DRY_RUN

deploy: node_modules
	@scripts/store/deploy.sh

# Once, or to rotate the key.
deploy-setup: node_modules
	@scripts/store/setup.sh

deploy-status: node_modules
	@scripts/store/with-secrets.sh scripts/store/chrome.sh status

node_modules: package.json pnpm-lock.yaml
	pnpm install --frozen-lockfile
	@touch node_modules
