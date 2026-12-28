import { same } from "../../src/core/same.ts";
import { settingsFor } from "../../src/core/settings.ts";
import { ALARM_RULES, type AlarmRule } from "../../src/engine/alarms.ts";
import { UNMUTABLE } from "../../src/engine/analyze.ts";
import { globProblem } from "../../src/engine/classify.ts";
import { BUCKETS, type Bucket, type Settings } from "../../src/engine/types.ts";
import {
	onSettingsChanged,
	readSettings,
	writeSettings,
} from "../../src/platform/browser.ts";
import { h, ICONS, icon } from "../../src/ui/dom.ts";
import { BUCKET_COLORS, BUCKET_LABELS } from "../../src/ui/text.ts";

const MAX_LIMIT = 50;
const RULES: [id: string, rule: AlarmRule][] = Object.entries(ALARM_RULES);
const ALWAYS = RULES.filter(([, r]) => r.weight === "hard");
const ADDING = RULES.filter(([, r]) => r.weight !== "hard").sort(
	([, a], [, b]) => most(b) - most(a),
);

const app = document.getElementById("app") as HTMLElement;
const toast = document.getElementById("toast") as HTMLElement;
const repo = new URLSearchParams(location.search).get("repo") ?? "";
let all = await readSettings();
let scope = repo && all.repos[repo] ? repo : "";
let edits = 0;
let toastTimer = 0;

function most({ weight }: AlarmRule): number {
	if (weight === "hard") return 0;
	return typeof weight === "number" ? weight : weight[1];
}

function pointsText({ weight }: AlarmRule): string {
	if (weight === "hard") return "";
	return typeof weight === "number"
		? `+${weight}`
		: `+${weight[0]} to ${weight[1]}`;
}

function say(text: string, undo?: () => void): void {
	const hide = () => {
		if (toast.matches(":hover, :focus-within")) {
			toastTimer = window.setTimeout(hide, 1000);
			return;
		}
		toast.classList.remove("shown");
		toast.querySelector("button")?.remove();
	};
	clearTimeout(toastTimer);
	toast.replaceChildren(
		h("span", {}, text),
		undo ? h("button", { type: "button", click: undo }, "Undo") : "",
	);
	toast.classList.add("shown");
	toastTimer = window.setTimeout(hide, undo ? 8000 : 2500);
}

async function store(): Promise<void> {
	edits++;
	await writeSettings(all);
}

async function save(settings: Settings, removed?: string): Promise<void> {
	const before = structuredClone(all);
	const next = structuredClone({
		...settings,
		paths: settings.paths.filter((p) => p.glob),
	});
	if (scope) all.repos[scope] = next;
	else all.everywhere = next;
	await store();
	say(
		removed ?? (scope ? `Saved for ${scope}` : "Saved for every repository"),
		removed ? () => restore(before) : undefined,
	);
}

async function restore(before: typeof all): Promise<void> {
	all = before;
	render();
	await store();
	say("Restored");
}

async function useSharedRules(): Promise<void> {
	const before = structuredClone(all);
	delete all.repos[scope];
	render();
	document.getElementById("scope")?.focus();
	await store();
	say(`${scope} now uses the shared rules`, () => restore(before));
}

function scopePicker(): HTMLElement {
	const names = [
		...new Set([...Object.keys(all.repos), repo, scope].filter(Boolean)),
	].sort();
	const select = h(
		"select",
		{ id: "scope" },
		h("option", { value: "" }, "Every repository"),
		...names.map((n) => h("option", { value: n }, n)),
	);
	select.value = scope;
	select.addEventListener("change", () => {
		scope = select.value;
		render();
	});
	return h("label", { class: "scope" }, "Rules for", select);
}

function scopeNote(): HTMLElement {
	if (!scope)
		return h("p", {}, "Used by every repository without rules of its own.");
	if (!all.repos[scope])
		return h(
			"p",
			{},
			`${scope} uses the shared rules. Your first change here gives it its own copy.`,
		);
	return h(
		"p",
		{},
		`${scope} has its own rules. `,
		h(
			"button",
			{ class: "link", type: "button", click: useSharedRules },
			"Use the shared rules",
		),
	);
}

