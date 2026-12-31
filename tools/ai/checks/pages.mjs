import { readFileSync } from "node:fs";
import { SyntaxKind } from "typescript/ast";
import { finish, listFiles, parse, positionOf, run, walk } from "./source.mjs";

const PAGES = "src/core/pages.ts";
const ADDRESS_BAR = "src/platform/address-bar.ts";
const MOVES = /^(popstate|hashchange|pushState|replaceState)$/;
const isText = (node) =>
	node?.kind === SyntaxKind.StringLiteral || node?.kind === SyntaxKind.NoSubstitutionTemplateLiteral;

function addresses() {
	const found = new Set();
	walk(parse(PAGES), (node, parent) => {
		const isValue = parent?.kind === SyntaxKind.VariableDeclaration || parent?.kind === SyntaxKind.PropertyAssignment;
		if (isText(node) && isValue && node.text.length > 1) found.add(node.text.replaceAll("/", ""));
	});
	if (!found.size) throw new Error(`no address in ${PAGES}`);
	return found;
}

function main() {
	const known = addresses();
	const given = process.argv.slice(2);
	const files = given.length ? given : listFiles(["src/**/*.ts", "entrypoints/**/*.ts"], [PAGES, ADDRESS_BAR]);
	const findings = [];
	for (const file of files) {
		const text = readFileSync(file, "utf8");
		const source = parse(file, text);
		const report = (node, message) => findings.push({ file, ...positionOf(text, node.getStart(source)), message });
		walk(source, (node) => {
			if (isText(node) && node.text.split(/[/?&=#]/).some((part) => known.has(part)) && /^[/?]/.test(node.text))
				report(node, "an address is written here");
			if (isText(node) && MOVES.test(node.text)) report(node, "the address is followed here");
		});
	}
	finish(findings, {
		rule: "pages",
		fix: `go with router.go({ name, … }). Pages and what each needs: ${PAGES}.`,
		summary: `${files.length} files, ${known.size} addresses`,
	});
}

await run(main);
