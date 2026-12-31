import { beforeEach, describe, expect, it } from "vitest";
import { pullRequestFrom } from "../../src/core/pull-request.ts";
import { ReportService } from "../../src/core/report-service.ts";
import { DEFAULT_SETTINGS } from "../../src/engine/analyze.ts";
import type { Settings } from "../../src/engine/types.ts";
import { fileDiff } from "../support/mothers/diffs.ts";

const pr = { owner: "o", repo: "r", number: 7 };
const ask = (head: string | null = "abc", expectedFiles = 0) => ({
	pr,
	head,
	expectedFiles,
});

let calls: string[];
let answers: Record<string, { status: number; body: string }>;
let now: number;
let settings: Settings;
let service: ReportService;

beforeEach(() => {
	calls = [];
	now = 1_000_000;
	settings = DEFAULT_SETTINGS;
	answers = {
		"github.com": { status: 200, body: fileDiff("src/a.ts", ["+a();"]) },
		"api.github.com": { status: 403, body: "" },
	};
	const entries = new Map();
	service = new ReportService({
		get: async (url) => {
			const host = new URL(url).hostname;
			calls.push(host);
			const a = answers[host];
			if (!a) throw new Error("offline");
			return a;
		},
		store: {
			get: async (k) => entries.get(k),
			set: async (k, e) => void entries.set(k, structuredClone(e)),
		},
		settings: async () => settings,
		now: () => now,
	});
});

describe("ReportService", () => {
	it("downloads once per head commit", async () => {
		await service.report(ask());
		now += 1e9;
		await service.report(ask());
		expect(calls).toHaveLength(1);
		await service.report(ask("def"));
		expect(calls).toHaveLength(2);
	});

	it("shares one download between simultaneous requests", async () => {
		await Promise.all([service.report(ask()), service.report(ask())]);
		expect(calls).toHaveLength(1);
	});

	it("trusts a report without a head commit only briefly", async () => {
		await service.report(ask(null));
		now += 59_000;
		await service.report(ask("abc"));
		expect(calls).toHaveLength(1);
		now += 2_000;
		await service.report(ask("abc"));
		expect(calls).toHaveLength(2);
	});

	it("recomputes when settings change or on refresh", async () => {
		await service.report(ask());
		settings = { ...DEFAULT_SETTINGS, threshold: 1 };
		await service.report(ask());
		await service.report({ ...ask(), refresh: true });
		expect(calls).toHaveLength(3);
	});

	it("falls back to the API when the web diff is throttled", async () => {
		answers["api.github.com"] = answers["github.com"] ?? {
			status: 0,
			body: "",
		};
		answers["github.com"] = { status: 429, body: "" };
		expect((await service.report(ask())).problem).toBeNull();
		expect(calls).toEqual(["github.com", "api.github.com"]);
	});

	it("asks for a human and caches nothing when no source works", async () => {
		answers = {};
		const r = await service.report(ask());
		expect(r.verdict).toBe("human");
		expect(r.problem).toBe("GitHub could not be reached");
		answers = { "github.com": { status: 200, body: fileDiff("a.md", ["+a"]) } };
		expect((await service.report(ask())).problem).toBeNull();
	});

	it("does not cache a truncated diff or reuse one for a page listing more files", async () => {
		await service.report(ask("abc", 0));
		const r = await service.report(ask("abc", 3));
		expect(r.problem).toMatch(/1 of 3/);
		expect(calls).toHaveLength(2);
	});

	it("prefetches one at a time and pauses after throttling", async () => {
		const other = { ...pr, number: 8 };
		await Promise.all([service.prefetch(pr), service.prefetch(other)]);
		expect(calls).toHaveLength(1);
		answers["github.com"] = { status: 429, body: "" };
		await service.prefetch(other);
		const before = calls.length;
		await service.prefetch(other);
		expect(calls).toHaveLength(before);
		now += 11 * 60_000;
		await service.prefetch(other);
		expect(calls.length).toBeGreaterThan(before);
	});
});

describe("pullRequestFrom", () => {
	it.each([
		["https://github.com/o/r/pull/7", 7],
		["https://github.com/o/r/pull/7/files#diff-1", 7],
		["/o/r/pull/7/changes?w=1", 7],
		["https://github.com/o/r/pulls", null],
		["https://github.com/o/r/pull/new", null],
		["https://gist.github.com/o/r/pull/7", null],
		["https://evil.com/o/r/pull/7", null],
	])("%s", (url, n) => {
		expect(pullRequestFrom(url)?.number ?? null).toBe(n);
	});
});
