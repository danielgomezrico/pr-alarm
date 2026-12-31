import { readFileSync } from "node:fs";
import { analyze } from "../../src/engine/analyze.ts";
import type { Report } from "../../src/engine/types.ts";
import { linesOf, productionLines } from "./numbers.ts";

const RUNS = 15;

function timed(diff: string): { report: Report; first: number; median: number } {
	const times: number[] = [];
	let report = analyze("");
	for (let run = 0; run < RUNS; run++) {
		const start = performance.now();
		report = analyze(diff);
		times.push(performance.now() - start);
	}
	const [first = 0] = times;
	return { report, first, median: times.sort((a, b) => a - b)[RUNS >> 1] ?? 0 };
}

for (const path of process.argv.slice(2)) {
	const diff = readFileSync(path, "utf8");
	const { report, first, median } = timed(diff);
	const buckets = Object.entries(report.buckets).filter(([, count]) => linesOf(count));
	console.log(
		[
			`\n${path}: ${(diff.length / 1e6).toFixed(2)} MB, median ${median.toFixed(1)} ms, first ${first.toFixed(1)} ms`,
			`  ${report.verdict}, score ${report.score}${report.problem ? `, ${report.problem}` : ""}`,
			`  ${buckets.map(([bucket, { added, deleted }]) => `${bucket} +${added}-${deleted}`).join("  ")}`,
			`  production ${productionLines(report)}, noise ${JSON.stringify(report.noise)}`,
			...report.alarms.map(
				({ id, weight, matches, evidence }) => `  [${weight}] ${id} x${matches} ${evidence[0]?.path ?? ""}`,
			),
		].join("\n"),
	);
}
