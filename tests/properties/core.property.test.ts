import { expect } from "vitest";
import { readMessage } from "../../src/core/messages.ts";
import { addressOf, pageAt } from "../../src/core/pages.ts";
import { pullRequestFrom, pullRequestKey, repoName } from "../../src/core/pull-request.ts";
import { changedLines, filesOutsideProduction, linesByBucket, productionLines } from "../../src/core/report.ts";
import { mostPoints, RULE_BOOK } from "../../src/core/rule-book.ts";
import { same } from "../../src/core/same.ts";
import { settingsFor, withoutRepo, withSettings } from "../../src/core/settings.ts";
import { LAYOUTS } from "../../src/github/layout.ts";
import { addressIn, textOf } from "../../src/platform/address-bar.ts";
import { limitText } from "../../src/ui/settings/limit-text.ts";
import { countText, headline, noiseText, plural, scoreText, verdictText } from "../../src/ui/text.ts";
import { aFileChange, changedRows, fileChanges } from "../support/mothers/diffs.ts";
import { aPull, aRequest, pulls, requests } from "../support/mothers/pulls.ts";
import { aReport } from "../support/mothers/reports.ts";
import { manySettings, manyStored, repoNames, someSettings, storedSettings } from "../support/mothers/settings.ts";
import { gen, property } from "../support/property.ts";

property("the address of a pull request leads back to it", pulls, aPull(), (pr) => {
	expect(pullRequestFrom(`https://github.com/${repoName(pr)}/pull/${pr.number}/files`)).toEqual(pr);
	expect(pullRequestKey(pr)).toBe(`${pr.owner}/${pr.repo}#${pr.number}`);
});

property("the address of a page leads back to it", gen.anyText(20), "o/r", (repo) => {
	const page = { name: "settings", repo } as const;
	expect(pageAt(addressIn(`chrome-extension://id${textOf(addressOf(page))}`))).toEqual(page);
});

property("a message survives the trip", requests, aRequest({ refresh: false }), (request) => {
	const messages = [
		{ type: "report", request },
		{ type: "prefetch", pr: request.pr },
		{ type: "go", page: { name: "settings", repo: repoName(request.pr) } },
	];
	for (const message of messages) expect(readMessage(JSON.parse(JSON.stringify(message)))).toEqual(message);
});

property("nothing else that arrives is a message", gen.json(), { type: "report" }, (value) => {
	expect(readMessage(value)).toBeUndefined();
});

property("a value is the same as its copy with the keys in another order", gen.json(), { a: 1, b: [null] }, (value) => {
	const turned = JSON.parse(JSON.stringify(value), (_key, part: unknown) =>
		part && typeof part === "object" && !Array.isArray(part)
			? Object.fromEntries(Object.entries(part).reverse())
			: part,
	);
	expect(same(value, turned)).toBe(true);
	expect(same(value, [value])).toBe(false);
});

property(
	"rules reach their repository and no other",
	gen.tuple(manyStored, repoNames, manySettings),
	[storedSettings(), "o/r", someSettings({ threshold: 1 })],
	([all, repo, settings]) => {
		const next = withSettings(all, repo, settings);
		expect(settingsFor(next, repo)).toEqual(settings);
		expect(settingsFor(next, "another/one")).toEqual(all.everywhere);
		expect(settingsFor(withoutRepo(next, repo), repo)).toEqual(all.everywhere);
		expect(withSettings(all, "", settings)).toEqual({ ...all, everywhere: settings });
	},
);

property("the numbers of a report agree", gen.list(fileChanges, 1, 5), [aFileChange()], (written) => {
	const report = aReport(written);
	expect(changedLines(report)).toBe(changedRows(written).length);
	expect(productionLines(report)).toBeLessThanOrEqual(changedLines(report));
	expect(linesByBucket(report).every(([, lines]) => lines > 0)).toBe(true);
	const outside = new Set(filesOutsideProduction(report));
	expect(report.files.every(({ path, bucket }) => outside.has(path) !== (bucket === "production"))).toBe(true);
});

property("the texts of a report never say undefined", gen.list(fileChanges, 0, 5), [aFileChange()], (written) => {
	const report = aReport(written);
	for (const text of [countText, headline, noiseText, scoreText, verdictText].map((say) => say(report)))
		expect(text).not.toMatch(/undefined|NaN|null/);
	expect(verdictText(report) === "No alarm").toBe(report.verdict === "no-alarm");
});

property("only one is singular", gen.int(0, 5000), 1, (count) => {
	expect(plural(count, "line").endsWith("s")).toBe(count !== 1);
});

property("the text about the limit is true", manySettings, someSettings(), (settings) => {
	const on = RULE_BOOK.adding.filter(({ id }) => !settings.mutedAlarms.includes(id)).map(mostPoints);
	const text = limitText(RULE_BOOK.adding, settings);
	const sum = on.reduce((points, one) => points + one, 0);
	expect(text.includes("never reach")).toBe(sum < settings.threshold);
	expect(text.includes("highlighted")).toBe(on.some((points) => points >= settings.threshold));
});

property(
	"the data of another pull request gives no facts",
	gen.tuple(gen.int(1, 99), gen.int(1, 99)),
	[7, 8],
	(numbers) => {
		const [shown, asked] = numbers;
		const comparison = { fullDiff: { headOid: "abc" } };
		const payload = {
			pullRequestsChangesRoute: { pullRequest: { number: shown }, comparison, diffSummaries: [{}, {}] },
		};
		const facts = LAYOUTS.map((layout) => layout.facts(payload, aPull({ number: asked })));
		expect(facts).toEqual([
			shown === asked ? { head: "abc", expectedFiles: 2 } : { head: null, expectedFiles: 0 },
			{ head: null, expectedFiles: 0 },
		]);
	},
);
