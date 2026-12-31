import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { finish, listFiles, positionOf, run } from "./source.mjs";

const LIST = "tools/ai/variables.json";
const DOOR = "scripts/secrets/with_secrets.sh";
const CODE = ["**/*.{ts,tsx,js,mjs,py,sh,yml,yaml}", "**/Makefile", ".githooks/*"];
const EXCEPT = [
	"tools/ai/rules/**",
	"tools/ai/specs/**",
	"tools/ai/*.py",
	"tools/ai/checks/variables.mjs",
	"pnpm-lock.yaml",
];

const NODE = /process\.env(?:\.([A-Z][A-Z0-9_]*)|\[['"]([A-Z][A-Z0-9_]*)['"]\]|\[([^'"\]]+)\])/g;
const PYTHON = /os\.(?:environ(?:\.get)?[[(]|getenv\()['"]([A-Z][A-Z0-9_]*)['"]/g;
const SHELL = /\$\{([A-Z][A-Z0-9_]*)|\$([A-Z][A-Z0-9_]*)/g;
const MAKE = /\$\(([A-Z][A-Z0-9_]*)\)/g;
const OF_MAKE = new Set(["CURDIR", "MAKE", "MAKEFILE_LIST", "SHELL"]);
const REFERENCE = /op:\/\/([^/\s"'`]+)\//g;
const MANAGER = /(?:^|[\s;&|(])op\s+(?:read|run|inject|item|vault|document|signin)\b|['"]op['"]\s*,/g;

function readsOf(file, text) {
	if (/\.[mt]?[jt]sx?$/.test(file)) return [...text.matchAll(NODE)].map((m) => [m.index, m[1] ?? m[2], m[3]]);
	if (file.endsWith(".py")) return [...text.matchAll(PYTHON)].map((m) => [m.index, m[1]]);
	if (/\.sh$|^\.githooks\//.test(file)) {
		const own = new Set([...text.matchAll(/(?:^|[\s;(])([A-Z][A-Z0-9_]*)=/gm)].map((m) => m[1]));
		const needed = new Set([...text.matchAll(/\$\{([A-Z][A-Z0-9_]*):?[-?]/g)].map((m) => m[1]));
		const isOutside = ([, name]) => needed.has(name) || !own.has(name);
		return [...text.matchAll(SHELL)].map((m) => [m.index, m[1] ?? m[2]]).filter(isOutside);
	}
	if (file === "Makefile") {
		const help = text.split("\n").flatMap((line) => line.split(" ## ")[1] ?? []);
		const names = [
			...text.matchAll(/^([A-Z][A-Z0-9_]*)\s*\??=/gm),
			...help.join("\n").matchAll(/\b([A-Z][A-Z0-9_]*)=/g),
		];
		const given = new Set(names.map((m) => m[1]));
		return [...text.matchAll(MAKE)]
			.map((m) => [m.index, m[1]])
			.filter(([, name]) => !given.has(name) && !OF_MAKE.has(name));
	}
	return [];
}

function main() {
	const { vault, variables } = {
		vault: readFileSync("scripts/secrets/vault", "utf8").trim(),
		...JSON.parse(readFileSync(LIST, "utf8")),
	};
	const findings = [];
	const seen = new Set();
	const report = (file, text, at, message) => findings.push({ file, ...positionOf(text, at), message });
	if (vault !== "proj-pr-alarm") report("scripts/secrets/vault", vault, 0, "[vault] the vault is proj-pr-alarm");
	for (const [name, facts] of Object.entries(variables))
		if (!facts.for || !facts.from) report(LIST, "", 0, `[unlisted] ${name} needs "for" and "from"`);

	for (const file of listFiles(CODE, EXCEPT)) {
		if (!existsSync(file)) continue;
		const text = readFileSync(file, "utf8");
		for (const [at, name, computed] of readsOf(file, text)) {
			if (computed) report(file, text, at, `[unlisted] the name of a variable is computed: ${computed}`);
			else if (!Object.hasOwn(variables, name)) report(file, text, at, `[unlisted] ${name} is not in ${LIST}`);
			else seen.add(name);
		}
		if (file !== DOOR)
			for (const match of text.matchAll(MANAGER)) report(file, text, match.index, "[door] the manager is called here");
		for (const match of text.matchAll(REFERENCE))
			if (match[1] !== vault && !match[1].startsWith("$"))
				report(file, text, match.index, `[vault] ${match[1]} is another vault`);
	}
	for (const file of listFiles(["**/*.env", "**/.env", "**/.env.*", "**/.dev.vars*"])) {
		const text = readFileSync(file, "utf8");
		for (const match of text.matchAll(/^([A-Z][A-Z0-9_]*)=(.*)$/gm)) {
			const [, name, value] = match;
			const isSet = file === `scripts/secrets/${basename(file)}`;
			if (!isSet || !value.startsWith("op://"))
				report(file, text, match.index, `[value] ${name} holds a value, not a reference`);
			else if (!value.startsWith(`op://${vault}/`))
				report(file, text, match.index, `[vault] ${name} is in another vault`);
			else if (!Object.hasOwn(variables, name)) report(file, text, match.index, `[unlisted] ${name} is not in ${LIST}`);
			else seen.add(name);
		}
	}
	for (const name of Object.keys(variables))
		if (!seen.has(name)) report(LIST, "", 0, `[unlisted] nobody reads ${name}`);
	finish(findings, {
		rule: "variables",
		fix: `name the variable in ${LIST} with what it is for and where it comes from. A key is a reference op://${vault}/<item>/<field> in scripts/secrets/<set>.env, and only ${DOOR} opens it.`,
		summary: `${Object.keys(variables).length} variables`,
	});
}

await run(main);
