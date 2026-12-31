import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, matchesGlob } from "node:path";
import { finish, listFiles, positionOf, run } from "./source.mjs";

const rules = JSON.parse(readFileSync(new URL("./wrappers.json", import.meta.url), "utf8"));
const SOURCES = ["src/**/*.ts"];
const PLATFORM_TYPES =
	/\b(?:WebSocket|RTC[A-Z]\w+|Storage|IDB\w+|CacheStorage|Response|RequestInit|Navigator|Location|History)\b/g;

const isFramework = (specifier) =>
	rules.frameworks.some((name) => specifier === name || specifier.startsWith(`${name}/`));

function declarations(out) {
	try {
		execFileSync(
			"node_modules/.bin/tsc",
			[
				"-p",
				"tsconfig.json",
				"--noEmit",
				"false",
				"--declaration",
				"--emitDeclarationOnly",
				"--rootDir",
				".",
				"--outDir",
				out,
			],
			{ encoding: "utf8", stdio: "pipe" },
		);
	} catch (error) {
		if (!existsSync(join(out, "src"))) throw new Error(`tsc wrote no declarations: ${error.stdout}`);
	}
}

function main() {
	const out = mkdtempSync(join(tmpdir(), "surface-"));
	const findings = [];
	const wrappers = listFiles(SOURCES).filter((file) =>
		[...rules.packages, ...rules.globals].some((rule) => rule.files.some((glob) => matchesGlob(file, glob))),
	);
	try {
		declarations(out);
		for (const file of wrappers) {
			const surface = readFileSync(join(out, file.replace(/\.ts$/, ".d.ts")), "utf8");
			const text = readFileSync(file, "utf8");
			const lineOf = (needle) => positionOf(text, Math.max(text.indexOf(needle), 0));
			for (const [, star, specifier] of surface.matchAll(
				/^export (\*|\{[^}]*\}|type \{[^}]*\}) from ['"]([^'"./][^'"]*)['"]/gm,
			)) {
				if (star !== "*" && isFramework(specifier)) continue;
				findings.push({
					file,
					...lineOf(specifier),
					message: `[re-export] ${star === "*" ? "everything" : star} of ${specifier}: export our own functions instead`,
				});
			}
			const imported = [
				...surface.matchAll(/^import .* from ['"]([^'"./][^'"]*)['"]|\bimport\(['"]([^'"./][^'"]*)['"]\)/gm),
			];
			for (const specifier of new Set(imported.map((match) => match[1] ?? match[2]))) {
				findings.push({
					file,
					...lineOf(specifier),
					message: `[foreign-type] a type of ${specifier} is in the public signature: declare our own type`,
				});
			}
			const platform = new Set(surface.match(PLATFORM_TYPES) ?? []);
			for (const name of platform) {
				findings.push({
					file,
					...lineOf(name),
					message: `[platform-type] ${name} is in the public signature: return plain data or our own type`,
				});
			}
		}
	} finally {
		rmSync(out, { recursive: true, force: true });
	}
	finish(findings, {
		rule: "wrapper-surface",
		fix: "a wrapper exports our own names with our own types, so the package can be replaced in one file.",
		summary: `${wrappers.length} wrappers`,
	});
}

await run(main);
