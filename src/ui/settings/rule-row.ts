import { mostPoints, type Rule } from "../../core/rule-book.ts";
import type { Settings } from "../../core/settings.ts";
import { h } from "../dom.ts";

const SIGNS: Record<string, { kind: string; sign: string }> = {
	"+": { kind: "add", sign: "+" },
	"-": { kind: "del", sign: "−" },
};

function exampleOf(text: string): HTMLElement {
	const row = SIGNS[text.charAt(0)];
	if (row) return h("code", { class: row.kind }, `${row.sign} ${text.slice(1)}`);
	return h(text.includes(" ") ? "small" : "code", {}, text);
}

function pointsText({ points, isLocked }: Rule): string {
	if (isLocked) return "Can’t be turned off";
	if (!points) return "";
	return points.least === points.most ? `+${points.most}` : `+${points.least} to ${points.most}`;
}

export function ruleRow(rule: Rule, settings: Settings, changed: () => void): HTMLElement {
	const { id, title, example, isLocked } = rule;
	const box = h("input", { type: "checkbox", id: `rule-${id}` });
	box.checked = isLocked || !settings.mutedAlarms.includes(id);
	box.disabled = isLocked;
	box.addEventListener("change", () => {
		const others = settings.mutedAlarms.filter((muted) => muted !== id);
		settings.mutedAlarms = box.checked ? others : [...others, id];
		changed();
	});
	return h(
		"li",
		{},
		h(
			"label",
			{ class: "rule" },
			box,
			h("span", { class: "what" }, h("span", { class: "title" }, title), exampleOf(example)),
			h("span", { class: "points", "data-most": String(mostPoints(rule)) }, pointsText(rule)),
		),
	);
}
