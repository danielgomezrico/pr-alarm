type Child = Node | string | null | false;
type Props = Record<string, string | boolean | EventListener | undefined>;

export function h<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	props: Props = {},
	...children: Child[]
): HTMLElementTagNameMap[K] {
	const el = document.createElement(tag);
	for (const [k, v] of Object.entries(props)) {
		if (typeof v === "function") el.addEventListener(k, v);
		else if (v === true) el.setAttribute(k, "");
		else if (typeof v === "string") el.setAttribute(k, v);
	}
	for (const c of children) if (c) el.append(c);
	return el;
}

export function icon(path: string): SVGSVGElement {
	const ns = "http://www.w3.org/2000/svg";
	const svg = document.createElementNS(ns, "svg");
	svg.setAttribute("viewBox", "0 0 16 16");
	svg.setAttribute("width", "16");
	svg.setAttribute("height", "16");
	svg.setAttribute("aria-hidden", "true");
	const p = document.createElementNS(ns, "path");
	p.setAttribute("d", path);
	svg.append(p);
	return svg;
}

export const ICONS = {
	eye: "M8 3.25c3.2 0 5.6 2.1 6.7 4.75C13.6 10.65 11.2 12.75 8 12.75S2.4 10.65 1.3 8C2.4 5.35 4.8 3.25 8 3.25Zm0 1.5C5.6 4.75 3.8 6.2 2.95 8 3.8 9.8 5.6 11.25 8 11.25S12.2 9.8 13.05 8C12.2 6.2 10.4 4.75 8 4.75ZM8 6a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z",
	quiet: "M3 7.25h10a.75.75 0 0 1 0 1.5H3a.75.75 0 0 1 0-1.5Z",
	chevron:
		"M4.2 6.2a.75.75 0 0 1 1.06 0L8 8.94l2.74-2.74a.75.75 0 1 1 1.06 1.06l-3.27 3.27a.75.75 0 0 1-1.06 0L4.2 7.26a.75.75 0 0 1 0-1.06Z",
};
