import { group } from "./pieces.ts";

export const FILE_START = "diff --git ";

const QUOTED_PAIR = /^("(?:\\.|[^"\\])*"|\S+) ("(?:\\.|[^"\\])*")$/;
const UNKNOWN_ESCAPE = 63;
const ESCAPES: Record<string, number> = {
	n: 10,
	t: 9,
	r: 13,
	'"': 34,
	"\\": 92,
	a: 7,
	b: 8,
	f: 12,
	v: 11,
};

export interface PathPair {
	oldPath: string;
	path: string;
}

export function pathsInGitHeader(row: string): PathPair {
	const rest = row.slice(FILE_START.length);
	const quoted = QUOTED_PAIR.exec(rest);
	if (quoted) return { oldPath: unquote(group(quoted, 1)).slice(2), path: unquote(group(quoted, 2)).slice(2) };
	const half = (rest.length - 1) / 2;
	const oldPath = rest.slice(2, half);
	const path = rest.slice(half + 3);
	if (oldPath === path) return { oldPath, path };
	const at = rest.lastIndexOf(" b/");
	return { oldPath: rest.slice(2, at), path: rest.slice(at + 3) };
}

export function headerPath(raw: string, prefix: string): string | null {
	const path = unquote(raw.replace(/[\t\r]+$/, ""));
	if (path === "/dev/null") return null;
	return path.startsWith(prefix) ? path.slice(2) : path;
}

export function unquote(raw: string): string {
	if (!raw.startsWith('"')) return raw;
	const encoder = new TextEncoder();
	const parts = raw.slice(1, -1).match(/\\[0-7]{3}|\\[\s\S]|\\|[^\\]+/g) ?? [];
	const bytes = parts.flatMap((part) => {
		if (part[0] !== "\\") return [...encoder.encode(part)];
		if (part.length === 4) return [Number.parseInt(part.slice(1), 8)];
		return [ESCAPES[part.slice(1)] ?? UNKNOWN_ESCAPE];
	});
	return new TextDecoder().decode(new Uint8Array(bytes));
}
