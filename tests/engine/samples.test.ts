import { describe, expect, it } from "vitest";
import { samplesOf } from "../support/samples.ts";
import { tell } from "../support/tell.ts";

type Subject = keyof typeof tell;

describe.each<[string, Subject]>([
	["changes", "changes"],
	["comments", "comments"],
	["dependencies", "dependencies"],
	["diffs", "diffs"],
	["headers", "headers"],
	["names", "names"],
	["path-patterns", "pathPatterns"],
	["paths", "paths"],
	["row-patterns", "rowPatterns"],
])("samples of %s", (name, subject) => {
	it.each(samplesOf(name))("%j", (input, result) => {
		expect(tell[subject](input)).toBe(result);
	});
});
