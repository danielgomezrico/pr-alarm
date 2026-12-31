import type { Bucket } from "../../core/report.ts";
import { RULE_BOOK } from "../../core/rule-book.ts";
import type { Settings } from "../../core/settings.ts";
import { BUCKET_COLORS, BUCKET_LABELS } from "../buckets.ts";
import { button, h } from "../dom.ts";
import { icon } from "../icons.ts";

export interface PathRowActions {
	changed(): void;
	removed(index: number): void;
}

function bucketPicker(chosen: Bucket): HTMLSelectElement {
	const select = h(
		"select",
		{ "aria-label": "Counts as" },
		...RULE_BOOK.buckets.map((bucket) => h("option", { value: bucket }, BUCKET_LABELS[bucket])),
	);
	select.value = chosen;
	return select;
}

export function pathRow(settings: Settings, index: number, { changed, removed }: PathRowActions): HTMLElement {
	const rule = settings.paths[index] ?? { glob: "", bucket: "production" };
	const glob = h("input", {
		type: "text",
		value: rule.glob,
		placeholder: "legacy/**",
		"aria-label": "Path pattern",
		"aria-describedby": `path-problem-${index}`,
		spellcheck: "false",
		autocomplete: "off",
	});
	const picker = bucketPicker(rule.bucket);
	const swatch = h("span", { class: "swatch" }, picker);
	const problem = h("p", { class: "problem", id: `path-problem-${index}` });
	const read = () => ({ glob: glob.value.trim(), bucket: picker.value as Bucket });
	const show = () => {
		const now = read();
		swatch.style.setProperty("--c", BUCKET_COLORS[now.bucket]);
		problem.textContent = RULE_BOOK.patternProblem(now.glob);
	};
	const update = () => {
		const before = settings.paths[index]?.glob;
		const now = read();
		settings.paths[index] = now;
		show();
		if (before || now.glob) changed();
	};
	glob.addEventListener("change", update);
	picker.addEventListener("change", update);
	const remove = button(
		{ class: "icon", "aria-label": "Remove this path", click: () => removed(index) },
		icon("cross"),
	);
	show();
	return h("li", { class: "path" }, glob, icon("arrow"), swatch, remove, problem);
}
