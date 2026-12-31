import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { finish, listFiles, positionOf, run } from "./source.mjs";

const RUNS = ["rule-one", "rule-two"];
const BUILD = ".output/chrome-mv3";
const MOST_BYTES = 40_000;
const WINDOW = /headless:\s*false|--headed\b|--ui\b|slowMo|devtools:\s*true/;
const FIXED = /\.listen\(\s*[1-9]|\bport:\s*[1-9]|localhost:\d|127\.0\.0\.1:\d/;

function play(folder) {
	return new Promise((done) => {
		let text = "";
		const child = spawn("./node_modules/.bin/playwright", ["test"], {
			env: { ...process.env, E2E_BACKEND: "mocked", E2E_OUTPUT: `node_modules/.pr-alarm/e2e/${folder}` },
		});
		const hear = (part) => {
			text += part;
		};
		child.stdout.on("data", hear);
		child.stderr.on("data", hear);
		child.on("close", (code) => done({ code, text }));
	});
}

function shape() {
	const findings = [];
	for (const file of [...listFiles(["tests/e2e/**/*.ts"]), "playwright.config.ts"]) {
		const text = readFileSync(file, "utf8");
		for (const [rule, message] of [
			[WINDOW, "opens a window"],
			[FIXED, "uses a fixed port"],
		]) {
			const at = text.search(rule);
			if (at >= 0) findings.push({ file, ...positionOf(text, at), message: `[light] ${message}` });
		}
	}
	return findings;
}

async function main() {
	const findings = shape();
	if (!findings.length) {
		const build = spawnSync("./node_modules/.bin/wxt", ["build"], { encoding: "utf8" });
		if (build.status !== 0 || !existsSync(`${BUILD}/manifest.json`))
			throw new Error(`the build is red\n${build.stdout}${build.stderr}`);
		const { content_scripts: scripts } = JSON.parse(readFileSync(`${BUILD}/manifest.json`, "utf8"));
		const loaded = scripts.flatMap(({ js }) => js);
		if (!loaded.length) throw new Error("the build has no script for the pages of GitHub");
		const size = loaded.reduce((sum, file) => sum + statSync(`${BUILD}/${file}`).size, 0);
		if (size > MOST_BYTES)
			findings.push({
				file: "src/wiring/content.ts",
				message: `[weight] every page of GitHub loads ${size} bytes, the budget is ${MOST_BYTES}`,
			});
		const seen = new Set();
		for (const { code, text } of await Promise.all(RUNS.map(play))) {
			const red = [...text.matchAll(/✘\s+\d+ (\S+?):(\d+):(\d+) › (.*?)(?: \([\d.]+m?s\))?$/gm)];
			for (const [, file, line, column, title] of red)
				if (!seen.has(title) && seen.add(title)) findings.push({ file, line, column, message: `[mocked] ${title}` });
			if (code !== 0 && !red.length) throw new Error(`playwright did not run\n${text.slice(-1500)}`);
		}
	}
	finish(findings, {
		rule: "scenarios",
		fix: "make test_e2e plays them alone and says why.",
		summary: "two runs at the same time",
	});
}

await run(main);
