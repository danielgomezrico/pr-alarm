import type { Report } from "../core/report.ts";
import { button } from "./dom.ts";
import { fmt, plural } from "./text.ts";

const OFF = "Show production files only";

export const isPressed = (toggle: HTMLButtonElement) => toggle.getAttribute("aria-pressed") === "true";

export function filterButton(
	{ files, problem }: Report,
	setProductionOnly: ((isOn: boolean) => void) | undefined,
): HTMLButtonElement | null {
	const shown = files.filter(({ bucket }) => bucket === "production").length;
	if (!setProductionOnly || problem || !shown || shown === files.length) return null;
	const toggle = button({ class: "toggle", "aria-pressed": "false" }, OFF);
	toggle.addEventListener("click", () => {
		const isOn = !isPressed(toggle);
		toggle.setAttribute("aria-pressed", String(isOn));
		toggle.textContent = isOn ? `Showing ${fmt(shown)} of ${plural(files.length, "file")}` : OFF;
		setProductionOnly(isOn);
	});
	return toggle;
}
