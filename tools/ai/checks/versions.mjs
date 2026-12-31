import { existsSync, readFileSync } from "node:fs";
import { finish, listFiles, positionOf, run } from "./source.mjs";

const EXACT = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/;
const SECOND_HOLDERS = [".nvmrc", ".node-version", ".tool-versions", "mise.toml", ".mise.toml", ".npmrc"];
const UPDATE_BOTS = [".github/dependabot.{yml,yaml}", "**/renovate.json*", "**/.renovaterc*"];
const MOVING = [
	[/^\s*(?:- )?uses: (?!\S+@[0-9a-f]{40}\b)(?!\.\/).*$/gm, "[version] an action needs the hash of its commit"],
	[/^\s*runs-on: .*latest.*$/gm, "[version] this machine image moves"],
	[/^\s*(?:- )?(?:node|pnpm)?-?version: .*$/gm, "[toolchain] package.json holds this version already"],
];
const LOOSE = [
	[/\b(?:npx|bunx|pnpm dlx|pnpx)\s+(?!\S+@\d+\.\d+\.\d+)\S+/g, "[version] this takes the newest version"],
	[/\bpnpm install\b(?!.*--frozen-lockfile)/g, "[version] this install may write the lock file: add --frozen-lockfile"],
	[
		/^(?:\t@?|\s*)(?:node|tsc|vitest|wxt|biome|playwright|stryker|knip)\s.*$/gm,
		"[toolchain] this takes the tool of the machine: use pnpm exec",
	],
];

function manifest(report) {
	const text = readFileSync("package.json", "utf8");
	const {
		dependencies = {},
		devDependencies = {},
		optionalDependencies = {},
		packageManager = "",
		devEngines,
		engines,
	} = JSON.parse(text);
	const at = (needle) => positionOf(text, Math.max(text.indexOf(needle), 0));
	for (const [name, version] of Object.entries({ ...dependencies, ...devDependencies, ...optionalDependencies }))
		if (!EXACT.test(version))
			report("package.json", at(`"${name}"`), `[version] ${name} has "${version}": write one exact version`);
	if (!/^pnpm@\d+\.\d+\.\d+/.test(packageManager))
		report("package.json", at('"packageManager"'), "[toolchain] packageManager needs pnpm@ and an exact version");
	const { name, version, onFail } = devEngines?.runtime ?? {};
	if (name !== "node" || !EXACT.test(version ?? "") || onFail !== "download")
		report("package.json", at('"runtime"'), "[toolchain] devEngines.runtime needs an exact node with onFail download");
	if (engines) report("package.json", at('"engines"'), "[toolchain] devEngines holds the version of Node already");
}

function main() {
	const findings = [];
	const report = (file, place, message) => findings.push({ file, ...place, message });
	manifest(report);
	if (!listFiles(["pnpm-lock.yaml"]).length) report("pnpm-lock.yaml", {}, "[version] the lock file is not in git");
	for (const file of SECOND_HOLDERS)
		if (existsSync(file)) report(file, {}, "[toolchain] package.json holds the versions: remove this file");
	for (const file of listFiles(UPDATE_BOTS)) report(file, {}, "[version] a version changes only with make deps_update");
	const read = (globs, shapes) => {
		for (const file of listFiles(globs)) {
			const text = readFileSync(file, "utf8");
			for (const [shape, message] of shapes)
				for (const { index } of text.matchAll(shape))
					report(file, positionOf(text, text.slice(index).search(/\S/) + index), message);
		}
	};
	read([".github/workflows/*.{yml,yaml}"], MOVING);
	read(["Makefile", "scripts/**/*.sh", ".githooks/*", ".github/workflows/*.{yml,yaml}"], LOOSE);
	finish(findings, {
		rule: "versions",
		fix: "package.json and pnpm-lock.yaml hold every version. make deps_update changes them.",
	});
}

await run(main);
