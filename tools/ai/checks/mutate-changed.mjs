import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { isMutated } from "./rule-files.mjs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: Infinity });
const base = process.argv[2] ?? (git("branch", "--list", "main") ? "main" : "origin/main");
const start = git("merge-base", base, "HEAD").trim();

const changed = new Map();
let path = "";
for (const line of git("diff", "--unified=0", "--no-color", "--no-ext-diff", start, "--", "src").split("\n")) {
	if (line.startsWith("+++ ")) path = line.replace(/^\+\+\+ (b\/)?/, "");
	const hunk = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(line);
	if (!hunk || !isMutated(path)) continue;
	const from = Number(hunk[1]);
	const count = Number(hunk[2] ?? 1);
	if (count) changed.set(path, [...(changed.get(path) ?? []), [from, from + count - 1]]);
}
for (const file of git("ls-files", "--others", "--exclude-standard", "--", "src").split("\n"))
	if (isMutated(file)) changed.set(file, [[1, readFileSync(file, "utf8").split("\n").length]]);

if (!changed.size) {
	console.log("no rule changed");
	process.exit(0);
}

const ranges = [...changed].flatMap(([file, lines]) => lines.map(([from, to]) => `${file}:${from}-${to}`));
const PASSED = ".stryker/passed";
const hash = createHash("sha256").update(ranges.join());
for (const file of git("ls-files", "-co", "--exclude-standard", "--", ":!docs", ":!.beads", ":!*.md").split("\n"))
	if (existsSync(file)) hash.update(file).update(readFileSync(file));
const state = hash.digest("hex");
if (existsSync(PASSED) && readFileSync(PASSED, "utf8") === state) {
	console.log("same files as in the last green run");
	process.exit(0);
}

const run = spawnSync("node_modules/.bin/stryker", ["run", "--mutate", ranges.join(","), "--logLevel", "error"], {
	encoding: "utf8",
});
if (run.status !== 0) {
	process.stderr.write(run.stdout + run.stderr);
	process.exit(run.status ?? 1);
}

const { files } = JSON.parse(readFileSync(".stryker/report.json", "utf8"));
const alive = Object.entries(files).flatMap(([file, { mutants }]) =>
	mutants
		.filter((m) => m.status === "Survived" || m.status === "NoCoverage")
		.map((m) => `${file}:${m.location.start.line}:${m.location.start.column} no test fails with: ${m.replacement}`),
);
for (const finding of alive) console.log(finding);
if (alive.length) process.exit(1);
mkdirSync(".stryker", { recursive: true });
writeFileSync(PASSED, state);
