import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { type BrowserContext, chromium } from "@playwright/test";
import type { Backend } from "./backend.ts";
import { Screen } from "./screen.ts";

export class InstalledBrowser {
	private readonly context: BrowserContext;
	private readonly extensionAddress: string;

	private constructor(context: BrowserContext, extensionAddress: string) {
		this.context = context;
		this.extensionAddress = extensionAddress;
	}

	static async start(backend: Backend): Promise<InstalledBrowser> {
		const extension = resolve(process.env.E2E_EXTENSION ?? ".output/chrome-mv3");
		if (!existsSync(join(extension, "manifest.json"))) throw new Error(`no extension in ${extension}: make build`);
		const context = await chromium.launchPersistentContext("", {
			channel: "chromium",
			args: [...backend.browserArgs, `--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
		});
		const [worker = await context.waitForEvent("serviceworker")] = context.serviceWorkers();
		await backend.welcome(context);
		return new InstalledBrowser(context, new URL("/", worker.url()).href);
	}

	extensionPage = (path: string) => new URL(path, this.extensionAddress).href;
	newTab = async () => new Screen(await this.context.newPage());

	async tabOpenedBy(act: () => Promise<void>): Promise<Screen> {
		const [page] = await Promise.all([this.context.waitForEvent("page"), act()]);
		return new Screen(page);
	}

	answers = (address: string | RegExp, status: number, body = "") =>
		this.context.route(address, (route) => route.fulfill({ status, contentType: "text/html", body }));

	close = () => this.context.close();
}
