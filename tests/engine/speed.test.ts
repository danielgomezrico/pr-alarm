import { expect, it } from "vitest";
import { analyze } from "../../src/engine/analyze.ts";
import { added, fileDiff } from "../support/mothers/diffs.ts";

const MOST_CPU_MS = 1000;

function subject(diff: string) {
	const before = process.threadCpuUsage();
	const { problem } = analyze(diff);
	const { user, system } = process.threadCpuUsage(before);
	return { problem, cpuMs: (user + system) / 1000 };
}

it("stays linear on big diffs and very long lines", () => {
	const wide = `+const s = "${"SELECT a ".repeat(40_000)}";`;
	const diff =
		Array.from({ length: 60 }, (_, i) => fileDiff(`src/f${i}.ts`, added(500, `const v${i}_`))).join("") +
		fileDiff("src/wide.ts", [wide]);
	expect(diff.length).toBeGreaterThan(1_000_000);
	const { problem, cpuMs } = subject(diff);
	expect(problem).toBeNull();
	expect(cpuMs).toBeLessThan(MOST_CPU_MS);
});
