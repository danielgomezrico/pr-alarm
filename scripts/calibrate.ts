/** Scores the PRs fetched by calibrate-fetch.ts. Usage: node scripts/calibrate.ts [tune|holdout|all] [--misses] */
import { existsSync, readFileSync } from "node:fs";
import { analyze, DEFAULT_SETTINGS } from "../src/engine/analyze.ts";
import type { Report } from "../src/engine/types.ts";

interface Sample {
	repo: string;
	number: number;
	title: string;
	reverted: boolean;
	changedFiles: number;
}

const TUNE = new Set([
	"microsoft/vscode",
	"grafana/grafana",
	"home-assistant/core",
	"kubernetes/kubernetes",
	"angular/angular",
]);
const split = process.argv[2] ?? "all";
const samples: Sample[] = JSON.parse(
	readFileSync(".calibration/samples.json", "utf8"),
);
const scored: { s: Sample; r: Report }[] = [];
for (const s of samples) {
	if (split !== "all" && TUNE.has(s.repo) !== (split === "tune")) continue;
	const file = `.calibration/${s.repo.replace("/", "_")}_${s.number}.diff`;
	if (existsSync(file))
		scored.push({ s, r: analyze(readFileSync(file, "utf8")) });
}
const bad = scored.filter((x) => x.s.reverted);
const ok = scored.filter((x) => !x.s.reverted);
const pct = (n: number, d: number) => `${((100 * n) / d).toFixed(0)}%`;
const isHard = (r: Report) =>
	r.problem !== null || r.alarms.some((a) => a.weight === "hard");

console.log(`${split}: ${bad.length} reverted, ${ok.length} ordinary`);
for (const t of [3, 4, 5, 6, 7, 8, 10]) {
	const hit = (x: { r: Report }) => isHard(x.r) || x.r.score >= t;
	console.log(
		`threshold ${t}${t === DEFAULT_SETTINGS.threshold ? "*" : " "}  reverted caught ${pct(bad.filter(hit).length, bad.length)}  ordinary alarmed ${pct(ok.filter(hit).length, ok.length)}`,
	);
}
console.log(
	`hard only     reverted ${pct(bad.filter((x) => isHard(x.r)).length, bad.length)}  ordinary ${pct(ok.filter((x) => isHard(x.r)).length, ok.length)}`,
);

const lines = (r: Report) => r.effective.added + r.effective.deleted;
const raw = (r: Report) =>
	Object.values(r.buckets).reduce((n, c) => n + c.added + c.deleted, 0);
const SIGNALS: Record<string, (r: Report) => number> = {
	"raw lines": raw,
	"production lines": lines,
	"soft score": (r) => r.score,
	"hard alarm": (r) => Number(isHard(r)),
};
console.log("\nwithin-repo AUC (0.5 = coin flip)");
for (const [name, value] of Object.entries(SIGNALS)) {
	let wins = 0;
	let pairs = 0;
	for (const b of bad)
		for (const o of ok) {
			if (b.s.repo !== o.s.repo) continue;
			pairs++;
			const d = value(b.r) - value(o.r);
			wins += d > 0 ? 1 : d === 0 ? 0.5 : 0;
		}
	console.log(`${name.padEnd(18)}${(wins / pairs).toFixed(2)}`);
}
const shares = scored
	.map((x) => lines(x.r) / (raw(x.r) || 1))
	.sort((a, b) => a - b);
console.log(
	`\nproduction share of a PR, median ${pct(shares[shares.length >> 1] ?? 0, 1)}; without production changes ${scored.filter((x) => !lines(x.r)).length} of ${scored.length}`,
);

const ids = new Set(scored.flatMap((x) => x.r.alarms.map((a) => a.id)));
const rate = (xs: typeof scored, id: string) =>
	xs.filter((x) => x.r.alarms.some((a) => a.id === id)).length;
console.log("\nalarm              reverted  ordinary");
for (const id of [...ids].sort((a, b) => rate(ok, b) - rate(ok, a)))
	console.log(
		`${id.padEnd(20)}${pct(rate(bad, id), bad.length).padStart(6)}${pct(rate(ok, id), ok.length).padStart(10)}`,
	);

if (process.argv.includes("--misses"))
	for (const { s, r } of bad.filter((x) => x.r.verdict === "no-alarm"))
		console.log(
			`${s.repo}#${s.number} score ${r.score} eff ${r.effective.added + r.effective.deleted} [${r.alarms.map((a) => a.id)}] ${s.title.slice(0, 80)}`,
		);
if (process.argv.includes("--false"))
	for (const { s, r } of ok.filter((x) => isHard(x.r)))
		console.log(
			`${s.repo}#${s.number} ${r.alarms
				.filter((a) => a.weight === "hard")
				.map(
					(a) =>
						`${a.id}:${a.evidence[0]?.path}:${a.evidence[0]?.detail ?? ""}`,
				)
				.join(" | ")
				.slice(0, 200)}`,
		);
