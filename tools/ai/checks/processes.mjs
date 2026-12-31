import { readFileSync } from "node:fs";
import { finish, listFiles, positionOf, run } from "./source.mjs";

const ASKS = {
	shell: /(?:^|[\s;&|])(?:read\s+(?:-\w+\s+)*-p|select\s+\w+\s+in)\b/gm,
	script: /\b(?:readline\.|createInterface\(|prompt\(|input\()/g,
};
const FENCE = /```(?:bash|sh|console)\n([\s\S]*?)```/g;
const DOORS = /^(?:make|bd|git|cd)\b/;

function main() {
	const findings = [];
	for (const file of listFiles(["scripts/**", ".githooks/*", "Makefile"])) {
		const text = readFileSync(file, "utf8");
		const shape = /\.(?:js|mjs|ts|py)$/.test(file) ? ASKS.script : ASKS.shell;
		for (const { index } of text.matchAll(shape))
			findings.push({ file, ...positionOf(text, index), message: "this waits for a person" });
	}
	for (const file of listFiles(
		["*.md", "docs/**/*.md"],
		["docs/specs/README.md", "docs/specs/tasks.md", "docs/ai/**"],
	)) {
		const text = readFileSync(file, "utf8");
		for (const block of text.matchAll(FENCE)) {
			let at = block.index + block[0].indexOf("\n") + 1;
			for (const line of block[1].split("\n")) {
				if (line.trim() && !DOORS.test(line.trim()))
					findings.push({ file, ...positionOf(text, at), message: `"${line.trim()}" is no make command` });
				at += line.length + 1;
			}
		}
	}
	finish(findings, {
		rule: "processes",
		fix: "make it one command of the Makefile. It takes an answer as a variable (NAME=…) and never asks.",
	});
}

await run(main);
