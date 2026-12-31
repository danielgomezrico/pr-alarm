import { expect, it } from "vitest";
import { pageAt } from "../../src/core/pages.ts";
import { mostPoints, RULE_BOOK } from "../../src/core/rule-book.ts";
import { withSettings } from "../../src/core/settings.ts";
import { someSettings, storedSettings } from "../support/mothers/settings.ts";

it("a rule for files with no pattern is not kept", () => {
	const whole = { glob: "dist/**", bucket: "generated" as const };
	const paths = [{ glob: "", bucket: "docs" as const }, whole];
	expect(withSettings(storedSettings(), "", someSettings({ paths })).everywhere.paths).toEqual([whole]);
});

it("each rule is in one of the two lists, and the one with most points is first", () => {
	const points = RULE_BOOK.adding.map(mostPoints);
	expect(RULE_BOOK.always.map(mostPoints)).toEqual(RULE_BOOK.always.map(() => 0));
	expect(points.every((most) => most > 0)).toBe(true);
	expect(points).toEqual([...points].sort((a, b) => b - a));
	expect(RULE_BOOK.always.map(({ id }) => id)).toContain("auth");
	expect(RULE_BOOK.adding.map(({ id }) => id)).toContain("size");
});

it("only the rule of the secrets can not be muted", () => {
	const locked = [...RULE_BOOK.always, ...RULE_BOOK.adding].filter(({ isLocked }) => isLocked);
	expect(locked.map(({ id }) => id)).toEqual(["secret"]);
});

it("an address with no repository is the page of all repositories", () => {
	expect(pageAt({ path: "/options.html", query: {} })).toEqual({ name: "settings", repo: "" });
	expect(pageAt({ path: "/another.html", query: { repo: "o/r" } })).toBeUndefined();
});
