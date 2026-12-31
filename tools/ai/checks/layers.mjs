import { readFileSync } from "node:fs";
import { matchesGlob } from "node:path";
import { cruise } from "dependency-cruiser";
import { finish, listFiles, positionOf, run } from "./source.mjs";

const TABLE = new URL("../layers.json", import.meta.url);
const SOURCES = [
	"src/**/*.ts",
	"entrypoints/**/*.{ts,css,html}",
	"*.config.ts",
	"scripts/**/*.{ts,js}",
	"tests/**/*.ts",
];
const CODE = /\.tsx?$/;

const layers = JSON.parse(readFileSync(TABLE, "utf8"));
const byName = new Map(layers.map((layer) => [layer.name, layer]));
const ALL = "*";
const shared = layers.filter((layer) => layer.seen_by_all).map((layer) => layer.name);
const layerOf = (file) => layers.find((layer) => layer.files.some((glob) => matchesGlob(file, glob)));
const moduleOf = (layer, file) => (layer.module ? new RegExp(layer.module).exec(file)?.[1] : undefined);

function checkTable() {
	for (const layer of layers) {
		if (layer.may_use.includes(ALL)) continue;
		for (const used of layer.may_use) {
			if (!byName.has(used)) throw new Error(`layers.json: ${layer.name} may_use the unknown layer ${used}`);
			if (used === layer.name) throw new Error(`layers.json: ${layer.name} lists itself in may_use`);
		}
	}
	const visit = (name, path) => {
		if (path.includes(name)) throw new Error(`layers.json: the layers form a cycle: ${[...path, name].join(" -> ")}`);
		const next = byName.get(name).may_use.filter((used) => !byName.get(used)?.may_use.includes(ALL) && used !== ALL);
		for (const used of next) visit(used, [...path, name]);
	};
	for (const layer of layers) visit(layer.name, []);
}

function place(file, specifier) {
	const text = readFileSync(file, "utf8");
	const at = Math.max(text.indexOf(`'${specifier}'`), text.indexOf(`"${specifier}"`));
	return { file, ...positionOf(text, Math.max(at, 0)) };
}

function crossing(file, dependency) {
	const from = layerOf(file);
	const to = layerOf(dependency.resolved);
	if (!from || !to) return;
	const arrow = `${from.name} -> ${to.name}`;
	if (from === to) {
		const [a, b] = [moduleOf(from, file), moduleOf(to, dependency.resolved)];
		if (a && b && a !== b)
			return `[module] ${from.name}/${a} -> ${to.name}/${b}: move the shared part to a layer below`;
		return;
	}
	if (from.may_use.includes(ALL)) return;
	const allowed = [...from.may_use, ...shared];
	if (allowed.includes(to.name)) return;
	return `[crossing] ${arrow} (${dependency.resolved}): ${from.name} may use only ${allowed.join(", ") || "nothing"}`;
}

async function main() {
	checkTable();
	const files = listFiles(SOURCES);
	const { output } = await cruise(
		files.filter((file) => CODE.test(file)),
		{
			ruleSet: { forbidden: [{ name: "cycle", severity: "error", from: {}, to: { circular: true } }] },
			validate: true,
			tsPreCompilationDeps: true,
			doNotFollow: { path: "node_modules" },
			enhancedResolveOptions: {
				exportsFields: ["exports"],
				conditionNames: ["import", "types", "default"],
				extensions: [".ts", ".mjs", ".js"],
			},
		},
	);
	const findings = files
		.filter((file) => !layerOf(file))
		.map((file) => ({ file, message: "[no-layer] this file is in no layer: move it into the folder of a layer" }));
	for (const { source, dependencies } of output.modules) {
		if (!files.includes(source)) continue;
		for (const dependency of dependencies) {
			const message = crossing(source, dependency);
			if (message) findings.push({ ...place(source, dependency.module), message });
			if (dependency.couldNotResolve && !/^node:/.test(dependency.module)) {
				findings.push({
					...place(source, dependency.module),
					message: `[unresolved] ${dependency.module}: no such file or package`,
				});
			}
		}
	}
	const seen = new Set();
	for (const { from, cycle } of output.summary.violations.filter((violation) => violation.rule.name === "cycle")) {
		const members = cycle.map((step) => step.name);
		const key = [...members].sort().join("|");
		if (seen.has(key)) continue;
		seen.add(key);
		const message = `[cycle] ${[from, ...members].join(" -> ")}: move what they share into a file that imports neither`;
		findings.push({ file: from, message });
	}
	finish(findings, {
		rule: "layer",
		fix: "pass the value in as a parameter from a layer that may use both, or move the code to the layer that owns it. Do not widen layers.json to pass.",
		summary: `${files.length} files, ${layers.length} layers`,
	});
}

await run(main);
