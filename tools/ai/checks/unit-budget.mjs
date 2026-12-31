import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { finish, run } from "./source.mjs";

const FILE_MS = 2000;
const SUITE_MS = 15_000;
const REPORT = "node_modules/.pr-alarm/unit-budget.json";
const OWN_TIMES = resolve("node_modules/.pr-alarm/unit-budget.jsonl");

function ownTimes() {
	const rows = existsSync(OWN_TIMES) ? readFileSync(OWN_TIMES, "utf8").trim().split("\n") : [];
	return new Map(rows.map((row) => JSON.parse(row)).map(({ file, ms }) => [file, ms]));
}

function main() {
	const seed = Number(process.env.TEST_ORDER ?? Date.now() % 100_000);
	mkdirSync(dirname(OWN_TIMES), { recursive: true });
	for (const file of [REPORT, OWN_TIMES]) rmSync(file, { force: true });
	const from = Date.now();
	spawnSync(
		"./node_modules/.bin/vitest",
		[
			"run",
			"--root=.",
			"--config=tools/ai/checks/unit-budget.config.js",
			"--reporter=json",
			`--outputFile=${REPORT}`,
			"--sequence.shuffle",
			`--sequence.seed=${seed}`,
		],
		{ stdio: "ignore", env: { ...process.env, OWN_TIMES } },
	);
	const took = Date.now() - from;
	const { testResults } = JSON.parse(readFileSync(REPORT, "utf8"));
	const own = ownTimes();
	const findings = [];
	for (const { name, startTime, endTime, status, assertionResults, message } of testResults) {
		const file = relative(process.cwd(), name);
		const ms = own.get(name) ?? Math.round(endTime - startTime);
		if (ms > FILE_MS) findings.push({ file, message: `[slow] ${ms} ms of its own, the budget is ${FILE_MS}` });
		if (status === "passed") continue;
		const red = assertionResults.filter((test) => test.status === "failed").map((test) => test.fullName);
		findings.push({ file, message: `[red] with TEST_ORDER=${seed}: ${red.join("; ") || message.split("\n")[0]}` });
	}
	if (took > SUITE_MS) findings.push({ file: "tests", message: `[slow] all: ${took} ms, the budget is ${SUITE_MS}` });
	finish(findings, {
		rule: "unit-budget",
		fix: "check inside a loop with an if and expect once after it; make each test build its own subject, so that the order does not matter.",
		summary: `${testResults.length} files in ${took} ms, order ${seed}`,
	});
}

await run(main);
