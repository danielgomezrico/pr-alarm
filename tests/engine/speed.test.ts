import { expect, it } from "vitest";
import { analyze } from "../../src/engine/analyze.ts";
import { added, fileDiff } from "../support/mothers/diffs.ts";

// Loose on purpose: it catches quadratic behaviour, not a slow machine.
it("stays linear on big diffs and very long lines", () => {
	const wide = `+const s = "${"SELECT a ".repeat(40_000)}";`;
	const diff =
		Array.from({ length: 60 }, (_, i) => fileDiff(`src/f${i}.ts`, added(500, `const v${i}_`))).join("") +
		fileDiff("src/wide.ts", [wide]);
	expect(diff.length).toBeGreaterThan(1_000_000);
	const t = performance.now();
	expect(analyze(diff).problem).toBeNull();
	expect(performance.now() - t).toBeLessThan(1000);
});
