const WILDCARDS: Record<string, string> = { "**/": "(?:.*/)?", "**": ".*", "*": "[^/]*", "?": "[^/]" };

export function globToRegExp(glob: string): RegExp {
	const source = glob.replace(/\*\*\/|\*\*|\*|\?|[.+^${}()|[\]\\]/g, (part) => WILDCARDS[part] ?? `\\${part}`);
	return new RegExp(`^${source}$`);
}

export function globProblem(glob: string): string {
	if (/^\.?\//.test(glob))
		return `Paths start at the repository root, so this never matches. Use ${glob.replace(/^\.?\/+/, "") || "**"}`;
	if (glob.endsWith("/")) return `This never matches a file. Use ${glob}** for the whole folder`;
	return "";
}