function example(text: string): HTMLElement {
	const sign = text[0] === "+" ? "add" : text[0] === "-" ? "del" : "";
	if (sign)
		return h(
			"code",
			{ class: sign },
			`${sign === "add" ? "+" : "−"} ${text.slice(1)}`,
		);
	return h(text.includes(" ") ? "small" : "code", {}, text);
}

function ruleRow(
	[id, rule]: [string, AlarmRule],
	settings: Settings,
	changed: () => void,
): HTMLElement {
	const locked = UNMUTABLE.has(id);
	const box = h("input", { type: "checkbox", id: `rule-${id}` });
	box.checked = locked || !settings.mutedAlarms.includes(id);
	box.disabled = locked;
	box.addEventListener("change", () => {
		const muted = new Set(settings.mutedAlarms);
		if (box.checked) muted.delete(id);
		else muted.add(id);
		settings.mutedAlarms = [...muted];
		changed();
	});
	return h(
		"li",
		{},
		h(
			"label",
			{ class: "rule" },
			box,
			h(
				"span",
				{ class: "what" },
				h("span", { class: "title" }, rule.title),
				example(rule.example),
			),
			h(
				"span",
				{ class: "points", "data-most": String(most(rule)) },
				locked ? "Can’t be turned off" : pointsText(rule),
			),
		),
	);
}

function limitText(settings: Settings): string {
	const on = ADDING.filter(([id]) => !settings.mutedAlarms.includes(id));
	const limit = settings.threshold;
	const sum = on.reduce((n, [, r]) => n + most(r), 0);
	if (sum < limit)
		return `The rules turned on add up to ${sum} at most, so points alone never reach ${limit}.`;
	const alone = on.filter(([, r]) => most(r) >= limit).length;
	if (!alone) return `Each rule counts once. No rule reaches ${limit} alone.`;
	return `Each rule counts once. The ${alone === 1 ? "highlighted one" : `${alone} highlighted ones`} can reach ${limit} alone.`;
}

function limitPicker(settings: Settings, changed: () => void): HTMLElement {
	const input = h("input", {
		type: "number",
		id: "limit",
		min: "1",
		max: String(MAX_LIMIT),
		value: String(settings.threshold),
		"aria-label": "Points that advise a human review",
	});
	const set = (value: number) => {
		settings.threshold = value;
		input.value = String(value);
		less.disabled = value <= 1;
		more.disabled = value >= MAX_LIMIT;
	};
	const nudge = (by: number) => () => {
		set(Math.min(MAX_LIMIT, Math.max(1, settings.threshold + by)));
		changed();
	};
	const less = h(
		"button",
		{ type: "button", "aria-label": "Lower the limit", click: nudge(-1) },
		icon(ICONS.minus),
	);
	const more = h(
		"button",
		{ type: "button", "aria-label": "Raise the limit", click: nudge(1) },
		icon(ICONS.plus),
	);
	input.addEventListener("change", () => {
		if (!input.reportValidity() || !input.value) return;
		set(Number(input.value));
		changed();
	});
	set(settings.threshold);
	return h("span", { class: "stepper" }, less, input, more);
}

