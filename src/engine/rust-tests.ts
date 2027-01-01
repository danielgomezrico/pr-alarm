import { rowAt } from "./pieces.ts";
import type { Hunk } from "./types.ts";

const TEST_ATTRIBUTE = /^\s*#\[cfg\(test\)\]/;
const MODULE = /^\s*(pub\s+)?mod\s/;
const TESTS_MODULE = /\bmod\s+tests?\b/;

export function rustTestRows({ section, lines }: Hunk): boolean[] {
	let isInside = TESTS_MODULE.test(section);
	const rows = lines.map(({ text }) => text);
	return rows.map((text, at) => {
		if (isInside) {
			isInside = !text.startsWith("}");
			return true;
		}
		if (TEST_ATTRIBUTE.test(text)) return MODULE.test(rowAt(rows, at + 1));
		const isTests = at === 0 ? TESTS_MODULE.test(text) : TEST_ATTRIBUTE.test(rowAt(rows, at - 1));
		if (!isTests || !MODULE.test(text)) return false;
		isInside = !text.trim().endsWith(";");
		return true;
	});
}
