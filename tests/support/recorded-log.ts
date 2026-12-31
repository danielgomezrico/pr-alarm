import { afterEach, beforeEach } from "vitest";
import { type Line, setUpLog } from "../../src/log/log.ts";

export function recordLog(): Line[] {
	const lines: Line[] = [];
	let before: ReturnType<typeof setUpLog>;
	beforeEach(() => {
		lines.length = 0;
		before = setUpLog({ level: "d", outputs: [(line) => lines.push(line)] });
	});
	afterEach(() => {
		setUpLog(before);
	});
	return lines;
}
