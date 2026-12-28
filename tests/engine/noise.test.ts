import { describe, expect, it } from "vitest";
import { analyze } from "../../src/engine/analyze.ts";
import { fileDiff } from "./diff-builder.ts";

const run = (...parts: string[]) => analyze(parts.join(""));

describe("production noise", () => {
	it("drops blank and re-indented lines", () => {
		const r = run(
			fileDiff("src/a.ts", ["-  foo(bar);", "+    foo(bar);", "+"]),
		);
		expect(r.effective).toEqual({ added: 0, deleted: 0 });
		expect(r.noise.whitespace).toBe(3);
	});

	it("drops a call re-wrapped over several lines", () => {
		const r = run(
			fileDiff("src/a.ts", [
				"-foo(alpha, beta);",
				"+foo(",
				"+  alpha,",
				"+  beta);",
			]),
		);
		expect(r.effective).toEqual({ added: 0, deleted: 0 });
	});

	it("keeps indentation changes where indentation is syntax", () => {
		const r = run(
			fileDiff("src/a.py", ["-    charge(user)", "+        charge(user)"]),
		);
		expect(r.effective).toEqual({ added: 1, deleted: 1 });
	});

	it("keeps whitespace changes inside string literals", () => {
		const r = run(fileDiff("src/a.ts", ['-x = "a b";', '+x = "ab";']));
		expect(r.effective).toEqual({ added: 1, deleted: 1 });
	});

	it("drops comment lines and block comments", () => {
		const r = run(
			fileDiff("src/a.ts", [
				"+// note",
				"+/**",
				"+ * details",
				"+ */",
				"+run();",
			]),
		);
		expect(r.effective).toEqual({ added: 1, deleted: 0 });
		expect(r.noise.comment).toBe(4);
	});

	it("keeps code that only looks like a comment", () => {
		const r = run(
			fileDiff("src/a.c", ["+*ptr = 5;", "+#include <x.h>"]),
			fileDiff("src/a.ts", ["+/* tag */ run();"]),
		);
		expect(r.effective.added).toBe(3);
	});

	it("keeps comments that change tool behaviour", () => {
		const r = run(
			fileDiff("src/a.ts", ["+// @ts-ignore", "+// eslint-disable-next-line"]),
		);
		expect(r.effective.added).toBe(2);
	});

	it("drops a block moved between files but not trivial matches", () => {
		const body = [
			"function total(items) {",
			"  return items.reduce(sum, 0);",
			"}",
		];
		const r = run(
			fileDiff(
				"src/a.ts",
				body.map((l) => `-${l}`),
			),
			fileDiff(
				"src/b.ts",
				body.map((l) => `+${l}`),
			),
			fileDiff("src/c.ts", ["-}"]),
			fileDiff("src/d.ts", ["+}"]),
		);
		expect(r.noise.moved).toBe(6);
		expect(r.effective).toEqual({ added: 1, deleted: 1 });
	});

	it("does not call code moved when it lands in a test", () => {
		const r = run(
			fileDiff("src/a.ts", ["-assertOwner(user, invoice.accountId);"]),
			fileDiff("src/a.test.ts", ["+assertOwner(user, invoice.accountId);"]),
		);
		expect(r.effective.deleted).toBe(1);
	});

	it("counts Rust inline tests as tests", () => {
		const r = run(
			fileDiff("src/lib.rs", [
				"+fn real() {}",
				"+#[cfg(test)]",
				"+mod tests {",
				"+    fn t() {}",
				"+}",
				"+fn after() {}",
			]),
			fileDiff("src/b.rs", ["+    fn t2() {}"], { section: "mod tests {" }),
		);
		expect(r.effective.added).toBe(2);
		expect(r.buckets.tests.added).toBe(5);
	});
});
