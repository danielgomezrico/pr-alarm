import { expect, it } from "vitest";
import { countText, headline, noiseText, scoreText, verdictText } from "../../src/ui/text.ts";
import { added, aFileChange } from "../support/mothers/diffs.ts";
import { aReport } from "../support/mothers/reports.ts";

const subject = (...changes: Parameters<typeof aFileChange>) => aReport([aFileChange(...changes)]);

it("one production line is singular", () => {
	const report = subject({ rows: ["+run();"] });
	expect(countText(report)).toBe("1 production line");
	expect(headline(report)).toBe("1 of 1 changed line is real production code");
	expect(noiseText(report)).toBe("");
});

it("big numbers have a comma, and the noise is named", () => {
	const report = subject({ rows: [...added(1200), "+", "+// why"] });
	expect(headline(report)).toBe("1,200 of 1,202 changed lines are real production code");
	expect(noiseText(report)).toBe("Left out of production: 1 formatting, 1 comment.");
	expect(scoreText(report)).toBe("11 points. A human review is advised from 6.");
});

it("a change of the documentation has no production code", () => {
	const report = subject({ path: "docs/a.md" });
	expect(countText(report)).toBe("no production code");
	expect(headline(report)).toBe("None of the 1 changed line is production code");
	expect(scoreText(report)).toBe("0 points. A human review is advised from 6.");
});

it("hard rules are counted, not scored", () => {
	expect(scoreText(subject({ path: "src/auth/a.ts" }))).toBe("1 rule here always advises a human review.");
});

it("a diff that was not read promises no numbers", () => {
	const report = aReport([]);
	expect([countText(report), headline(report), scoreText(report)]).toEqual([
		"diff not fully read",
		"The diff could not be fully read",
		"",
	]);
});

it("code that only moved is named", () => {
	const body = ["alpha(first, second);", "beta(third, fourth);"];
	const report = aReport([
		aFileChange({ rows: body.map((row) => `-${row}`) }),
		aFileChange({ path: "src/b.ts", rows: body.map((row) => `+${row}`) }),
	]);
	expect(noiseText(report)).toBe("Left out of production: 4 moved.");
});

it("two hard rules are plural, and each verdict has its words", () => {
	const report = aReport([aFileChange({ path: "src/auth/a.ts" }), aFileChange({ path: "src/billing/a.ts" })]);
	expect(scoreText(report)).toBe("2 rules here always advise a human review.");
	expect(verdictText(report)).toBe("Human review advised");
	expect(verdictText(subject({}))).toBe("No alarm");
});
