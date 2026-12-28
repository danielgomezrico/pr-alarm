import { defineConfig } from "wxt";

export default defineConfig({
	imports: false,
	manifest: {
		name: "PR Alarm",
		description:
			"Shows the real production diff of a pull request and whether a human should review it.",
		permissions: ["storage"],
		host_permissions: [
			"https://github.com/*",
			"https://patch-diff.githubusercontent.com/*",
			"https://api.github.com/*",
		],
	},
});
