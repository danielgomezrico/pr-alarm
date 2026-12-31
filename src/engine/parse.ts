import { FILE_START, headerPath, pathsInGitHeader, unquote } from "./git-paths.ts";
import type { DiffFile, DiffLine, Hunk, ParsedDiff } from "./types.ts";

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)$/;

interface Header {
	file: DiffFile;
	hasContentRows: boolean;
	hasIndexRow: boolean;
	changesModeOrName: boolean;
}

const HEADER_ROWS: readonly (readonly [start: string, read: (header: Header, rest: string) => void])[] = [
	["index ", (header) => set(header, { hasIndexRow: true })],
	["new file mode", ({ file }) => set(file, { status: "added" })],
	["deleted file mode", ({ file }) => set(file, { status: "deleted" })],
	["rename from ", ({ file }, rest) => set(file, { oldPath: unquote(rest), status: "renamed" })],
	[
		"rename to ",
		(header, rest) => {
			header.file.path = unquote(rest);
			header.changesModeOrName = true;
		},
	],
	["new mode ", (header) => set(header, { changesModeOrName: true })],
	["copy to ", (header) => set(header, { changesModeOrName: true })],
	["Binary files ", ({ file }) => set(file, { binary: true })],
	["GIT binary patch", ({ file }) => set(file, { binary: true })],
	[
		"--- ",
		(header, rest) => {
			header.hasContentRows = true;
			header.file.oldPath = headerPath(rest, "a/") || header.file.oldPath;
		},
	],
	["+++ ", ({ file }, rest) => set(file, { path: headerPath(rest, "b/") || file.path })],
];

function set<T extends object>(target: T, values: Partial<T>): void {
	Object.assign(target, values);
}

export function parseDiff(text: string): ParsedDiff {
	if (!text.trim()) return { files: [], problem: "The diff is empty" };
	if (!text.startsWith(FILE_START)) return { files: [], problem: "The response is not a diff" };

	const rows = text.split("\n");
	if (rows.at(-1) === "") rows.pop();

	const files: DiffFile[] = [];
	let at = 0;
	while (at < rows.length) {
		if (!rows[at]?.startsWith(FILE_START)) return { files, problem: `Unexpected content at diff line ${at + 1}` };
		const { file, next } = readFile(rows, at);
		files.push(file);
		if (next === null) return { files, problem: `The diff is cut off in ${file.path}` };
		at = next;
	}
	return { files, problem: null };
}

function readFile(rows: string[], start: number): { file: DiffFile; next: number | null } {
	const { header, next } = readHeader(rows, start);
	const { file } = header;
	let at = next;
	while (rows[at]?.startsWith("@@ ")) {
		const read = readHunk(rows, at);
		if (!read) return { file, next: null };
		file.hunks.push(read.hunk);
		at = read.next;
	}
	const isCutOff = expectsHunks(header) && !file.binary && file.hunks.length === 0;
	return { file, next: isCutOff ? null : at };
}

const expectsHunks = ({ file, hasContentRows, hasIndexRow, changesModeOrName }: Header): boolean =>
	hasContentRows || (hasIndexRow && !changesModeOrName && file.status === "modified");

function readHeader(rows: string[], start: number): { header: Header; next: number } {
	const paths = pathsInGitHeader(rows[start] ?? "");
	const header: Header = {
		file: { ...paths, status: "modified", binary: false, hunks: [] },
		hasContentRows: false,
		hasIndexRow: false,
		changesModeOrName: false,
	};
	let at = start + 1;
	for (; at < rows.length; at++) {
		const row = rows[at] ?? "";
		if (row.startsWith(FILE_START) || row.startsWith("@@ ")) break;
		const known = HEADER_ROWS.find(([begin]) => row.startsWith(begin));
		if (known) known[1](header, row.slice(known[0].length));
	}
	return { header, next: at };
}

interface RowsLeft {
	oldLine: number;
	oldLeft: number;
	newLine: number;
	newLeft: number;
}

function readHunk(rows: string[], start: number): { hunk: Hunk; next: number } | null {
	const found = HUNK.exec(rows[start] ?? "");
	if (!found) return null;
	const left: RowsLeft = {
		oldLine: Number(found[1]),
		oldLeft: Number(found[2] ?? 1),
		newLine: Number(found[3]),
		newLeft: Number(found[4] ?? 1),
	};
	const lines: DiffLine[] = [];
	let at = start + 1;
	for (; left.oldLeft > 0 || left.newLeft > 0; at++) {
		const row = rows[at];
		if (row === undefined) return null;
		if (row[0] === "\\") continue;
		const line = readRow(row, left);
		if (!line) return null;
		lines.push(line);
	}
	while (rows[at]?.startsWith("\\")) at++;
	return { hunk: { section: found[5] ?? "", lines }, next: at };
}

function readRow(row: string, left: RowsLeft): DiffLine | null {
	const text = row.endsWith("\r") ? row.slice(1, -1) : row.slice(1);
	const mark = row[0] ?? " ";
	if (mark === "+") {
		left.newLeft--;
		return { kind: "add", text, line: left.newLine++ };
	}
	if (mark === "-") {
		left.oldLeft--;
		return { kind: "del", text, line: left.oldLine++ };
	}
	if (mark !== " " && mark !== "\r") return null;
	left.oldLine++;
	left.oldLeft--;
	left.newLeft--;
	return { kind: "ctx", text, line: left.newLine++ };
}
