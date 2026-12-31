import { DEFAULT_SETTINGS } from "../../src/engine/analyze.ts";
import type { Report } from "../../src/engine/types.ts";
import { alarmIds, allLines, hasAlarm, isHard, nameOf, percent, productionLines, share } from "./numbers.ts";
import type { Scored } from "./shelf.ts";

const TUNED = new Set([
	"microsoft/vscode",
	"grafana/grafana",
	"home-assistant/core",
	"kubernetes/kubernetes",
	"angular/angular",
]);
const LIMITS = [3, 4, 5, 6, 7, 8, 10];
const SIGNALS: Record<string, (report: Report) => number> = {
	"raw lines": allLines,
	"production lines": productionLines,
	"soft score": ({ score }) => score,
	"hard alarm": (report) => Number(isHard(report)),
};

function winsOf(value: (report: Report) => number, bad: readonly Scored[], ordinary: readonly Scored[]): number {
	const pairs = bad.flatMap((one) =>
		ordinary
			.filter((other) => other.sample.repo === one.sample.repo)
			.map((other) => Math.sign(value(one.report) - value(other.report))),
	);
	return pairs.reduce((sum, sign) => sum + (sign + 1) / 2, 0) / pairs.length;
}

function showNumbers(name: string, scored: readonly Scored[]): void {
	const bad = scored.filter(({ sample }) => sample.reverted);
	const ordinary = scored.filter(({ sample }) => !sample.reverted);
	const row = (title: string, fits: (report: Report) => boolean) =>
		console.log(`${title.padEnd(20)}reverted ${share(bad, fits).padStart(4)}  ordinary ${share(ordinary, fits)}`);
	console.log(`\n${name}: ${bad.length} reverted, ${ordinary.length} ordinary`);
	for (const limit of LIMITS)
		row(`limit ${limit}${limit === DEFAULT_SETTINGS.threshold ? " *" : ""}`, (r) => isHard(r) || r.score >= limit);
	row("hard rules only", isHard);
	for (const id of alarmIds(scored)) row(id, hasAlarm(id));
	console.log("AUC within a repository, 0.5 is a coin flip");
	for (const [signal, value] of Object.entries(SIGNALS))
		console.log(`${signal.padEnd(20)}${winsOf(value, bad, ordinary).toFixed(2)}`);
	const shares = scored.map(({ report }) => productionLines(report) / (allLines(report) || 1)).sort((a, b) => a - b);
	const none = scored.filter(({ report }) => !productionLines(report)).length;
	console.log(
		`production share, median ${percent(shares[shares.length >> 1] ?? 0, 1)}; none in ${none} of ${scored.length}`,
	);
}

export function showReverts(scored: readonly Scored[]): void {
	showNumbers("all", scored);
	showNumbers(
		"tuning half",
		scored.filter(({ sample }) => TUNED.has(sample.repo)),
	);
	showNumbers(
		"holdout half",
		scored.filter(({ sample }) => !TUNED.has(sample.repo)),
	);
}

export function showMisses(scored: readonly Scored[]): void {
	for (const one of scored.filter(({ sample, report }) => sample.reverted && report.verdict === "no-alarm"))
		console.log(`${nameOf(one)} score ${one.report.score} lines ${productionLines(one.report)} ${one.sample.title}`);
}

export function showFalseAlarms(scored: readonly Scored[]): void {
	for (const one of scored.filter(({ sample, report }) => !sample.reverted && isHard(report))) {
		const hard = one.report.alarms.filter(({ weight }) => weight === "hard");
		console.log(`${nameOf(one)} ${hard.map(({ id, evidence }) => `${id}:${evidence[0]?.path}`).join(" | ")}`);
	}
}
