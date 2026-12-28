import { readFileSync } from "node:fs";
import { analyze } from "../src/engine/analyze.ts";

for (const path of process.argv.slice(2)) {
	const diff = readFileSync(path, "utf8");
	const times: number[] = [];
	let r = analyze(diff);
	for (let i = 0; i < 15; i++) {
		const t = performance.now();
		r = analyze(diff);
		times.push(performance.now() - t);
	}
	const cold = times[0] ?? 0;
	times.sort((a, b) => a - b);
	console.log(
		`\n${path.split("/").at(-1)} ${(diff.length / 1e6).toFixed(2)} MB  median ${times[7]?.toFixed(1)} ms (2nd run ${cold.toFixed(1)})  ${r.verdict} score ${r.score}${r.problem ? `  PROBLEM ${r.problem}` : ""}`,
	);
	const buckets = Object.entries(r.buckets)
		.filter(([, c]) => c.added + c.deleted)
		.map(([b, c]) => `${b} +${c.added}-${c.deleted}`);
	console.log(
		`  ${buckets.join("  ")}\n  effective +${r.effective.added}-${r.effective.deleted}  noise ${JSON.stringify(r.noise)}`,
	);
	for (const a of r.alarms) {
		const e = a.evidence[0];
		console.log(
			`  [${a.weight}] ${a.id} x${a.matches} ${e ? `${e.path}:${e.line ?? ""} ${e.detail ?? ""}` : ""}`,
		);
	}
}
