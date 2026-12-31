import { type Alarm, type Evidence, linesByBucket, type Report } from "../core/report.ts";
import { BUCKET_COLORS, BUCKET_LABELS } from "./buckets.ts";
import { button, h } from "./dom.ts";
import { fmt, headline, noiseText, plural, scoreText } from "./text.ts";

export interface PanelActions {
	retry(): void;
	openSettings(): void;
	addressOf(evidence: Evidence): Promise<string>;
	beforeFollowing(): void;
}

function barOf(report: Report): HTMLElement {
	const parts = linesByBucket(report).map(([bucket, lines], index) => {
		const part = h("i");
		part.style.cssText = `flex:${lines} 1 0;--c:${BUCKET_COLORS[bucket]};--i:${index}`;
		return part;
	});
	return h("div", { class: "bar", "aria-hidden": "true" }, ...parts);
}

function legendOf(report: Report): HTMLElement {
	const items = linesByBucket(report).map(([bucket, lines]) => {
		const item = h("li", { class: bucket === "production" && "main" }, `${BUCKET_LABELS[bucket]} ${fmt(lines)}`);
		item.style.setProperty("--c", BUCKET_COLORS[bucket]);
		return item;
	});
	return h("ul", { class: "legend" }, ...items);
}

const evidenceText = ({ path, line, detail }: Evidence) =>
	[path, line && `:${line}`, detail && ` (${detail})`].filter(Boolean).join("");

async function alarmItem(
	{ title, weight, evidence, matches }: Alarm,
	{ addressOf, beforeFollowing }: PanelActions,
): Promise<HTMLElement> {
	const links = await Promise.all(
		evidence.map(async (one) =>
			h("a", { class: "where", href: await addressOf(one), click: beforeFollowing }, evidenceText(one)),
		),
	);
	const rest = matches - evidence.length;
	const points = weight === "hard" ? "always" : plural(weight, "point");
	return h(
		"li",
		{},
		h("div", { class: "title" }, h("span", {}, title), h("span", { class: "points" }, points)),
		...links,
		evidence.length > 0 && rest > 0 && h("span", { class: "more" }, `and ${fmt(rest)} more`),
	);
}

async function reasonsOf({ alarms, verdict, problem }: Report, actions: PanelActions): Promise<HTMLElement[]> {
	if (!alarms.length) return problem ? [] : [h("p", {}, "No rule matched. That is not proof the change is correct.")];
	const items = await Promise.all(alarms.map((alarm) => alarmItem(alarm, actions)));
	const title = verdict === "human" ? "Why a human should look" : "Worth knowing";
	return [h("h3", {}, title), h("ul", { class: "alarms" }, ...items)];
}

const summaryOf = (report: Report): HTMLElement[] =>
	report.problem
		? [h("p", {}, `${report.problem}. A human should review this until it can be read.`)]
		: [h("p", {}, noiseText(report)), barOf(report), legendOf(report)];

export async function panelOf(report: Report, actions: PanelActions): Promise<HTMLElement> {
	return h(
		"section",
		{ class: "panel", id: "panel", popover: "auto", "aria-label": "PR Alarm details" },
		h("h2", {}, headline(report)),
		...summaryOf(report),
		...(await reasonsOf(report, actions)),
		h(
			"footer",
			{},
			h("span", {}, scoreText(report)),
			h(
				"span",
				{ class: "row" },
				report.problem !== null && button({ class: "plain", click: actions.retry }, "Try again"),
				button({ class: "plain", click: actions.openSettings }, "Change rules"),
			),
		),
	);
}
