import { expect, it } from "vitest";
import { GitHubDiffs } from "../../src/core/diff-source.ts";
import { API, FakeGitHub, WEB } from "../support/fake-github.ts";
import { aPull } from "../support/mothers/pulls.ts";

function subject(github: FakeGitHub) {
	const failures: string[] = [];
	const diffs = new GitHubDiffs({ http: github, monitoring: { failed: (failure) => failures.push(failure) } });
	return { failures, load: () => diffs.load(aPull()) };
}

it.each([
	[404, false, "GitHub says this diff does not exist or you cannot see it"],
	[429, true, "GitHub is limiting requests for now"],
	[500, false, "GitHub answered with error 500"],
])("the page that answers %i gives the reason", async (status, throttled, reason) => {
	const { load } = subject(new FakeGitHub().refuses(WEB, status).refuses(API, 403));
	expect(await load()).toEqual({ ok: false, throttled, reason });
});

it("the reason of the page explains more than the one of the spare", async () => {
	const { failures, load } = subject(new FakeGitHub().refuses(WEB, 404));
	expect(await load()).toMatchObject({ reason: "GitHub says this diff does not exist or you cannot see it" });
	expect(failures).toEqual(["diff.spare"]);
});

it("each source that can not be reached is reported", async () => {
	const { failures, load } = subject(new FakeGitHub());
	expect(await load()).toEqual({ ok: false, throttled: false, reason: "GitHub could not be reached" });
	expect(failures).toEqual(["diff.web", "diff.spare"]);
});

it("asks the spare source for a diff, not for the data of the pull request", async () => {
	const github = new FakeGitHub().refuses(WEB, 429).answers200(API, "diff");
	expect(await subject(github).load()).toEqual({ ok: true, diff: "diff" });
	expect(github.headers).toEqual([{}, { Accept: "application/vnd.github.diff" }]);
});
