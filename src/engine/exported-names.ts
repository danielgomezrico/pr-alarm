export const EXPORT_HINT = /\bexport\b|^pub\s|^(func|type) |^\s*(public|open)\s/;

export function exportedNames(row: string): string[] {
	const list = /^\s*(?:export|pub use)\b[^{]*\{([^}]*)\}/.exec(row);
	if (list && !/^\s*export\s+(default\s+)?(const|function|class|interface|enum|async|abstract)/.test(row))
		return (list[1] ?? "")
			.split(",")
			.map(
				(n) =>
					n
						.replace(/^\s*type\s+/, "")
						.split(/\s+as\s+/)
						.at(-1)
						?.trim() ?? "",
			)
			.filter(Boolean);
	const go = /^(?:func(?: \([^)]*\))?|type) ([A-Z]\w*)/.exec(row);
	if (go?.[1]) return [go[1]];
	const star = /^\s*export\s+\*.*from\s*(["'][^"']+["'])/.exec(row);
	if (star) return [star[1] ?? ""];
	const one =
		/^\s*export\s+(?:declare\s+)?(?:default\s+)?(?:async\s+)?(?:abstract\s+)?(?:const|let|var|function\*?|class|interface|type|enum|namespace)\s+([\w$]+)/.exec(
			row,
		) ??
		/^pub\s+(?:async\s+)?(?:unsafe\s+)?(?:fn|struct|enum|trait|const|type|mod)\s+(\w+)/.exec(row) ??
		/^\s*(?:public|open)\s+(?:(?:final|static|class|indirect|abstract|sealed|data|suspend|inline|override)\s+)*(?:func|fun|struct|enum|protocol|actor|interface|object|typealias)\s+(\w+)/.exec(
			row,
		) ??
		/^\s*(?:public|open)\s+(?:final\s+)?class\s+(\w+)/.exec(row);
	return one?.[1] ? [one[1]] : [];
}
