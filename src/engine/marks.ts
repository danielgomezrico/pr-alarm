import type { DiffFile } from "./types.ts";

const GENERATED_MARKER =
	/@generated\b|<auto-?generated|generated\b.*\bdo not (hand-?)?(edit|modify)\b|\bdo not (hand-?)?(edit|modify)\b.*\bgenerated\b|\bfile (is |was )?(auto(matically)?[- ]?)?generated (by|from|as)\b/i;

export function hasGeneratedMarker(file: DiffFile): boolean {
	const first = file.hunks[0]?.lines;
	if (!first) return false;
	for (const l of first) {
		if (l.kind === "del") continue;
		if (l.line > 10) return false;
		if (GENERATED_MARKER.test(l.text)) return true;
	}
	return false;
}

const SUBMODULE_ROW = /^Subproject commit [0-9a-f]{40}/;

export function isSubmodule(file: DiffFile): boolean {
	const rows = file.hunks[0]?.lines ?? [];
	return rows.length > 0 && rows.length <= 2 && rows.every((l) => SUBMODULE_ROW.test(l.text));
}
