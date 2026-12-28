import { describe, expect, it } from "vitest";
import { same } from "../../src/core/same.ts";

describe("same", () => {
	it.each([
		[
			{ a: 1, b: [{ c: null, d: "x" }] },
			{ b: [{ d: "x", c: null }], a: 1 },
		],
		[[], []],
		[null, null],
	])("%j equals %j", (a, b) => {
		expect(same(a, b)).toBe(true);
	});

	it.each([
		[{ a: 1 }, { a: 2 }],
		[{ a: 1 }, { a: 1, b: 2 }],
		[{ a: undefined }, { b: undefined }],
		[
			[1, 2],
			[2, 1],
		],
		[[], {}],
		[{}, null],
	])("%j differs from %j", (a, b) => {
		expect(same(a, b)).toBe(false);
	});
});
