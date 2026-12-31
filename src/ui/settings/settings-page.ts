import type { Monitoring } from "../../core/monitoring.ts";
import type { Page } from "../../core/pages.ts";
import { same } from "../../core/same.ts";
import {
	EMPTY_SETTINGS,
	type Settings,
	type SettingsStore,
	type StoredSettings,
	settingsFor,
	withoutRepo,
	withSettings,
} from "../../core/settings.ts";
import { button, h } from "../dom.ts";
import { icon } from "../icons.ts";
import { ruleForm } from "./rule-form.ts";
import type { Toast } from "./toast.ts";

export interface SettingsPageDeps {
	monitoring: Pick<Monitoring, "watch">;
	page: Page;
	root: HTMLElement;
	settingsStore: SettingsStore;
	toast: Toast;
}

export class SettingsPage {
	private all: StoredSettings = EMPTY_SETTINGS;
	private scope = "";
	private edits = 0;
	private readonly deps: SettingsPageDeps;

	constructor(deps: SettingsPageDeps) {
		this.deps = deps;
	}

	async open(): Promise<void> {
		const { monitoring, page, settingsStore } = this.deps;
		this.all = await settingsStore.read();
		this.scope = this.all.repos[page.repo] ? page.repo : "";
		this.render();
		settingsStore.onChange(() => monitoring.watch("settings.follow", this.follow()));
	}

	private async follow(): Promise<void> {
		const seen = this.edits;
		const stored = await this.deps.settingsStore.read();
		if (seen !== this.edits || same(stored, this.all)) return;
		this.all = stored;
		this.deps.toast.dropUndo();
		this.render();
	}

	private change(next: StoredSettings, text: string, undo?: () => void): void {
		const store = async () => {
			this.all = next;
			this.edits++;
			await this.deps.settingsStore.write(next);
			this.deps.toast.say(text, undo);
		};
		this.deps.monitoring.watch("settings.save", store());
	}

	private save(settings: Settings, removed?: string): void {
		const before = this.all;
		const next = withSettings(this.all, this.scope, structuredClone(settings));
		if (removed) this.change(next, `Removed ${removed}`, () => this.restore(before));
		else this.change(next, this.scope ? `Saved for ${this.scope}` : "Saved for every repository");
	}

	private restore(before: StoredSettings): void {
		this.change(before, "Restored");
		this.render();
	}

	private useSharedRules(): void {
		const before = this.all;
		this.change(withoutRepo(before, this.scope), `${this.scope} now uses the shared rules`, () => this.restore(before));
		this.render();
		this.focus("scope");
	}

	private focus(id: string | undefined): void {
		if (id) document.getElementById(id)?.focus();
	}

	private scopePicker(): HTMLElement {
		const known = [...Object.keys(this.all.repos), this.deps.page.repo, this.scope].filter(Boolean);
		const select = h(
			"select",
			{ id: "scope" },
			h("option", { value: "" }, "Every repository"),
			...[...new Set(known)].sort().map((name) => h("option", { value: name }, name)),
		);
		select.value = this.scope;
		select.addEventListener("change", () => {
			this.scope = select.value;
			this.render();
		});
		return h("label", { class: "scope" }, "Rules for", select);
	}

	private scopeNote(): HTMLElement {
		const { all, scope } = this;
		if (!scope) return h("p", {}, "Used by every repository without rules of its own.");
		if (!all.repos[scope])
			return h("p", {}, `${scope} uses the shared rules. Your first change here gives it its own copy.`);
		const drop = button({ class: "link", click: () => this.useSharedRules() }, "Use the shared rules");
		return h("p", {}, `${scope} has its own rules. `, drop);
	}

	private render(settings: Settings = structuredClone(settingsFor(this.all, this.scope))): void {
		const { root } = this.deps;
		const focused = document.activeElement?.id;
		const note = h("div", { class: "note" });
		const refresh = () => {
			note.replaceChildren(this.scopeNote());
			form.refresh();
		};
		const form = ruleForm(settings, {
			changed: () => {
				this.save(settings);
				refresh();
			},
			added: () => {
				settings.paths.push({ glob: "", bucket: "production" });
				this.render(settings);
				const row = [...root.querySelectorAll(".path")].at(-1);
				row?.classList.add("new");
				row?.querySelector("input")?.focus();
			},
			removed: (index) => {
				const [gone] = settings.paths.splice(index, 1);
				if (gone?.glob) this.save(settings, gone.glob);
				this.render(settings);
				this.focus("add-path");
			},
		});
		root.replaceChildren(
			h("header", {}, h("span", { class: "name" }, "PR Alarm settings"), this.scopePicker()),
			h("h1", {}, h("span", { class: "badge" }, icon("eye"), "Human review advised"), " when"),
			note,
			...form.parts,
		);
		refresh();
		this.focus(focused);
	}
}
