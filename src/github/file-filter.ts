import type { Report } from "../engine/types.ts";
import { type Layout, pathDigest } from "./layout.ts";

const STYLE_ID = "pr-alarm-filter";

/** Files the filter hides. Files the report does not know stay visible. */
export const hiddenPaths = (report: Report): string[] =>
	report.files.filter((f) => f.bucket !== "production").map((f) => f.path);

/** Hides with a stylesheet, so GitHub can re-render its list without undoing the filter. */
export async function showProductionOnly(
	doc: Document,
	layout: Layout,
	report: Report,
): Promise<void> {
	const selectors = await Promise.all(
		hiddenPaths(report).map(async (p) =>
			layout.fileSelectors(p, await pathDigest(p)),
		),
	);
	showAllFiles(doc);
	const style = doc.createElement("style");
	style.id = STYLE_ID;
	// One rule per selector: an odd path can then break only its own rule.
	style.textContent = selectors
		.flat()
		.map((s) => `${s}{display:none!important}`)
		.join("\n");
	doc.head.append(style);
}

export const showAllFiles = (doc: Document) =>
	doc.getElementById(STYLE_ID)?.remove();
