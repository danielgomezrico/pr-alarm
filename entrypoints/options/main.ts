import { settingsFor } from "../../src/core/settings.ts";
import { ALARM_TITLES } from "../../src/engine/alarms.ts";
import { UNMUTABLE } from "../../src/engine/analyze.ts";
import { BUCKETS, type Bucket, type Settings } from "../../src/engine/types.ts";
import { readSettings, writeSettings } from "../../src/platform/browser.ts";
import { h } from "../../src/ui/dom.ts";
import { BUCKET_LABELS } from "../../src/ui/text.ts";

const app = document.getElementById("app") as HTMLElement;
const repo = new URLSearchParams(location.search).get("repo") ?? "";
const status = h("p", { class: "status", role: "status" });
const all = await readSettings();
let scope = repo && all.repos[repo] ? repo : "";

async function save(next: Settings): Promise<void> {
	if (scope) all.repos[scope] = next;
	else all.everywhere = next;
	await writeSettings(all);
	status.textContent = scope
		? `Saved for ${scope}`
		: "Saved for every repository";
}

function scopePicker(): HTMLElement {
	const names = [
		...new Set([...Object.keys(all.repos), ...(repo ? [repo] : [])]),
	].sort();
	const select = h(
		"select",
		{},
		h("option", { value: "" }, "Every repository"),
		...names.map((n) => h("option", { value: n }, n)),
	);
	select.value = scope;
	select.addEventListener("change", () => {
		scope = select.value;
		status.textContent = "";
		render();
	});
	return h("label", {}, "Rules for ", select);
}

function pathRow(settings: Settings, index: number): HTMLElement {
	const rule = settings.paths[index] ?? { glob: "", bucket: "production" };
	const glob = h("input", {
		type: "text",
		value: rule.glob,
		placeholder: "legacy/**",
		"aria-label": "Path pattern",
		spellcheck: "false",
	});
	const bucket = h(
		"select",
		{ "aria-label": "Counts as" },
		...BUCKETS.map((b) => h("option", { value: b }, BUCKET_LABELS[b])),
	);
	bucket.value = rule.bucket;
	const store = () => {
		const paths = settings.paths.slice();
		paths[index] = { glob: glob.value.trim(), bucket: bucket.value as Bucket };
		settings.paths = paths;
		save({ ...settings, paths: paths.filter((p) => p.glob) });
	};
	glob.addEventListener("change", store);
	bucket.addEventListener("change", store);
	const remove = h("button", { type: "button" }, "Remove");
	remove.addEventListener("click", async () => {
		settings.paths = settings.paths.filter((_, i) => i !== index);
		await save({ ...settings, paths: settings.paths.filter((p) => p.glob) });
		render(settings);
	});
	return h("div", { class: "path" }, glob, bucket, remove);
}

function render(current?: Settings): void {
	const settings = current ?? structuredClone(settingsFor(all, scope));

	const threshold = h("input", {
		type: "number",
		min: "1",
		max: "50",
		value: String(settings.threshold),
	});
	threshold.addEventListener("change", () => {
		if (!threshold.reportValidity() || !threshold.value) return;
		settings.threshold = Math.round(Number(threshold.value));
		save(settings);
	});

	const add = h("button", { type: "button" }, "Add a path");
	add.addEventListener("click", () => {
		settings.paths = [...settings.paths, { glob: "", bucket: "production" }];
		render(settings);
		[...app.querySelectorAll<HTMLInputElement>(".path input")].at(-1)?.focus();
	});

	const checks = Object.entries(ALARM_TITLES).map(([id, title]) => {
		const box = h("input", { type: "checkbox" });
		box.checked = UNMUTABLE.has(id) || !settings.mutedAlarms.includes(id);
		box.disabled = UNMUTABLE.has(id);
		box.addEventListener("change", () => {
			const muted = new Set(settings.mutedAlarms);
			if (box.checked) muted.delete(id);
			else muted.add(id);
			settings.mutedAlarms = [...muted];
			save(settings);
		});
		return h(
			"label",
			{},
			box,
			UNMUTABLE.has(id) ? `${title} (always on)` : title,
		);
	});

	const reset = h(
		"button",
		{ type: "button" },
		`Use the shared rules for ${scope}`,
	);
	reset.addEventListener("click", async () => {
		const name = scope;
		delete all.repos[name];
		await writeSettings(all);
		scope = "";
		render();
		status.textContent = `${name} now uses the shared rules`;
	});

	app.replaceChildren(
		h("h1", {}, "PR Alarm rules"),
		scopePicker(),
		h("h2", {}, "Points before a human review is advised"),
		h(
			"p",
			{},
			"Size, missing tests and similar signals add points. Lower means more alarms.",
		),
		h("label", {}, threshold),
		h("h2", {}, "Paths that count as something else"),
		h(
			"p",
			{},
			"The first match wins. ** covers any folders and * covers part of a name.",
		),
		...settings.paths.map((_, i) => pathRow(settings, i)),
		add,
		h("h2", {}, "Alarms"),
		h("p", {}, "An alarm you switch off never asks for a review."),
		h("div", { class: "checks" }, ...checks),
		scope && all.repos[scope] ? h("p", { class: "status" }, reset) : "",
		status,
	);
}

render();
