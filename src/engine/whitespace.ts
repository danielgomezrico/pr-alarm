import { extension, INDENTED } from "./languages.ts";
import type { Line } from "./types.ts";

const QUOTE = /["'`]/;
const STRING_OR_SPACE = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\s+/g;

type KeyedLine = { line: Line; key: string };

const withoutSpaces = (text: string): string =>
	QUOTE.test(text) ? text.replace(STRING_OR_SPACE, (part) => (/^\s/.test(part) ? "" : part)) : text.replace(/\s+/g, "");

export function markWhitespace(path: string, hunk: readonly Line[], blocks: readonly Line[][]): void {
	for (const line of hunk) if (!line.text.trim()) line.noise = "whitespace";
	if (INDENTED.has(extension(path))) return;
	for (const block of blocks) markBlock(block.filter((line) => !line.noise));
}

function markBlock(block: readonly Line[]): void {
	const keys = block.map((line) => ({ line, key: withoutSpaces(line.text) }));
	const added = keys.filter(({ line }) => line.kind === "add");
	const removed = keys.filter(({ line }) => line.kind === "del");
	const before = removed.map(({ key }) => key).join("");
	const after = added.map(({ key }) => key).join("");
	if (!before || !after) return;
	if (before === after) for (const line of block) line.noise = "whitespace";
	else pairRows(added, removed);
}

function pairRows(added: readonly KeyedLine[], removed: readonly KeyedLine[]): void {
	const pool = new Map<string, KeyedLine[]>();
	for (const row of removed) {
		const same = pool.get(row.key);
		if (same) same.push(row);
		else pool.set(row.key, [row]);
	}
	for (const { line, key } of added) {
		const twins = pool.get(key);
		const twin = twins?.at(-1);
		if (!twin || twin.line.text === line.text) continue;
		twins?.pop();
		line.noise = "whitespace";
		twin.line.noise = "whitespace";
	}
}
