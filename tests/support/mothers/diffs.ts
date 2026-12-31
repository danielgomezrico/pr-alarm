type Change = string;

/** Builds one file's diff; each row starts with "+", "-" or " ". */
export function fileDiff(
	path: string,
	rows: Change[],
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
