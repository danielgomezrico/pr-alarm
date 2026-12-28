# "build" is also the output folder, so make must not treat it as up to date.
.PHONY: build

build: node_modules
	pnpm build
	rm -rf build
	cp -R .output/chrome-mv3 build
	@echo "Load unpacked: $(CURDIR)/build"

node_modules: package.json pnpm-lock.yaml
	pnpm install --frozen-lockfile
	@touch node_modules
