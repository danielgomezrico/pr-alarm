import { parseDiff } from "../../src/engine/parse.ts";
import type { DiffLine, Evidence } from "../../src/engine/types.ts";
import { alarmIds, hasAlarm, isHard, nameOf, share } from "./numbers.ts";
import type { Scored } from "./shelf.ts";

const isHuman = ({ verdict }: { verdict: string }) => verdict === "human";

export function showSummary(scored: readonly Scored[]): void {
	const unread = scored.filter(({ report }) => report.problem).length;
	console.log(
		`${scored.length} pull requests; human ${share(scored, isHuman)}, by a hard rule ${share(scored, isHard)}, unreadable ${unread}`,
	);
	for (const id of alarmIds(scored)) console.log(`${id.padEnd(20)}${share(scored, hasAlarm(id))}`);
	for (const language of new Set(scored.map(({ sample }) => sample.language ?? ""))) {
		const some = scored.filter(({ sample }) => sample.language === language);
		console.log(`${language.padEnd(14)}${some.length} pull requests, human ${share(some, isHuman)}`);
	}
}

function rowAt(diff: string, { path, line, side = "R" }: Evidence): string {
	const kind = side === "L" ? "del" : "add";
	const isIt = (row: DiffLine) => row.line === line && row.kind === kind;
	const file = parseDiff(diff).files.find((one) => one.path === path);
	const found = file?.hunks.flatMap(({ lines }) => lines).find(isIt);
	return found ? `${kind === "del" ? "-" : "+"} ${found.text.trim()}` : "";
}

export function showAlarm(id: string, scored: readonly Scored[]): void {
	for (const one of scored)
		for (const { matches, evidence } of one.report.alarms.filter((alarm) => alarm.id === id)) {
			console.log(`${nameOf(one)} x${matches}`);
			for (const at of evidence) console.log(`    ${at.path}:${at.line ?? ""} ${rowAt(one.diff, at).slice(0, 110)}`);
		}
}

export function showBucket(bucket: string, scored: readonly Scored[]): void {
	const files = scored.flatMap(({ sample, report }) =>
		report.files.filter((file) => file.bucket === bucket).map(({ path }) => `${sample.repo} ${path}`),
	);
	for (const file of new Set(files)) console.log(file);
}