function pathRow(
	settings: Settings,
	index: number,
	changed: () => void,
): HTMLElement {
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
	const bucket = h(
		"select",
		{ "aria-label": "Counts as" },
		...BUCKETS.map((b) => h("option", { value: b }, BUCKET_LABELS[b])),
	);
	bucket.value = rule.bucket;
	const swatch = h("span", { class: "swatch" }, bucket);
	const problem = h("p", { class: "problem", id: `path-problem-${index}` });
	const show = () => {
		swatch.style.setProperty("--c", BUCKET_COLORS[bucket.value as Bucket]);
		problem.textContent = globProblem(glob.value.trim());
	};
	const update = () => {
		const had = settings.paths[index]?.glob;
		settings.paths[index] = {
			glob: glob.value.trim(),
			bucket: bucket.value as Bucket,
		};
		show();
		if (had || settings.paths[index].glob) changed();
	};
	glob.addEventListener("change", update);
	bucket.addEventListener("change", update);
	const remove = h(
		"button",
		{ class: "icon", type: "button", "aria-label": "Remove this path" },
		icon(ICONS.cross),
	);
	remove.addEventListener("click", async () => {
		const [gone] = settings.paths.splice(index, 1);
		if (gone?.glob) await save(settings, `Removed ${gone.glob}`);
		render(settings);
		document.getElementById("add-path")?.focus();
	});
	show();
	return h(
		"li",
		{ class: "path" },
		glob,
		icon(ICONS.arrow),
		swatch,
		remove,
		problem,
	);
}

function render(
	settings: Settings = structuredClone(settingsFor(all, scope)),
): void {
	const focused = document.activeElement?.id;
	const note = h("div", { class: "note" });
	const limit = h("p", { "aria-live": "polite" });
	const refresh = () => {
		note.replaceChildren(scopeNote());
		limit.textContent = limitText(settings);
		for (const el of app.querySelectorAll<HTMLElement>(".adding .points"))
			el.classList.toggle(
				"alone",
				Number(el.dataset.most) >= settings.threshold,
			);
	};
	const changed = () => {
		const saved = save(settings);
		refresh();
		return saved;
	};

	const add = h(
		"button",
		{ type: "button", id: "add-path" },
		icon(ICONS.plus),
		"Add a path",
	);
	add.addEventListener("click", () => {
		settings.paths.push({ glob: "", bucket: "production" });
		render(settings);
		const row = [...app.querySelectorAll(".path")].at(-1);
		row?.classList.add("new");
		row?.querySelector("input")?.focus();
	});

	app.replaceChildren(
		h(
			"header",
			{},
			h("span", { class: "name" }, "PR Alarm settings"),
			scopePicker(),
		),
		h(
			"h1",
			{},
			h("span", { class: "badge" }, icon(ICONS.eye), "Human review advised"),
			" when",
		),
		note,
		h(
			"div",
			{ class: "either" },
			h(
				"section",
				{ class: "card" },
				h(
					"div",
					{ class: "head" },
					h("h2", {}, "Any one of these matches"),
					h("p", {}, "A diff that can’t be fully read counts too."),
				),
				h("ul", {}, ...ALWAYS.map((r) => ruleRow(r, settings, changed))),
			),
			h("span", { class: "or" }, "or"),
			h(
				"section",
				{ class: "card adding" },
				h(
					"div",
					{ class: "head" },
					h("h2", {}, "Points reach ", limitPicker(settings, changed)),
					limit,
				),
				h("ul", {}, ...ADDING.map((r) => ruleRow(r, settings, changed))),
			),
		),
		h(
			"section",
			{ class: "card" },
			h(
				"div",
				{ class: "head" },
				h("h2", {}, "File types"),
				h(
					"p",
					{},
					"Each file gets a type from its path. Size, spread and missing tests look only at Production files. Add a path where the type is wrong for your code.",
				),
			),
			settings.paths.length > 0 &&
				h(
					"ul",
					{ class: "paths" },
					...settings.paths.map((_, i) => pathRow(settings, i, changed)),
				),
			h(
				"div",
				{ class: "foot" },
				add,
				h(
					"p",
					{},
					h("code", {}, "legacy/**"),
					" is a whole folder, ",
					h("code", {}, "**/*.gen.ts"),
					" is a name in any folder. The first match wins.",
				),
			),
		),
	);
	refresh();
	if (focused) document.getElementById(focused)?.focus();
}

render();

onSettingsChanged(async () => {
	const seen = edits;
	const stored = await readSettings();
	if (seen !== edits || same(stored, all)) return;
	all = stored;
	// Undo would bring back the state from before the other tab's change.
	toast.querySelector("button")?.remove();
	render();
});
