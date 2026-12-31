import { expect, it } from "vitest";
import { LAYOUTS } from "../../src/github/layout.ts";
import { reactFacts } from "../../src/github/page-facts.ts";
import { aPull } from "../support/mothers/pulls.ts";

const subject = (payload: unknown) => reactFacts(payload, aPull({ number: 7 }));
const overview = { pullRequest: { number: 7, headSha: "aaa" } };
const changes = {
	pullRequest: { number: 7 },
	comparison: { fullDiff: { headOid: "bbb" }, selectedRange: null },
	diffSummaries: [{}, {}, {}],
};

it("the page of the changes gives the commit and the number of files", () => {
	const facts = subject({ pullRequestsLayoutRoute: overview, pullRequestsChangesRoute: changes });
	expect(facts).toEqual({ head: "bbb", expectedFiles: 3 });
});

it("the page of the conversation gives only the commit", () => {
	expect(subject({ pullRequestsLayoutRoute: overview })).toEqual({ head: "aaa", expectedFiles: 0 });
});

it("a page that shows only some commits gives no facts of its files", () => {
	const some = { ...changes, comparison: { ...changes.comparison, selectedRange: { from: "a" } } };
	expect(subject({ pullRequestsChangesRoute: some })).toEqual({ head: null, expectedFiles: 0 });
});

it.each([undefined, null, "text", { pullRequestsChangesRoute: 1 }])("%j gives no facts", (payload) => {
	expect(subject(payload)).toEqual({ head: null, expectedFiles: 0 });
});

it("a path with quotes makes a selector that is still valid", () => {
	const rows = LAYOUTS.map(({ fileSelectors }) => fileSelectors('a"\\b.ts', "0f").at(-1));
	expect(rows).toEqual(['[role="treeitem"][id="a\\"\\\\b.ts"]', "#file-tree-item-diff-0f"]);
});

it("a page of another pull request gives no commit of this one", () => {
	const other = { pullRequest: { number: 8, headSha: "ccc" } };
	expect(subject({ pullRequestsLayoutRoute: other })).toEqual({ head: null, expectedFiles: 0 });
});

it("a commit that is no text counts as unknown", () => {
	const broken = { pullRequest: { number: 7, headSha: 12 } };
	expect(subject({ pullRequestsLayoutRoute: broken })).toEqual({ head: null, expectedFiles: 0 });
});
