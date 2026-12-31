import type { Screen } from "../support/screen.ts";

const SCOPE = { label: "Rules for" };
const LIMIT = { role: "spinbutton" } as const;
const PATTERN = { label: "Path pattern" };

export class SettingsRobot {
	private readonly screen: Screen;
	private readonly repo: string;

	constructor(screen: Screen, repo: string) {
		this.screen = screen;
		this.repo = repo;
	}

	chooses = (repo: string) => this.screen.choose(SCOPE, repo);
	isAbout = (repo: string) => this.screen.holds(SCOPE, repo);
	knows = async (repo: string) => {
		await this.chooses(repo);
		await this.isAbout(repo);
	};
	reloads = () => this.screen.reload();
	closes = () => this.screen.close();

	async setsTheLimit(points: number) {
		await this.screen.write(LIMIT, String(points));
		await this.screen.sees({ text: `Saved for ${this.repo}` });
	}
	async raisesTheLimit() {
		await this.screen.tap({ role: "button", name: "Raise the limit" });
		await this.screen.sees({ text: `Saved for ${this.repo}` });
	}
	limitIs = (points: number) => this.screen.holds(LIMIT, String(points));

	async addsThePath(pattern: string) {
		await this.screen.tap({ role: "button", name: "Add a path" });
		await this.screen.write(PATTERN, pattern);
	}
	hasThePath = (pattern: string) => this.screen.holds(PATTERN, pattern);

	turnsOff = (rule: string) => this.screen.uncheck({ role: "checkbox", name: rule });
	hasTurnedOff = (rule: string) => this.screen.isUnchecked({ role: "checkbox", name: rule });

	hasItsOwnRules = () => this.screen.sees({ text: `${this.repo} has its own rules` });
	usesTheSharedRules = () => this.screen.sees({ text: `${this.repo} uses the shared rules` });
	goesBackToTheSharedRules = () => this.screen.tap({ role: "button", name: "Use the shared rules" });
	undoes = () => this.screen.tap({ role: "button", name: "Undo" });
	reads = (text: string) => this.screen.sees({ text });

	async picture(name: string) {
		await this.screen.has({ css: "#toast" }, "class", "");
		await this.screen.picture(name, { top: 0, height: 1360 });
	}
}
