import { readFileSync } from "node:fs";
import { matchesGlob, resolve } from "node:path";
import { SyntaxKind } from "typescript/ast";
import { API } from "typescript/sync";
import { finish, listFiles, positionOf, run, walk } from "./source.mjs";

const rules = JSON.parse(readFileSync(new URL("./wrappers.json", import.meta.url), "utf8"));
const PROJECTS = ["tsconfig.json"];
const HOSTS = new Set(["globalThis", "window", "self", "top", "parent", "frames"]);
const HOST_TYPES =
	/^(?:Window|WindowOrWorkerGlobalScope|WorkerGlobalScope|ServiceWorkerGlobalScope|WindowLocalStorage|WindowSessionStorage|globalThis|__global)$/;
const PLATFORM = /\/(?:lib\.[\w.]+\.d\.ts|@types\/node\/.*|undici-types\/.*)$/;

const watched = new Map(rules.globals.flatMap((rule) => rule.names.map((name) => [name, rule.files])));
const allowed = (files, file) => files.some((glob) => matchesGlob(file, glob));
const matchesName = (rule, specifier) =>
	rule.name.endsWith("*")
		? specifier.startsWith(rule.name.slice(0, -1))
		: specifier === rule.name || specifier.startsWith(`${rule.name}/`);

function platformSymbol(symbol) {
	const handles = symbol?.declarations ?? [];
	if (!handles.length || !handles.every((handle) => PLATFORM.test(handle.path))) return false;
	const owner = symbol.getParent();
	return !owner || HOST_TYPES.test(owner.name);
}

function hostExpression(node) {
	if (node.kind === SyntaxKind.ParenthesizedExpression || node.kind === SyntaxKind.AsExpression) {
		return hostExpression(node.expression);
	}
	return node.kind === SyntaxKind.Identifier && HOSTS.has(node.text);
}

const literalText = (node) =>
	node?.kind === SyntaxKind.StringLiteral || node?.kind === SyntaxKind.NoSubstitutionTemplateLiteral
		? node.text
		: undefined;

function specifierOf(node) {
	if (node.kind === SyntaxKind.ImportDeclaration || node.kind === SyntaxKind.ExportDeclaration) {
		return literalText(node.moduleSpecifier);
	}
	if (node.kind === SyntaxKind.CallExpression) {
		const callee = node.expression;
		const loads =
			callee.kind === SyntaxKind.ImportKeyword || (callee.kind === SyntaxKind.Identifier && callee.text === "require");
		return loads ? literalText(node.arguments[0]) : undefined;
	}
	if (node.kind === SyntaxKind.ImportType) return literalText(node.argument?.literal);
}

const NAMES_ONLY = new Set([
	SyntaxKind.PropertyAssignment,
	SyntaxKind.PropertySignature,
	SyntaxKind.PropertyDeclaration,
	SyntaxKind.MethodDeclaration,
	SyntaxKind.MethodSignature,
	SyntaxKind.GetAccessor,
	SyntaxKind.SetAccessor,
	SyntaxKind.EnumMember,
]);

function globalAt(node, parent, checker) {
	if (node.kind === SyntaxKind.ElementAccessExpression) {
		const name = literalText(node.argumentExpression);
		if (!watched.has(name)) return;
		if (hostExpression(node.expression)) return name;
		return platformSymbol(checker.getSymbolAtLocation(node.argumentExpression)) ? name : undefined;
	}
	if (node.kind === SyntaxKind.BindingElement) {
		const key = node.propertyName ?? node.name;
		if (!watched.has(key?.text)) return;
		const holder = parent?.parent;
		const from = holder?.kind === SyntaxKind.VariableDeclaration ? holder.initializer : undefined;
		if (from && hostExpression(from)) return key.text;
		return platformSymbol(checker.getSymbolAtLocation(key)) ? key.text : undefined;
	}
	if (node.kind !== SyntaxKind.Identifier || !watched.has(node.text)) return;
	if (parent.kind === SyntaxKind.BindingElement) return;
	if (NAMES_ONLY.has(parent.kind) && parent.name === node) return;
	if (
		parent.kind === SyntaxKind.PropertyAccessExpression &&
		parent.name === node &&
		hostExpression(parent.expression)
	) {
		return node.text;
	}
	const symbol =
		parent.kind === SyntaxKind.ShorthandPropertyAssignment
			? checker.getShorthandAssignmentValueSymbol(parent)
			: checker.getSymbolAtLocation(node);
	return platformSymbol(symbol) ? node.text : undefined;
}

function main() {
	const given = process.argv.slice(2);
	const files = new Set(
		(given.length ? given : listFiles(["src/**/*.ts", "entrypoints/**/*.ts", "tests/**/*.ts", "*.config.ts"])).map(
			(f) => resolve(f),
		),
	);
	const api = new API({ cwd: process.cwd() });
	const snapshot = api.createSnapshot({ openProjects: PROJECTS.map((path) => resolve(path)) });
	const findings = [];
	const seen = new Set();
	for (const project of snapshot.getProjects()) {
		for (const path of files) {
			const source = project.program.getSourceFile(path);
			if (!source || seen.has(path)) continue;
			seen.add(path);
			const file = path.slice(process.cwd().length + 1);
			const text = source.text;
			const report = (node, message) => findings.push({ file, ...positionOf(text, node.getStart(source)), message });
			walk(source, (node, parent) => {
				const specifier = specifierOf(node);
				if (specifier && !/^[./]/.test(specifier)) {
					const rule = rules.packages.find((candidate) => matchesName(candidate, specifier));
					if (!rule) report(node, `[package] ${specifier} has no wrapper: add one and list it in wrappers.json`);
					else if (!allowed(rule.files, file))
						report(node, `[package] ${specifier} belongs only in ${rule.files.join(", ")}`);
				}
				const name = globalAt(node, parent, project.checker);
				if (name && !allowed(watched.get(name), file)) {
					report(node, `[global] ${name} belongs only in ${watched.get(name).join(", ")}`);
				}
			});
		}
	}
	for (const path of files) {
		if (!seen.has(path)) throw new Error(`${path} is in no tsconfig, so it was not checked`);
	}
	finish(findings, {
		rule: "wrapped",
		fix: "import the wrapper instead of the package or the global. A missing function goes into the wrapper, with our own names and types.",
		summary: `${files.size} files`,
	});
}

await run(main);
