import type { Hunk } from "./types.ts";

const TEST_ATTRIBUTE = /^\s*#\[cfg\(test\)\]/;
const MODULE = /^\s*(pub\s+)?mod\s/;
const TESTS_MODULE = /\bmod\s+tests?\b/;

export function rustTestRows({ section, lines }: Hunk): boolean[] {
	let isInside = TESTS_MODULE.test(section);
	return lines.map(({ text }, at) => {
		if (isInside) {
			isInside = !text.startsWith("}");
			return true;
		}
		if (TEST_ATTRIBUTE.test(text)) return MODULE.test(lines[at + 1]?.text ?? "");
		const isTests = at === 0 ? TESTS_MODULE.test(text) : TEST_ATTRIBUTE.test(lines[at - 1]?.text ?? "");
		if (!isTests || !MODULE.test(text)) return false;
		isInside = !text.trim().endsWith(";");
		return true;
	});
}
