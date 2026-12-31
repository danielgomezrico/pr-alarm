import { SyntaxKind } from "typescript/ast";
import { run } from "./source.mjs";
import { imports, parse, testFiles, visit } from "./syntax.mjs";

const SUPPORT = "tests/support/";
const SKIPS = new Set(["skip", "only", "todo", "skipIf", "runIf", "fails"]);
const CLOCKS = new Set(["Date.now", "performance.now", "Atomics.wait", "vi.waitFor", "vi.waitUntil"]);
const TIMERS = new Set([
	"setTimeout",
	"setInterval",
	"setImmediate",
	"sleep",
	"waitForTimeout",
	"requestAnimationFrame",
]);
const OUTSIDE = /^(@playwright\/|(node:)?(http|https|net|child_process)$)/;
const FUNCTIONS = new Set([SyntaxKind.ArrowFunction, SyntaxKind.FunctionExpression, SyntaxKind.FunctionDeclaration]);
const TEST = /^(it|test|describe|suite|ctx|context|property|scenario)$/;

function nameOf(node) {
	if (node?.kind === SyntaxKind.Identifier) return node.text;
	if (node?.kind === SyntaxKind.PropertyAccessExpression) return `${nameOf(node.expression)}.${node.name.text}`;
	if (node?.kind === SyntaxKind.CallExpression) return nameOf(node.expression);
	return "";
}
function literal(node) {
	if (node?.kind === SyntaxKind.ParenthesizedExpression) return literal(node.expression);
	if (node?.kind === SyntaxKind.ArrayLiteralExpression) return node.elements.some(literal);
	return node?.kind === SyntaxKind.ObjectLiteralExpression && node.properties.length > 0;
}
function typeName(type) {
	if (type?.kind === SyntaxKind.ArrayType) return typeName(type.elementType);
	if (type?.kind === SyntaxKind.TypeOperator) return typeName(type.type);
	return type?.kind === SyntaxKind.TypeReference ? nameOf(type.typeName) : "";
}
function results(node) {
	if (node.body?.kind !== SyntaxKind.Block) return [node.body];
	return node.body.statements.filter((s) => s.kind === SyntaxKind.ReturnStatement).map((s) => s.expression);
}
const functionName = (node, parent) =>
	node.name?.text ??
	(parent?.kind === SyntaxKind.VariableDeclaration && parent.initializer === node ? nameOf(parent.name) : "");

function handmade(node) {
	if (node.kind === SyntaxKind.VariableDeclaration && literal(node.initializer)) return typeName(node.type);
	const isCast = node.kind === SyntaxKind.AsExpression || node.kind === SyntaxKind.SatisfiesExpression;
	if (isCast && literal(node.expression)) return typeName(node.type);
	if (FUNCTIONS.has(node.kind) && results(node).some(literal)) return typeName(node.type);
	return "";
}

function factsOf(path, source) {
	const fromSrc = imports(path, source).filter(({ from, name }) => from.startsWith("src/") && name);
	let faked = false;
	visit(source, (node) => {
		faked ||= node.kind === SyntaxKind.CallExpression && nameOf(node.expression) === "vi.useFakeTimers";
	});
	return {
		faked,
		isDriver: path.startsWith("tests/e2e/support/"),
		isMother: path.startsWith(SUPPORT),
		isTest: path.endsWith(".test.ts"),
		types: new Set(fromSrc.map(({ name }) => name)),
		values: new Set(fromSrc.filter(({ typeOnly }) => !typeOnly).map(({ name }) => name)),
		subjects: 0,
	};
}

const inSubject = (parents) =>
	parents.some((node, at) => FUNCTIONS.has(node.kind) && functionName(node, parents[at - 1]) === "subject");

const RULES = {
	"object-mothers"(node, _parents, { isMother, types }) {
		const type = handmade(node);
		return !isMother && types.has(type) && `${type} is built by hand: use its mother in ${SUPPORT}mothers`;
	},
	"one-subject"(node, parents, facts) {
		if (!facts.isTest) return false;
		if (FUNCTIONS.has(node.kind) && functionName(node, parents.at(-1)) === "subject")
			return ++facts.subjects > 1 && "a second subject in this file";
		const made = node.kind === SyntaxKind.NewExpression ? nameOf(node.expression) : "";
		return facts.values.has(made) && !inSubject(parents) && `new ${made} outside subject()`;
	},
	"no-sleeps"(node, _parents, { faked, isDriver }) {
		if (node.kind === SyntaxKind.ImportDeclaration && /^(node:)?timers(\/promises)?$/.test(node.moduleSpecifier.text))
			return `${node.moduleSpecifier.text} uses real time`;
		if (faked) return false;
		if (node.kind === SyntaxKind.NewExpression && nameOf(node.expression) === "Date" && !node.arguments?.length)
			return "new Date() uses real time";
		const name = node.kind === SyntaxKind.CallExpression ? nameOf(node.expression) : "";
		if (name === "expect.poll" && !isDriver) return "expect.poll belongs to the driver of the scenarios";
		return (CLOCKS.has(name) || TIMERS.has(name.split(".").at(-1))) && `${name} uses real time`;
	},
	"no-servers"(node, _parents, { isTest }) {
		const from = isTest && node.kind === SyntaxKind.ImportDeclaration ? node.moduleSpecifier.text : "";
		return OUTSIDE.test(from) && `${from} leaves this process`;
	},
	"no-skips"(node) {
		if (node.kind === SyntaxKind.PropertyAccessExpression && SKIPS.has(node.name.text))
			return TEST.test(nameOf(node).split(".")[0]) && `${nameOf(node)} hides a test`;
		if (node.kind !== SyntaxKind.CallExpression || !TEST.test(nameOf(node.expression).split(".")[0])) return false;
		const options = node.arguments.flatMap((a) => (a.kind === SyntaxKind.ObjectLiteralExpression ? a.properties : []));
		const hiding = options.find(({ name }) => SKIPS.has(name?.text));
		return hiding && `the option ${hiding.name.text} hides a test`;
	},
};

function main() {
	let count = 0;
	for (const path of testFiles()) {
		const { source, place } = parse(path);
		const facts = factsOf(path, source);
		visit(source, (node, parents) => {
			for (const [rule, find] of Object.entries(RULES)) {
				const message = find(node, parents, facts);
				if (!message) continue;
				console.log(`${place(node)} ${rule} ${message}`);
				count++;
			}
		});
	}
	process.exitCode = count ? 1 : 0;
}

await run(main);
