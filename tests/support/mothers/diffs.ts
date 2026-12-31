import type { DiffFile, DiffLine } from "../../../src/engine/types.ts";
import { gen } from "../property.ts";

export function fileDiff(
	path: string,
	rows: readonly string[],
	opts: {
		status?: "added" | "deleted";
		section?: string;
		start?: number;
	} = {},
): string {
	const start = opts.start ?? 1;
	const oldCount = rows.filter((r) => r[0] !== "+").length;
	const newCount = rows.filter((r) => r[0] !== "-").length;
	const head = [`diff --git a/${path} b/${path}`];
	if (opts.status === "added") head.push("new file mode 100644");
	if (opts.status === "deleted") head.push("deleted file mode 100644");
	head.push(
		opts.status === "added" ? "--- /dev/null" : `--- a/${path}`,
		opts.status === "deleted" ? "+++ /dev/null" : `+++ b/${path}`,
		`@@ -${oldCount ? start : 0},${oldCount} +${newCount ? start : 0},${newCount} @@ ${opts.section ?? ""}`,
	);
	return `${[...head, ...rows].join("\n")}\n`;
}

export const added = (n: number, prefix = "const value") =>
	Array.from({ length: n }, (_, i) => `+${prefix}${i} = compute(${i});`);

const names = gen.word(/^[a-z][a-z0-9]{0,8}$/);
const endings = gen.either("ts", "py", "rs", "go", "md", "json", "sql", "css", "lua", "f", "yml");
export const paths = gen.map(
	gen.tuple(gen.list(names, 1, 4), endings),
	([parts, ending]) => `${parts.join("/")}.${ending}`,
);

const codeRows = gen.either(
	"run(alpha, beta);",
	"  return total;",
	"// why",
	"/* open",
	" * middle",
	" */",
	"# note",
	"}",
	"",
	"export function parse() {",
	"#[cfg(test)]",
	"mod tests {",
	'"left-pad": "^1.0.0",',
	"try { run() } catch (error) {}",
	"expect(total).toBe(3);",
);
const manyRows = gen.map(
	gen.tuple(gen.either("+", "-", " "), gen.oneOf(codeRows, gen.word(/^[ -~]{0,40}$/))),
	(parts) => parts.join(""),
);

export interface FileChange {
	path: string;
	rows: string[];
}

export const fileChanges = gen.object({ path: paths, rows: gen.list(manyRows, 1, 25) });
export const aFileChange = (over: Partial<FileChange> = {}): FileChange => ({
	path: "src/a.ts",
	rows: ["+run();"],
	...over,
});
export const diffText = (changes: readonly FileChange[]) => changes.map((one) => fileDiff(one.path, one.rows)).join("");
export const changedRows = (changes: readonly FileChange[]) =>
	changes.flatMap((one) => one.rows).filter((row) => !row.startsWith(" "));

export const hunkOf = (texts: readonly string[], kind: DiffLine["kind"] = "add"): DiffLine[] =>
	texts.map((text, at) => ({ kind, text, line: at + 1 }));

export const aDiffFile = (over: Partial<DiffFile> = {}): DiffFile => ({
	path: "src/a.ts",
	oldPath: "src/a.ts",
	status: "modified",
	binary: false,
	hunks: [{ section: "", lines: hunkOf(["run();"]) }],
	...over,
});
