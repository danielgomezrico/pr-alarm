import { test } from "@playwright/test";
import { Reviewer } from "../robots/reviewer.ts";
import { backendOf } from "./backend.ts";
import { InstalledBrowser } from "./installed-browser.ts";

export interface Cast {
	reviewer: Reviewer;
}

const cast = test.extend<Cast>({
	reviewer: async ({ playwright: _ }, use) => {
		const backend = backendOf();
		const browser = await InstalledBrowser.start(backend);
		await use(new Reviewer(browser));
		await browser.close();
		const complaint = backend.complaint();
		if (complaint) throw new Error(complaint);
	},
});

export const scenario: (story: string, plays: (cast: Cast) => Promise<void>) => void = cast;
