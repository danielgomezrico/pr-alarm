import { readFileSync } from "node:fs";
import { matchesGlob } from "node:path";
import { SyntaxKind } from "typescript/ast";
import { finish, listFiles, parse, positionOf, run, walk } from "./source.mjs";

const WIRING = ["src/wiring/background.ts", "src/wiring/content.ts", "src/wiring/settings.ts"];
const MAY_BUILD = [...WIRING, "src/platform/**"];
const PLAIN = new Set(["Set", "Map", "WeakMap", "WeakSet", "RegExp", "Date", "URL", "Intl"]);
const isIn = (file, globs) => globs.some((glob) => matchesGlob(file, glob));

function namesBuiltByTheWiring() {
	const names = new Set();
	for (const file of WIRING)
		walk(parse(file), (node) => {
			if (node.kind !== SyntaxKind.ImportDeclaration) return;
			for (const item of node.importClause?.namedBindings?.elements ?? [])
				if (!item.isTypeOnly) names.add((item.propertyName ?? item.name).text);
			return false;
		});
	return names;
}

const rootOf = (node) => (node.kind === SyntaxKind.PropertyAccessExpression ? rootOf(node.expression) : node);
const isExported = (node) => node.modifiers?.some((modifier) => modifier.kind === SyntaxKind.ExportKeyword);

function nameTaken(node) {
	if (node.kind === SyntaxKind.PropertyAccessExpression) return node.name;
	const isValueImport = node.kind === SyntaxKind.ImportSpecifier && !node.isTypeOnly;
	if (isValueImport || node.kind === SyntaxKind.BindingElement) return node.propertyName ?? node.name;
}

function builtInstances(statement) {
	if (statement.kind !== SyntaxKind.VariableStatement || !isExported(statement)) return [];
	return statement.declarationList.declarations.filter(
		({ initializer }) =>
			initializer?.kind === SyntaxKind.NewExpression && !PLAIN.has(rootOf(initializer.expression).text),
	);
}

function main() {
	const built = namesBuiltByTheWiring();
	const files = process.argv.slice(2).length
		? process.argv.slice(2)
		: listFiles(["src/**/*.ts", "entrypoints/**/*.ts"]);
	const findings = [];
	for (const file of files) {
		const text = readFileSync(file, "utf8");
		const source = parse(file, text);
		const report = (node, message) => findings.push({ file, ...positionOf(text, node.getStart(source)), message });
		for (const statement of source.statements)
			for (const { name } of builtInstances(statement)) report(name, `[global-instance] ${name.text} is one for all`);
		if (isIn(file, MAY_BUILD)) continue;
		walk(source, (node) => {
			const isTypeImport = node.kind === SyntaxKind.ImportDeclaration && node.importClause?.isTypeOnly;
			if (isTypeImport || node.kind === SyntaxKind.ImportType) return false;
			const taken = nameTaken(node);
			if (taken && built.has(taken.text)) report(node, `[own-instance] ${taken.text} is built by the wiring`);
		});
	}
	finish(findings, {
		rule: "services",
		fix: "take the service as a parameter. The entry points get it from src/wiring/, which builds it.",
		summary: `${files.length} files, ${built.size} makers`,
	});
}

await run(main);
