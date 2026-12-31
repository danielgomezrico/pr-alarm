import { readFileSync } from "node:fs";
import { SyntaxKind } from "typescript/ast";
import { finish, listFiles, parse, positionOf, run, walk } from "./source.mjs";

const LOGGER = /(?:^|\/)log\.ts$/;

function problemOf(node) {
	if (node.kind === SyntaxKind.CallExpression && node.expression.kind === SyntaxKind.ImportKeyword)
		return LOGGER.test(node.arguments[0]?.text ?? "") ? "the logger is imported while the page runs" : undefined;
	if (node.kind === SyntaxKind.ExportDeclaration)
		return LOGGER.test(node.moduleSpecifier?.text ?? "") ? "the logger is exported again" : undefined;
	if (node.kind !== SyntaxKind.ImportDeclaration || !LOGGER.test(node.moduleSpecifier.text)) return;
	const names = node.importClause?.namedBindings;
	if (names?.kind !== SyntaxKind.NamedImports) return "the logger is imported as one object";
	const renamed = names.elements.find((item) => item.propertyName);
	return renamed ? `${renamed.propertyName.text} is called ${renamed.name.text} here` : undefined;
}

function main() {
	const given = process.argv.slice(2);
	const files = given.length ? given : listFiles(["src/**/*.ts", "entrypoints/**/*.ts"], ["src/log/**"]);
	const findings = [];
	for (const file of files) {
		const text = readFileSync(file, "utf8");
		const source = parse(file, text);
		walk(source, (node) => {
			const message = problemOf(node);
			if (message) findings.push({ file, ...positionOf(text, node.getStart(source)), message });
		});
	}
	finish(findings, {
		rule: "log-names",
		fix: "import { d, e, w } from the log and call them by these names. In a catch, name the error `error`, so that e stays the logger.",
		summary: `${files.length} files`,
	});
}

await run(main);
