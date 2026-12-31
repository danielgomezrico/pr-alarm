import type { InstalledBrowser } from "../support/installed-browser.ts";
import { type PullName, pullAddress } from "../support/pulls.ts";
import { PullRobot } from "./pull.ts";
import { SettingsRobot } from "./settings.ts";

export class Reviewer {
	private readonly browser: InstalledBrowser;

	constructor(browser: InstalledBrowser) {
		this.browser = browser;
	}

	async opens(name: PullName): Promise<PullRobot> {
		const screen = await this.browser.newTab();
		await screen.opens(pullAddress(name));
		return new PullRobot(screen, name);
	}

	async opensTheFilesOf(name: PullName): Promise<PullRobot> {
		const screen = await this.browser.newTab();
		await screen.opens(`${pullAddress(name)}/files`);
		return new PullRobot(screen, name);
	}

	async opensTheNewLayoutOf(name: PullName, files: string[]): Promise<PullRobot> {
		const address = `${pullAddress(name)}/changes`;
		await this.browser.answers(address, 200, PullRobot.newLayout(name, files));
		const screen = await this.browser.newTab();
		await screen.opens(address);
		return new PullRobot(screen, name);
	}

	async opensTheRulesOf(repo: string): Promise<SettingsRobot> {
		const screen = await this.browser.newTab();
		await screen.opens(this.browser.extensionPage(`options.html?repo=${encodeURIComponent(repo)}`));
		const settings = new SettingsRobot(screen, repo);
		await settings.chooses(repo);
		return settings;
	}

	async goesToTheRulesFrom(pull: PullRobot): Promise<SettingsRobot> {
		const screen = await this.browser.tabOpenedBy(() => pull.asksForTheRules());
		return new SettingsRobot(screen, pull.repo);
	}

	async isRefusedTheDiffOf(name: PullName): Promise<void> {
		await this.browser.answers(`${pullAddress(name)}.diff`, 429);
		await this.browser.answers(/^https:\/\/api\.github\.com\//, 429);
	}
}
