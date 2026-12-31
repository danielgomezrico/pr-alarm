import { readFileSync } from "node:fs";
import { SyntaxKind } from "typescript/ast";
import { finish, listFiles, parse, positionOf, run, walk } from "./source.mjs";

const FUNCTIONS = new Set([SyntaxKind.ArrowFunction, SyntaxKind.FunctionExpression]);

const names = (body, name) => {
	let found = false;
	walk(body, (node) => {
		found ||= node.kind === SyntaxKind.Identifier && node.text === name;
	});
	return found;
};

function losesIt(body, declared) {
	if (!declared?.name) return true;
	return declared.name.kind === SyntaxKind.Identifier && !names(body, declared.name.text);
}

function handlerOf(call) {
	const { text } = call.expression.name;
	if (text === "catch") return call.arguments[0];
	if (text === "then") return call.arguments[1];
}

function lost(node) {
	if (node.kind === SyntaxKind.CatchClause) return losesIt(node.block, node.variableDeclaration);
	if (node.kind !== SyntaxKind.CallExpression || node.expression.kind !== SyntaxKind.PropertyAccessExpression) return;
	const handler = handlerOf(node);
	if (!handler || !FUNCTIONS.has(handler.kind)) return;
	return losesIt(handler.body, handler.parameters[0]);
}

function main() {
	const given = process.argv.slice(2);
	const files = given.length ? given : listFiles(["src/**/*.ts", "entrypoints/**/*.ts"]);
	const findings = [];
	for (const file of files) {
		const text = readFileSync(file, "utf8");
		const source = parse(file, text);
		walk(source, (node) => {
			if (lost(node))
				findings.push({ file, ...positionOf(text, node.getStart(source)), message: "this failure leaves no trace" });
		});
	}
	finish(findings, {
		rule: "lost-error",
		fix: "name the error and pass it to monitoring.failed('<what>.<step>', error), or to d(…) when it is expected.",
		summary: `${files.length} files`,
	});
}

await run(main);
