import type { Settings } from "../../core/settings.ts";
import { button, h } from "../dom.ts";
import { icon } from "../icons.ts";

const LEAST = 1;
const MOST = 50;

export function limitPicker(settings: Settings, changed: () => void): HTMLElement {
	const input = h("input", {
		type: "number",
		id: "limit",
		min: String(LEAST),
		max: String(MOST),
		"aria-label": "Points that advise a human review",
	});
	const show = (value: number) => {
		settings.threshold = value;
		input.value = String(value);
		less.disabled = value <= LEAST;
		more.disabled = value >= MOST;
	};
	const nudge = (by: number) => () => {
		show(Math.min(MOST, Math.max(LEAST, settings.threshold + by)));
		changed();
	};
	const less = button({ "aria-label": "Lower the limit", click: nudge(-1) }, icon("minus"));
	const more = button({ "aria-label": "Raise the limit", click: nudge(1) }, icon("plus"));
	input.addEventListener("change", () => {
		if (!input.reportValidity() || !input.value) return;
		show(Number(input.value));
		changed();
	});
	show(settings.threshold);
	return h("span", { class: "stepper" }, less, input, more);
}
