import { digestOf, newLayoutPage } from "../support/github-pages.ts";
import { PULLS, type PullName } from "../support/pulls.ts";
import type { Screen } from "../support/screen.ts";

const BADGE = { css: "[data-pr-alarm] button.badge" };
const PANEL = { role: "region", name: "PR Alarm details" } as const;
const FILTER = { css: "[data-pr-alarm] .toggle" };
const REASON = { css: "[data-pr-alarm] a.where" };
const HEADER = { css: '[class*="summaryContainer"], .gh-header-meta' };
const RETRY = { role: "button", name: "Try again" } as const;
const RULES = { role: "button", name: "Change rules" } as const;
const FILTER_STYLE = { css: "#pr-alarm-filter" };

export class PullRobot {
	readonly repo: string;
	private readonly screen: Screen;

	constructor(screen: Screen, name: PullName) {
		this.screen = screen;
		this.repo = PULLS[name].repo;
	}

	static newLayout = (name: PullName, files: string[]) => newLayoutPage(PULLS[name].number, files);

	says = (text: string | RegExp) => this.screen.reads(BADGE, text);
	hasOneBadge = () => this.screen.counts({ css: "[data-pr-alarm]" }, 1);
	hasNoBadge = () => this.screen.counts({ css: "[data-pr-alarm]" }, 0);
	keepsTheHeaderOfGitHub = () => this.screen.isWiderThan(HEADER, 500);

	async opensThePanel() {
		await this.screen.tap(BADGE);
		await this.panelIsOpen();
	}
	async closesThePanelWithEscape() {
		await this.screen.press("Escape");
		await this.screen.misses(PANEL);
		await this.screen.has(BADGE, "aria-expanded", "false");
	}
	async panelIsOpen() {
		await this.screen.sees(PANEL);
		await this.screen.has(BADGE, "aria-expanded", "true");
	}
	explains = (text: string | RegExp) => this.screen.reads(PANEL, text);
	linksToTheLine = () => this.screen.has(REASON, "href", /files#diff-[0-9a-f]{64}[LR]\d+$/);
	offersAnotherTry = () => this.screen.sees(RETRY);
	asksForTheRules = () => this.screen.tap(RULES);

	pressesTheFilter = () => this.screen.tap(FILTER);
	async filterIs(state: "on" | "off") {
		await this.screen.has(FILTER, "aria-pressed", String(state === "on"));
		await this.screen.counts(FILTER_STYLE, state === "on" ? 1 : 0);
	}
	leavesNoFilter = () => this.screen.counts(FILTER_STYLE, 0);
	shows = (path: string) => this.screen.sees(fileSpot(path));
	hides = (path: string) => this.screen.misses(fileSpot(path));

	gitHubCancelsEveryKey = () => this.screen.cancelsEveryKey();
	gitHubDrawsItsHeaderAgain = () => this.screen.empties("slot");
	gitHubMovesTo = (path: string) => this.screen.movesTo(path);
	picture = (name: string, height: number) => this.screen.picture(name, { height });
}

const fileSpot = (path: string) => ({ css: `#file-tree-item-diff-${digestOf(path)}, [role=treeitem][id="${path}"]` });
