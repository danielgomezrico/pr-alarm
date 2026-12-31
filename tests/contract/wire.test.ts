import { expect, it } from "vitest";
import { RULE_BOOK } from "../../src/core/rule-book.ts";
import { settingsFor } from "../../src/core/settings.ts";
import { pathClassifier } from "../../src/engine/classify.ts";
import { remoteReports, serveMessages } from "../../src/platform/messenger.ts";
import { wireBackground } from "../../src/wiring/background.ts";
import { FakeGitHub, WEB } from "../support/fake-github.ts";
import { memoryExtension } from "../support/memory-extension.ts";
import { aFileChange, diffText } from "../support/mothers/diffs.ts";
import { aPull, aRequest } from "../support/mothers/pulls.ts";
import { aReport } from "../support/mothers/reports.ts";
import shipped from "./shipped.json" with { type: "json" };

const MOST_BYTES = 3000;
const MOST_BYTES_FOR_EACH_FILE = 300;
const FILES = 200;
const bytesOf = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;
const changes = Array.from({ length: FILES }, (_, at) =>
	aFileChange({ path: `packages/some-package/src/components/some-folder/a-component-with-a-name-${at}.tsx` }),
);

function subject() {
	const extension = memoryExtension();
	const github = new FakeGitHub().answers200(WEB, diffText(changes));
	const services = wireBackground({ extension, http: github });
	serveMessages(services);
	return { extension, github, reports: remoteReports(extension), settingsStore: services.settingsStore };
}

it("a report costs one download, and the same one again costs none", async () => {
	const { github, reports } = subject();
	const request = aRequest({ head: "abc" });
	const first = await reports.report(request);
	expect(await reports.report(request)).toEqual(first);
	expect(github.asked).toEqual([WEB]);
});

it("a report that was loaded ahead costs no second download", async () => {
	const { github, reports } = subject();
	await reports.prefetch(aPull());
	await reports.report(aRequest());
	expect(github.asked).toEqual([WEB]);
});

it("a report stays small next to the diff that it was made of", async () => {
	const report = await subject().reports.report(aRequest());
	expect(report?.files).toHaveLength(FILES);
	expect(bytesOf(report)).toBeLessThan(MOST_BYTES + FILES * MOST_BYTES_FOR_EACH_FILE);
});

it("the page finds each field that it reads in a report", () => {
	expect(Object.keys(aReport()).sort()).toEqual(
		["alarms", "buckets", "effective", "files", "noise", "problem", "score", "threshold", "verdict"].sort(),
	);
});

it("the settings that an earlier version kept still work", async () => {
	const { extension, settingsStore } = subject();
	await extension.kept.write("settings", shipped.settings);
	const stored = await settingsStore.read();
	expect(settingsFor(stored, "o/r").threshold).toBe(9);
	const { paths, threshold } = settingsFor(stored, "another/one");
	expect(threshold).toBe(4);
	expect(paths.map(({ bucket }) => pathClassifier(paths)(`${bucket}/a.txt`))).toEqual(
		paths.map(({ bucket }) => bucket),
	);
});

it("each rule that an earlier version could mute still exists", () => {
	const known = [...RULE_BOOK.always, ...RULE_BOOK.adding].map(({ id }) => id);
	expect(known).toEqual(expect.arrayContaining(shipped.rules));
});
