import { expect, it } from "vitest";
import type { ReportRequest } from "../../src/core/report.ts";
import { wireBackground } from "../../src/wiring/background.ts";
import { API, FakeGitHub, WEB } from "../support/fake-github.ts";
import { memoryExtension } from "../support/memory-extension.ts";
import { fileDiff } from "../support/mothers/diffs.ts";
import { aPull, aRequest } from "../support/mothers/pulls.ts";
import { someSettings, storedSettings } from "../support/mothers/settings.ts";
import { recordLog } from "../support/recorded-log.ts";

const MINUTE = 60_000;

recordLog();

function subject() {
	const github = new FakeGitHub().answers200(WEB, fileDiff("src/a.ts", ["+a();"])).refuses(API, 403);
	let now = 1_000_000;
	const { reports, settingsStore } = wireBackground({
		clock: { now: () => now },
		extension: memoryExtension(),
		http: github,
	});
	return {
		github,
		settingsStore,
		async ask(over: Partial<ReportRequest> = {}) {
			const report = await reports.report(aRequest(over));
			if (!report) throw new Error("no report");
			return report;
		},
		pointsAt: (number: number) => reports.prefetch(aPull({ number })),
		later(ms: number) {
			now += ms;
		},
	};
}

it("downloads once per head commit", async () => {
	const { ask, github, later } = subject();
	await ask();
	later(1e9);
	await ask();
	expect(github.asked).toHaveLength(1);
	await ask({ head: "def" });
	expect(github.asked).toHaveLength(2);
});

it("shares one download between simultaneous requests", async () => {
	const { ask, github } = subject();
	await Promise.all([ask(), ask()]);
	expect(github.asked).toHaveLength(1);
});

it("trusts a report without a head commit only briefly", async () => {
	const { ask, github, later } = subject();
	await ask({ head: null });
	later(MINUTE - 1);
	await ask();
	expect(github.asked).toHaveLength(1);
	later(1);
	await ask();
	expect(github.asked).toHaveLength(2);
});

it("computes again when the settings change", async () => {
	const { ask, github, settingsStore } = subject();
	await ask();
	await settingsStore.write(storedSettings({ everywhere: someSettings({ threshold: 1 }) }));
	await ask();
	expect(github.asked).toHaveLength(2);
});

it("keeps the report when the rules of another repository change", async () => {
	const { ask, github, settingsStore } = subject();
	await ask();
	await settingsStore.write(storedSettings({ repos: { "other/one": someSettings({ threshold: 1 }) } }));
	await ask();
	expect(github.asked).toHaveLength(1);
});

it("computes again on refresh", async () => {
	const { ask, github } = subject();
	await ask();
	await ask({ refresh: true });
	expect(github.asked).toHaveLength(2);
});

it("falls back to the API when the web diff is throttled", async () => {
	const { ask, github } = subject();
	github.refuses(WEB, 429).answers200(API, fileDiff("src/a.ts", ["+a();"]));
	expect((await ask()).problem).toBeNull();
	expect(github.asked).toEqual([WEB, API]);
});

it("asks for a human and keeps nothing when no source works", async () => {
	const { ask, github } = subject();
	github.goesOffline();
	expect(await ask()).toMatchObject({ verdict: "human", problem: "GitHub could not be reached" });
	github.answers200(WEB, fileDiff("a.md", ["+a"]));
	expect((await ask()).problem).toBeNull();
});

it("does not reuse a report for a page that lists more files", async () => {
	const { ask, github } = subject();
	await ask();
	expect((await ask({ expectedFiles: 3 })).problem).toBe("The diff has only 1 of 3 files");
	expect(github.asked).toHaveLength(2);
});

it("prefetches one at a time and pauses after throttling", async () => {
	const { github, later, pointsAt } = subject();
	await Promise.all([pointsAt(7), pointsAt(8)]);
	expect(github.asked).toHaveLength(1);
	github.refuses(WEB, 429);
	await pointsAt(8);
	expect(github.asked).toHaveLength(3);
	later(10 * MINUTE - 1);
	await pointsAt(8);
	expect(github.asked).toHaveLength(3);
	later(1);
	await pointsAt(8);
	expect(github.asked).toHaveLength(5);
});

it("prefetches nothing that it has", async () => {
	const { ask, github, pointsAt } = subject();
	await ask();
	await pointsAt(7);
	expect(github.asked).toHaveLength(1);
});
