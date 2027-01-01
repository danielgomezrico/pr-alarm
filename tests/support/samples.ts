import { readFileSync } from "node:fs";

const SPLIT_KEY = "|~|";

export const samplesOf = (name: string): [input: never, result: string][] =>
	JSON.parse(
		readFileSync(new URL(`../engine/samples/${name}.json`, import.meta.url), "utf8").replaceAll(SPLIT_KEY, ""),
	);
