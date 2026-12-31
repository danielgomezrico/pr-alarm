import type { Hunk } from "./types.ts";

const TEST_ATTRIBUTE = /^\s*#\[cfg\(test\)\]/;
const MODULE = /^\s*(pub\s+)?mod\s/;

export function rustTestRows({ section, lines }: Hunk): boolean[] {
	let isInside = /\bmod\s+tests?\b/.test(section);
	return lines.map(({ text }, at) => {
		if (isInside) {
			isInside = !text.startsWith("}");
			return true;
		}
		if (TEST_ATTRIBUTE.test(text)) return MODULE.test(lines[at + 1]?.text ?? "");
		const isMarked = at === 0 || TEST_ATTRIBUTE.test(lines[at - 1]?.text ?? "");
		if (!isMarked || !MODULE.test(text)) return false;
		isInside = !text.trim().endsWith(";");
		return true;
	});
}
