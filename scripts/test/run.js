import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";

const REPORT = "node_modules/.pr-alarm/unit.json";
const only = process.env.ONLY?.trim() ?? "";
const suites = process.argv.slice(2);

const start = (tool, args, env = {}) =>
	spawnSync("pnpm", ["exec", tool, ...args], { stdio: "inherit", env: { ...process.env, ...env } }).status ?? 1;
const literal = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const filesWith = (ending) =>
	execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "tests"], { encoding: "utf8" })
		.split("\n")
		.filter((file) => file.endsWith(ending) && file.includes(only));

function unit() {
	if (!only) return { code: start("vitest", ["run"]), ran: true };
	const files = filesWith(".test.ts");
	if (files.length) return { code: start("vitest", ["run", ...files]), ran: true };
	mkdirSync("node_modules/.pr-alarm", { recursive: true });
	rmSync(REPORT, { force: true });
	const args = ["run", "-t", literal(only), "--reporter=default", "--reporter=json", `--outputFile=${REPORT}`];
	const code = start("vitest", args);
	const { numPassedTests, numFailedTests } = JSON.parse(readFileSync(REPORT, "utf8"));
	return { code, ran: numPassedTests + numFailedTests > 0 };
}

function scenarios(backend) {
	const files = only ? filesWith(".e2e.ts") : [];
	const chosen = files.length || !only ? files : ["-g", literal(only)];
	const env = { E2E_BACKEND: backend };
	if (only) {
		const listed = spawnSync("pnpm", ["exec", "playwright", "test", "--list", ...chosen], {
			env: { ...process.env, ...env },
		});
		if (listed.status !== 0) return { code: 0, ran: false };
	}
	const built = process.env.E2E_EXTENSION ? 0 : start("wxt", ["build"]);
	return { code: built || start("playwright", ["test", ...chosen], env), ran: true };
}

const results = suites.map((suite) => (suite === "unit" ? unit() : scenarios(suite)));
if (!results.some(({ ran }) => ran)) {
	console.error(`No test has "${only}" in its name or its file.`);
	process.exitCode = 1;
} else process.exitCode = results.find(({ code }) => code !== 0)?.code ?? 0;
