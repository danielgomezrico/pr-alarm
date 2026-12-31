import { defineConfig } from "@playwright/test";

process.env.E2E_OUTPUT ??= `node_modules/.pr-alarm/e2e/${process.pid}`;

export default defineConfig({
	testDir: "tests/e2e",
	testMatch: "**/*.e2e.ts",
	outputDir: process.env.E2E_OUTPUT,
	fullyParallel: true,
	workers: 3,
	retries: 0,
	timeout: 60_000,
	expect: { timeout: 15_000 },
	reporter: [["list"]],
	use: {
		headless: true,
		actionTimeout: 15_000,
		viewport: { width: 1280, height: 860 },
		deviceScaleFactor: 2,
		colorScheme: "light",
		locale: "en-US",
		trace: "retain-on-failure",
	},
});
