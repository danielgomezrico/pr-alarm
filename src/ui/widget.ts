import type { Report } from "../core/report.ts";
import { button, h } from "./dom.ts";
import { filterButton, isPressed } from "./filter-button.ts";
import { icon } from "./icons.ts";
import { type PanelActions, panelOf } from "./panel.ts";
import { connect } from "./popover.ts";
import { STYLE } from "./style.ts";
import { countText, verdictText } from "./text.ts";

export interface WidgetActions extends Omit<PanelActions, "beforeFollowing"> {
	setProductionOnly?: (isOn: boolean) => void;
}

export interface Badge {
	readonly host: HTMLElement;
	showLoading(): void;
	show(report: Report, actions: WidgetActions): Promise<void>;
}

export class Widget implements Badge {
	readonly host = h("div", { "data-pr-alarm": true });
	private readonly body = h("div", { "aria-live": "polite" });

	constructor() {
		this.host.attachShadow({ mode: "open" }).append(h("style", {}, STYLE), this.body);
		this.showLoading();
	}

	showLoading(): void {
		this.body.replaceChildren(h("div", { class: "row" }, h("div", { class: "badge loading" }, "Reading the diff…")));
	}

	async show(report: Report, actions: WidgetActions): Promise<void> {
		const filter = filterButton(report, actions.setProductionOnly);
		const beforeFollowing = () => {
			if (filter && isPressed(filter)) filter.click();
		};
		const panel = await panelOf(report, { ...actions, beforeFollowing });
		const badge = button(
			{
				class: "badge",
				"data-verdict": report.verdict,
				"aria-expanded": "false",
				"aria-controls": "panel",
				click: () => panel.togglePopover(),
			},
			h("span", { class: "verdict" }, icon(report.verdict === "human" ? "eye" : "quiet"), verdictText(report)),
			h("span", { class: "count" }, countText(report)),
			h("span", { class: "chevron" }, icon("chevron")),
		);
		connect(panel, badge);
		this.body.replaceChildren(h("div", { class: "row" }, badge, filter), panel);
	}
}
