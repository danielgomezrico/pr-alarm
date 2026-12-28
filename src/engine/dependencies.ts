type Reader = [file: RegExp, row: RegExp];

const JSON_ROW =
	/^\s*"(@?[\w./-]+)"\s*:\s*"(?:[\^~<>=*\d]|v\d|workspace:|npm:|git|github:|https?:|file:|link:|catalog:|latest)/;

const READERS: Reader[] = [
	[/(^|\/)(package|composer|vcpkg|deno)\.jsonc?$/, JSON_ROW],
	[/(^|\/)go\.mod$/, /^\s*(?:require\s+)?([\w-]+\.[\w.-]+\/\S+)\s+v\d/],
	[/\.(txt|in)$/, /^([A-Za-z0-9][\w.-]*)\s*(?:\[[^\]]*\])?\s*(?:[=<>~!;@]|$)/],
	[
		/(^|\/)(Cargo\.toml|Pipfile)$/,
		/^([\w-]+)(?:\.workspace)?\s*=\s*(?:"[\^~=<>*\d]|\{|true)/,
	],
	[
		/(^|\/)pyproject\.toml$/,
		/^\s*(?:"([A-Za-z0-9][\w.-]*)(?:\[[^\]]*\])?\s*(?:[=<>~!;@][^"]*)?",?\s*$|([\w-]+)\s*=\s*(?:"[\^~=<>*\d]|\{\s*version))/,
	],
	[/(^|\/)pubspec\.yaml$/, /^ {2}([a-z0-9_]+):\s*(?:[\^\d"'<>]|any\b|$)/],
	[
		/(^|\/)Gemfile$|\.gemspec$/,
		/^\s*(?:gem|\w+\.add_\w*dependency)\s*\(?\s*["']([^"']+)/,
	],
	[
		/\.gradle(\.kts)?$/,
		/^\s*(?:\w*[iI]mplementation|api|\w*[cC]ompileOnly|runtimeOnly|kapt|ksp|classpath|annotationProcessor)\s*\(?\s*["']([^"':]+:[^"':]+)/,
	],
	[/libs\.versions\.toml$/, /(?:module|id)\s*=\s*"([^"]+)"/],
	[/(^|\/)pom\.xml$/, /<artifactId>([^<]+)</],
	[/proj$|\.props$/, /<Package(?:Reference|Version)\s+Include="([^"]+)"/],
	[/(^|\/)Podfile$/, /^\s*pod\s+["']([^"']+)/],
	[/(^|\/)Package\.swift$/, /\.package\([^)]*url:\s*"([^"]+)"/],
	[/(^|\/)mix\.exs$/, /\{:(\w+),\s*["'~]/],
];

const NOT_A_PACKAGE = new Set([
	"version",
	"node",
	"npm",
	"pnpm",
	"yarn",
	"bun",
	"vscode",
	"edition",
	"rust-version",
	"requires-python",
	"python",
	"sdk",
	"$schema",
	"name",
]);

export const isIndirect = (row: string) => row.includes("// indirect");

/** Name of the package a manifest row declares, if any. */
export function dependencyIn(path: string, row: string): string | null {
	for (const [file, pattern] of READERS) {
		if (!file.test(path)) continue;
		const m = pattern.exec(row);
		const name = m?.[1] ?? m?.[2];
		return name && !NOT_A_PACKAGE.has(name) ? name : null;
	}
	return null;
}
