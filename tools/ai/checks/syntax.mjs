import { readFileSync } from "node:fs";
import { join, normalize } from "node:path";
import { SyntaxKind } from "typescript/ast";
import { listFiles, positionOf, parse as sourceOf, walk } from "./source.mjs";

export const testFiles = () => listFiles(["tests/**/*.ts"]).sort();

export function parse(path) {
	const text = readFileSync(path, "utf8");
	const source = sourceOf(path, text);
	const place = (node) => {
		const { line, column } = positionOf(text, node.getStart(source));
		return `${path}:${line}:${column}`;
	};
	return { source, place };
}

export function visit(source, enter) {
	const parents = new Map();
	walk(source, (node, parent) => {
		const above = parent ? [...(parents.get(parent) ?? []), parent] : [];
		parents.set(node, above);
		enter(node, above);
	});
}

export function imports(path, source) {
	const found = [];
	for (const statement of source.statements) {
		if (statement.kind !== SyntaxKind.ImportDeclaration) continue;
		const { text } = statement.moduleSpecifier;
		const from = text.startsWith(".") ? normalize(join(path, "..", text)) : text;
		const clause = statement.importClause;
		const allTypes = Boolean(clause?.isTypeOnly || clause?.phaseModifier === SyntaxKind.TypeKeyword);
		for (const item of clause?.namedBindings?.elements ?? [])
			found.push({ from, name: item.name.text, typeOnly: allTypes || Boolean(item.isTypeOnly) });
		if (!clause?.namedBindings?.elements) found.push({ from, name: "", typeOnly: allTypes });
	}
	return found;
}
