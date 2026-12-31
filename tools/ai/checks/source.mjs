import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { matchesGlob, resolve } from "node:path";
import { API } from "typescript/sync";

export function listFiles(globs, except = []) {
	const known = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
		encoding: "utf8",
		maxBuffer: 1 << 26,
	});
	const deleted = new Set(execFileSync("git", ["ls-files", "-z", "--deleted"], { encoding: "utf8" }).split("\0"));
	return [...new Set(known.split("\0"))].filter(
		(file) =>
			file &&
			!deleted.has(file) &&
			globs.some((glob) => matchesGlob(file, glob)) &&
			!except.some((glob) => matchesGlob(file, glob)),
	);
}

let api;
export function parse(file, text = readFileSync(file, "utf8")) {
	api ??= new API({ cwd: process.cwd() });
	return api.createSourceFile(resolve(file), text).sourceFile;
}

export function walk(node, visit, parent) {
	if (visit(node, parent) === false) return;
	node.forEachChild((child) => {
		walk(child, visit, node);
	});
}

export function positionOf(text, offset) {
	const before = text.slice(0, offset);
	return { line: before.split("\n").length, column: offset - before.lastIndexOf("\n") };
}

export function finish(findings, { rule, fix, summary }) {
	for (const { file, line = 1, column = 1, message } of findings) {
		console.log(`${file}:${line}:${column} ${rule} ${message}`);
	}
	if (findings.length) console.log(`\n${findings.length} ${rule}. Fix: ${fix}`);
	else console.log(`${rule}: ok${summary ? `, ${summary}` : ""}`);
	process.exitCode = findings.length ? 1 : 0;
}

export async function run(main) {
	try {
		await main();
	} catch (error) {
		console.error(`crash: ${error.stack}`);
		process.exitCode = 2;
	}
}
