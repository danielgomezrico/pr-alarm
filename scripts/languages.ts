/** Scores the PRs fetched by languages-fetch.ts. Usage: node scripts/languages.ts [summary|alarms <id>|files <bucket>] [set] */
import { existsSync, readFileSync } from "node:fs";
import { analyze } from "../src/engine/analyze.ts";
import type { Report } from "../src/engine/types.ts";
import type { LanguageSample } from "./languages-fetch.ts";

const [mode = "summary", wanted = "", set = "languages"] =
	process.argv.slice(2);
const DIR = `.calibration/${set}`;
const samples: LanguageSample[] = JSON.parse(
	readFileSync(`${DIR}/samples.json`, "utf8"),
);
const scored: { s: LanguageSample; r: Report; diff: string }[] = [];
for (const s of samples) {
	const file = `${DIR}/${s.repo.replace("/", "_")}_${s.number}.diff`;
	if (!existsSync(file)) continue;
	const diff = readFileSync(file, "utf8");
	scored.push({ s, diff, r: analyze(diff) });
}
const pct = (n: number, d: number) => `${((100 * n) / (d || 1)).toFixed(0)}%`;

if (mode === "summary") {
	const human = scored.filter((x) => x.r.verdict === "human");
	const hard = human.filter((x) => x.r.alarms.some((a) => a.weight === "hard"));
	console.log(
		`${scored.length} PRs; human ${pct(human.length, scored.length)}, by a hard rule ${pct(hard.length, scored.length)}, unreadable ${scored.filter((x) => x.r.problem).length}`,
	);
	const count = new Map<string, number>();
	for (const x of scored)
		for (const a of x.r.alarms) count.set(a.id, (count.get(a.id) ?? 0) + 1);
	for (const [id, n] of [...count].sort((a, b) => b[1] - a[1]))
		console.log(`${id.padEnd(20)}${n}\t${pct(n, scored.length)}`);
	for (const language of new Set(scored.map((x) => x.s.language))) {
		const xs = scored.filter((x) => x.s.language === language);
		console.log(
			`${language.padEnd(14)}${xs.length} PRs, human ${pct(xs.filter((x) => x.r.verdict === "human").length, xs.length)}`,
		);
	}
}

if (mode === "alarms")
	for (const { s, r, diff } of scored)
		for (const a of r.alarms) {
			if (a.id !== wanted) continue;
			const rows = a.evidence.map((e) => {
				if (!e.line) return e.path;
				return `${e.path}:${e.line} ${rowAt(diff, e.path, e.line, e.side).trim().slice(0, 110)}`;
			});
			console.log(
				`${s.repo}#${s.number} x${a.matches}\n    ${rows.join("\n    ")}`,
			);
		}

if (mode === "files") {
	const seen = new Map<string, string>();
	for (const { s, r } of scored)
		for (const f of r.files)
			if (f.bucket === wanted) seen.set(`${s.repo} ${f.path}`, "");
	for (const k of seen.keys()) console.log(k);
}

function rowAt(diff: string, path: string, line: number, side = "R"): string {
	const start = diff.indexOf(`diff --git a/${path} `);
	const from = start < 0 ? diff.indexOf(` b/${path}\n`) : start;
	let old = 0;
	let now = 0;
	for (const row of diff.slice(from).split("\n").slice(1)) {
		if (row.startsWith("diff --git ")) break;
		const m = /^@@ -(\d+)\S* \+(\d+)/.exec(row);
		if (m) {
			old = Number(m[1]);
			now = Number(m[2]);
			continue;
		}
		if (!old && !now) continue;
		if (row[0] === "+") {
			if (side === "R" && now === line) return row;
			now++;
		} else if (row[0] === "-") {
			if (side === "L" && old === line) return row;
			old++;
		} else if (row[0] !== "\\") {
			old++;
			now++;
		}
	}
	return "";
}
