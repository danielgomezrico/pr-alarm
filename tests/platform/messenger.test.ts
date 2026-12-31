import { expect, it } from "vitest";
import { remoteReports, remoteRouter, serveMessages } from "../../src/platform/messenger.ts";
import { wireBackground } from "../../src/wiring/background.ts";
import { FakeGitHub, WEB } from "../support/fake-github.ts";
import { memoryExtension } from "../support/memory-extension.ts";
import { fileDiff } from "../support/mothers/diffs.ts";
import { aPull, aRequest } from "../support/mothers/pulls.ts";
import { aReport } from "../support/mothers/reports.ts";
import { recordLog } from "../support/recorded-log.ts";

const lines = recordLog();

function subject(replacements: Parameters<typeof wireBackground>[0] = {}) {
	const extension = memoryExtension();
	const github = new FakeGitHub().answers200(WEB, fileDiff("src/a.ts", ["+run();"]));
	serveMessages(wireBackground({ extension, http: github, ...replacements }));
	return { extension, github, reports: remoteReports(extension), router: remoteRouter(extension) };
}

it("the page gets the report that the background made", async () => {
	expect(await subject().reports.report(aRequest())).toEqual(aReport());
});

it("the page asks the background to load a report ahead", async () => {
	const { github, reports } = subject();
	await reports.prefetch(aPull());
	expect(github.asked).toEqual([WEB]);
});

it("the page asks the background to open the settings", async () => {
	const { extension, router } = subject();
	await router.go({ name: "settings", repo: "o/r" });
	expect(extension.tabs).toEqual(["/options.html?repo=o%2Fr"]);
});

it("a failure in the background is reported there, and the page gets nothing", async () => {
	const failure = new Error("no storage");
	const settingsStore = {
		read: () => Promise.reject(failure),
		write: async () => undefined,
		onChange: () => () => undefined,
	};
	expect(await subject({ settingsStore }).reports.report(aRequest())).toBeNull();
	expect(lines).toMatchObject([{ level: "e", message: "message.answer", facts: { error: failure } }]);
});

it("an unknown message is a failure", async () => {
	expect(await subject().extension.send({ type: "report" })).toBeNull();
	expect(lines.map(({ message }) => message)).toEqual(["message.answer"]);
});

it("a page that outlives the extension gets nothing and warns", async () => {
	const { extension, reports } = subject();
	extension.goesAway();
	expect(await reports.report(aRequest())).toBeNull();
	expect(lines.map(({ level }) => level)).toEqual(["w"]);
});
