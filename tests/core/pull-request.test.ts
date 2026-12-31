import { expect, it } from "vitest";
import { pullRequestFrom } from "../../src/core/pull-request.ts";

it.each([
	["https://github.com/o/r/pull/7", 7],
	["https://github.com/o/r/pull/7/files#diff-1", 7],
	["/o/r/pull/7/changes?w=1", 7],
	["https://github.com/o/r/pulls", null],
	["https://github.com/o/r/pull/new", null],
	["https://github.com/a/o/r/pull/7", null],
	["https://gist.github.com/o/r/pull/7", null],
	["https://evil.com/o/r/pull/7", null],
])("%s", (url, number) => {
	expect(pullRequestFrom(url)?.number ?? null).toBe(number);
});

it.each(["orgs", "settings", "marketplace", "topics", "sponsors"])("%s is a page of GitHub, no owner", (name) => {
	expect(pullRequestFrom(`https://github.com/${name}/r/pull/7`)).toBeNull();
});
