import type { DiffFile, DiffLine, Hunk, ParsedDiff } from "./types.ts";

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)$/;
const FILE_START = "diff --git ";

export function parseDiff(text: string): ParsedDiff {
	if (!text.trim()) return { files: [], problem: "The diff is empty" };
	if (!text.startsWith(FILE_START))
		return { files: [], problem: "The response is not a diff" };

	const rows = text.split("\n");
	if (rows.at(-1) === "") rows.pop();

	const files: DiffFile[] = [];
	let i = 0;
	while (i < rows.length) {
		const row = rows[i] ?? "";
		if (!row.startsWith(FILE_START))
			return { files, problem: `Unexpected content at diff line ${i + 1}` };
		const file = fileFromGitHeader(row);
		files.push(file);
		i++;

		let sawContentHeader = false;
		let modeOrRename = false;
		let sawIndex = false;
		for (; i < rows.length; i++) {
			const h = rows[i] ?? "";
			if (h.startsWith(FILE_START) || h.startsWith("@@ ")) break;
			if (h.startsWith("index ")) sawIndex = true;
			else if (h.startsWith("new file mode")) file.status = "added";
			else if (h.startsWith("deleted file mode")) file.status = "deleted";
			else if (h.startsWith("rename from ")) {
				file.oldPath = unquote(h.slice(12));
				file.status = "renamed";
			} else if (h.startsWith("rename to ")) {
				file.path = unquote(h.slice(10));
				modeOrRename = true;
			} else if (h.startsWith("new mode ") || h.startsWith("copy to "))
				modeOrRename = true;
			else if (h.startsWith("Binary files ") || h === "GIT binary patch")
				file.binary = true;
			else if (h.startsWith("--- ")) {
				sawContentHeader = true;
				const p = headerPath(h.slice(4), "a/");
				if (p) file.oldPath = p;
			} else if (h.startsWith("+++ ")) {
				const p = headerPath(h.slice(4), "b/");
				if (p) file.path = p;
			}
		}

		while (rows[i]?.startsWith("@@ ")) {
			const read = readHunk(rows, i);
			if (!read)
				return { files, problem: `The diff is cut off in ${file.path}` };
			file.hunks.push(read.hunk);
			i = read.next;
		}

		const contentExpected =
			sawContentHeader ||
			(sawIndex && !modeOrRename && file.status === "modified");
		if (contentExpected && !file.binary && file.hunks.length === 0)
			return { files, problem: `The diff is cut off in ${file.path}` };
	}
	return { files, problem: null };
}

/** Row counts come from the hunk header, so content that looks like a header stays content. */
function readHunk(
	rows: string[],
	start: number,
): { hunk: Hunk; next: number } | null {
	const m = HUNK.exec(rows[start] ?? "");
	if (!m) return null;
	let oldLine = Number(m[1]);
	let oldLeft = m[2] === undefined ? 1 : Number(m[2]);
	let newLine = Number(m[3]);
	let newLeft = m[4] === undefined ? 1 : Number(m[4]);
	const lines: DiffLine[] = [];
	let i = start + 1;
	while (oldLeft > 0 || newLeft > 0) {
		const row = rows[i];
		if (row === undefined) return null;
		const text = row.endsWith("\r") ? row.slice(1, -1) : row.slice(1);
		const mark = row[0];
		if (mark === "+") {
			lines.push({ kind: "add", text, line: newLine++ });
			newLeft--;
		} else if (mark === "-") {
			lines.push({ kind: "del", text, line: oldLine++ });
			oldLeft--;
		} else if (mark === " " || mark === undefined || mark === "\r") {
			lines.push({ kind: "ctx", text, line: newLine++ });
			oldLine++;
			oldLeft--;
			newLeft--;
		} else if (mark !== "\\") return null;
		i++;
	}
	while (rows[i]?.startsWith("\\")) i++;
	return { hunk: { section: m[5] ?? "", lines }, next: i };
}

function fileFromGitHeader(row: string): DiffFile {
	const rest = row.slice(FILE_START.length);
	let oldPath: string;
	let path: string;
	const quoted = /^("(?:\\.|[^"\\])*"|\S+) ("(?:\\.|[^"\\])*")$/.exec(rest);
	if (quoted) {
		oldPath = unquote(quoted[1] ?? "").slice(2);
		path = unquote(quoted[2] ?? "").slice(2);
	} else {
		// Without a rename both halves are the same path, so the middle splits it even with spaces.
		const half = (rest.length - 1) / 2;
		oldPath = rest.slice(2, half);
		path = rest.slice(half + 3);
		if (oldPath !== path) {
			const at = rest.lastIndexOf(" b/");
			oldPath = rest.slice(2, at);
			path = rest.slice(at + 3);
		}
	}
	return { path, oldPath, status: "modified", binary: false, hunks: [] };
}

function headerPath(raw: string, prefix: string): string | null {
	const p = unquote(raw.replace(/[\t\r]+$/, ""));
	return p === "/dev/null" ? null : p.startsWith(prefix) ? p.slice(2) : p;
}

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

function unquote(raw: string): string {
	if (!raw.startsWith('"')) return raw;
	const encoder = new TextEncoder();
	const bytes: number[] = [];
	const body = raw.slice(1, -1);
	for (let i = 0; i < body.length; i++) {
		if (body[i] !== "\\") {
			const cp = String.fromCodePoint(body.codePointAt(i) ?? 0);
			bytes.push(...encoder.encode(cp));
			i += cp.length - 1;
			continue;
		}
		const octal = /^[0-7]{3}/.exec(body.slice(i + 1));
		if (octal) {
			bytes.push(Number.parseInt(octal[0], 8));
			i += 3;
		} else {
			bytes.push(ESCAPES[body[i + 1] ?? ""] ?? 63);
			i++;
		}
	}
	return new TextDecoder().decode(new Uint8Array(bytes));
}
