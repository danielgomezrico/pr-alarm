import type { PullRequest } from "../core/pull-request.ts";
import {
	type Alarm,
	BUCKETS,
	type Bucket,
	type Report,
} from "../engine/types.ts";
import { lineUrl } from "../github/layout.ts";
import { h, ICONS, icon } from "./dom.ts";
import { STYLE } from "./style.ts";
import {
	BUCKET_COLORS,
	BUCKET_LABELS,
	countText,
	fmt,
	headline,
	noiseText,
	plural,
	total,
	verdictText,
} from "./text.ts";

export interface WidgetActions {
	retry(): void;
	openSettings(): void;
	/** Absent when the page shows no files to filter. */
	setProductionOnly?: (on: boolean) => void;
}

/** The badge under the pull request title, and its details panel. */
export class Widget {
	readonly host = h("div", { "data-pr-alarm": true });
	private readonly root = this.host.attachShadow({ mode: "open" });
	private readonly body = h("div", { "aria-live": "polite" });
	private filterButton: HTMLButtonElement | null = null;

	constructor() {
		this.root.append(h("style", {}, STYLE), this.body);
		this.showLoading();
	}

	showLoading(): void {
		this.body.replaceChildren(
			h(
				"div",
				{ class: "row" },
				h("div", { class: "badge loading" }, "Reading the diff…"),
			),
		);
	}

	async show(
		pr: PullRequest,
		report: Report,
		actions: WidgetActions,
	): Promise<void> {
		const panel = await this.panel(pr, report, actions);
		const badge = h(
			"button",
			{
				class: "badge",
				type: "button",
				"data-verdict": report.verdict,
				"aria-expanded": "false",
				"aria-controls": "panel",
				click: () => panel.togglePopover(),
			},
			h(
				"span",
				{ class: "verdict" },
				icon(report.verdict === "human" ? ICONS.eye : ICONS.quiet),
				verdictText(report),
			),
			h("span", { class: "count" }, countText(report)),
			h("span", { class: "chevron" }, icon(ICONS.chevron)),
		);
		// GitHub sometimes cancels Escape, and then the browser leaves the panel open.
		const onKey = (e: KeyboardEvent) => {
			if (!panel.isConnected) removeEventListener("keydown", onKey, true);
			else if (e.key === "Escape") panel.hidePopover();
		};
		panel.addEventListener("beforetoggle", (e) => {
			const open = (e as ToggleEvent).newState === "open";
			badge.setAttribute("aria-expanded", String(open));
			if (!open) {
				removeEventListener("keydown", onKey, true);
				return;
			}
			addEventListener("keydown", onKey, true);
			const at = badge.getBoundingClientRect();
			const width = Math.min(480, innerWidth - 32);
			panel.style.top = `${at.bottom + scrollY + 6}px`;
			panel.style.left = `${Math.max(16, Math.min(at.left, innerWidth - width - 16)) + scrollX}px`;
		});
		this.filterButton = this.filter(report, actions);
		this.body.replaceChildren(
			h("div", { class: "row" }, badge, this.filterButton),
			panel,
		);
	}

	private filter(
		report: Report,
		actions: WidgetActions,
	): HTMLButtonElement | null {
		const { setProductionOnly } = actions;
		const shown = report.files.filter((f) => f.bucket === "production").length;
		const all = report.files.length;
		if (!setProductionOnly || report.problem || !shown || shown === all)
			return null;
		const button = h(
			"button",
			{ class: "toggle", type: "button", "aria-pressed": "false" },
			"Show production files only",
		);
		button.addEventListener("click", () => {
			const on = button.getAttribute("aria-pressed") !== "true";
			button.setAttribute("aria-pressed", String(on));
			button.textContent = on
				? `Showing ${fmt(shown)} of ${plural(all, "file")}`
				: "Show production files only";
			setProductionOnly(on);
		});
		return button;
	}

	private async panel(
		pr: PullRequest,
		r: Report,
		actions: WidgetActions,
	): Promise<HTMLElement> {
		const alarms = await Promise.all(r.alarms.map((a) => this.alarm(pr, a)));
		const hard = r.alarms.filter((a) => a.weight === "hard").length;
		const panel = h(
			"section",
			{
				class: "panel",
				id: "panel",
				popover: "auto",
				"aria-label": "PR Alarm details",
			},
			h("h2", {}, headline(r)),
			r.problem
				? h(
						"p",
						{},
						`${r.problem}. A human should review this until it can be read.`,
					)
				: h("p", {}, noiseText(r)),
			!r.problem && this.bar(r),
			!r.problem && this.legend(r),
			alarms.length > 0 &&
				h(
					"h3",
					{},
					r.verdict === "human" ? "Why a human should look" : "Worth knowing",
				),
			alarms.length > 0 && h("ul", { class: "alarms" }, ...alarms),
			!r.problem &&
				!alarms.length &&
				h("p", {}, "No rule matched. That is not proof the change is correct."),
			h(
				"footer",
				{},
				h(
					"span",
					{},
					r.problem
						? ""
						: hard
							? `${plural(hard, "rule")} here always ${hard === 1 ? "advises" : "advise"} a human review.`
							: `${plural(r.score, "point")}. A human review is advised from ${fmt(r.threshold)}.`,
				),
				h(
					"span",
					{ class: "row" },
					r.problem !== null &&
						h(
							"button",
							{ class: "plain", type: "button", click: actions.retry },
							"Try again",
						),
					h(
						"button",
						{ class: "plain", type: "button", click: actions.openSettings },
						"Change rules",
					),
				),
			),
		);
		return panel;
	}

	private bar(r: Report): HTMLElement {
		const bar = h("div", { class: "bar", "aria-hidden": "true" });
		present(r).forEach(([b, n], i) => {
			const seg = h("i");
			seg.style.cssText = `flex:${n} 1 0;--c:${BUCKET_COLORS[b]};--i:${i}`;
			bar.append(seg);
		});
		return bar;
	}

	private legend(r: Report): HTMLElement {
		return h(
			"ul",
			{ class: "legend" },
			...present(r).map(([b, n]) => {
				const li = h(
					"li",
					{ class: b === "production" ? "main" : "" },
					`${BUCKET_LABELS[b]} ${fmt(n)}`,
				);
				li.style.setProperty("--c", BUCKET_COLORS[b]);
				return li;
			}),
		);
	}

	private async alarm(pr: PullRequest, a: Alarm): Promise<HTMLElement> {
		const links = await Promise.all(
			a.evidence.map(async (e) =>
				h(
					"a",
					{
						class: "where",
						href: await lineUrl(pr, e),
						// A link into a hidden file would go nowhere.
						click: () => {
							if (this.filterButton?.getAttribute("aria-pressed") === "true")
								this.filterButton.click();
						},
					},
					`${e.path}${e.line ? `:${e.line}` : ""}${e.detail ? ` (${e.detail})` : ""}`,
				),
			),
		);
		const rest = a.matches - a.evidence.length;
		return h(
			"li",
			{},
			h(
				"div",
				{ class: "title" },
				h("span", {}, a.title),
				h(
					"span",
					{ class: "points" },
					a.weight === "hard" ? "always" : plural(a.weight, "point"),
				),
			),
			...links,
			a.evidence.length > 0 &&
				rest > 0 &&
				h("span", { class: "more" }, `and ${fmt(rest)} more`),
		);
	}
}

const present = (r: Report) =>
	BUCKETS.map((b): [Bucket, number] => [b, total(r.buckets[b])]).filter(
		([, n]) => n > 0,
	);
