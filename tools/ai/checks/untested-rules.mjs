import { ruleFiles } from "./rule-files.mjs";
import { finish, run } from "./source.mjs";
import { imports, parse, testFiles } from "./syntax.mjs";

const PROPERTY = "tests/support/property.ts";

function main() {
	const readBy = new Map(
		testFiles().map((path) => [path, imports(path, parse(path).source).filter(({ typeOnly }) => !typeOnly)]),
	);
	const covered = new Set(
		[...readBy.values()]
			.filter((list) => list.some(({ from, name }) => from === PROPERTY && name === "property"))
			.flatMap((list) => list.flatMap(({ from }) => [from, ...(readBy.get(from) ?? []).map((next) => next.from)])),
	);
	const files = ruleFiles();
	finish(
		files.filter((file) => !covered.has(file)).map((file) => ({ file, message: "no property test imports this file" })),
		{
			rule: "property-tests",
			fix: "write in tests/properties what holds for any input, with one example.",
			summary: `${files.length} rule files`,
		},
	);
}

await run(main);
