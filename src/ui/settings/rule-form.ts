import { RULE_BOOK } from "../../core/rule-book.ts";
import type { Settings } from "../../core/settings.ts";
import { button, h } from "../dom.ts";
import { icon } from "../icons.ts";
import { limitPicker } from "./limit-picker.ts";
import { limitText } from "./limit-text.ts";
import { type PathRowActions, pathRow } from "./path-row.ts";
import { ruleRow } from "./rule-row.ts";

export interface FormActions extends PathRowActions {
	added(): void;
}

export interface RuleForm {
	parts: HTMLElement[];
	refresh(): void;
}

function pathCard(settings: Settings, actions: FormActions): HTMLElement {
	const help =
		"Each file gets a type from its path. Size, spread and missing tests look only at Production files. Add a path where the type is wrong for your code.";
	return h(
		"section",
		{ class: "card" },
		h("div", { class: "head" }, h("h2", {}, "File types"), h("p", {}, help)),
		settings.paths.length > 0 &&
			h("ul", { class: "paths" }, ...settings.paths.map((_, index) => pathRow(settings, index, actions))),
		h(
			"div",
			{ class: "foot" },
			button({ id: "add-path", click: actions.added }, icon("plus"), "Add a path"),
			h(
				"p",
				{},
				h("code", {}, "legacy/**"),
				" is a whole folder, ",
				h("code", {}, "**/*.gen.ts"),
				" is a name in any folder. The first match wins.",
			),
		),
	);
}

export function ruleForm(settings: Settings, actions: FormActions): RuleForm {
	const limit = h("p", { "aria-live": "polite" });
	const always = h(
		"section",
		{ class: "card" },
		h(
			"div",
			{ class: "head" },
			h("h2", {}, "Any one of these matches"),
			h("p", {}, "A diff that can’t be fully read counts too."),
		),
		h("ul", {}, ...RULE_BOOK.always.map((rule) => ruleRow(rule, settings, actions.changed))),
	);
	const adding = h(
		"section",
		{ class: "card adding" },
		h("div", { class: "head" }, h("h2", {}, "Points reach ", limitPicker(settings, actions.changed)), limit),
		h("ul", {}, ...RULE_BOOK.adding.map((rule) => ruleRow(rule, settings, actions.changed))),
	);
	return {
		parts: [
			h("div", { class: "either" }, always, h("span", { class: "or" }, "or"), adding),
			pathCard(settings, actions),
		],
		refresh() {
			limit.textContent = limitText(RULE_BOOK.adding, settings);
			for (const points of adding.querySelectorAll<HTMLElement>(".points"))
				points.classList.toggle("alone", Number(points.dataset.most) >= settings.threshold);
		},
	};
}
