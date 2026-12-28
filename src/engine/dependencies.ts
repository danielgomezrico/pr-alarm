import type { DiffFile, DiffLine } from "./types.ts";

interface Reader {
	file: RegExp;
	row: RegExp;
	/** Sections that hold packages. A row under any other known section is skipped. */
	sections?: RegExp;
	/** Accepted only when the hunk shows that the row is inside such a section. */
	bare?: RegExp;
	/** A row with no version. Read only to learn what the manifest had before. */
	plain?: RegExp;
}

const JSON_ROW =
	/^\s*"(@?[\w.-]+(?:\/[\w.-]+)?)"\s*:\s*"(?:[\^~<>=*\d]|v\d|workspace:|npm:|jsr:|git|github:|https?:|file:|link:|catalog:|latest)/;
const DEPENDENCY_SECTION = /depend|require|catalog|imports|^deps$/i;

const READERS: Reader[] = [
	{
		file: /(^|\/)(package|composer|deno|elm|haxelib|dub|manifest)\.jsonc?$/,
		row: JSON_ROW,
		sections: DEPENDENCY_SECTION,
	},
	{
		file: /(^|\/)vcpkg\.json$/,
		row: /^\s*\{?\s*"name"\s*:\s*"([a-z0-9-]+)"/,
		sections: /dependencies/,
		bare: /^\s*"([a-z0-9-]+)",?\s*$/,
	},
	{
		file: /(^|\/)go\.mod$/,
		row: /^\s*(?:require\s+)?([\w-]+\.[\w.-]+\/\S+)\s+v\d/,
	},
	{
		file: /(^|\/)conanfile\.(txt|py)$/,
		row: /^\s*(?:(?:self\.)?(?:tool_)?requires\(?\s*=?\s*)?["']?([a-z][\w.+-]*)\/\[?[<>=~\d]/,
	},
	{
		file: /\.(txt|in)$/,
		row: /^([A-Za-z0-9][\w.-]*)\s*(?:\[[^\]]*\])?\s*(?:[=<>~!;@]|$)/,
	},
	{
		file: /(^|\/)(Cargo\.toml|Pipfile|Move\.toml)$/,
		row: /^([\w-]+)(?:\s*=\s*(?:"[\^~=<>*\d]|\{)|\.workspace\s*=\s*true)/,
		sections: /depend|packages/i,
	},
	{
		file: /(^|\/)pyproject\.toml$/,
		row: /^\s*(?:(?:[\w-]+\s*=\s*\[\s*)?"([A-Za-z0-9][\w.-]*)(?:\[[^\]]*\])?\s*[=<>~!;@][^"]*"\s*(?:[,\]].*)?$|([\w-]+)\s*=\s*(?:"[\^~=<>*]|\{\s*version))/,
		sections: DEPENDENCY_SECTION,
		bare: /^\s*(?:"([A-Za-z0-9][\w.-]*)(?:\[[^\]]*\])?",?\s*$|([\w-]+)\s*=\s*"\d+(?!\d*-))/,
	},
	{
		file: /(^|\/)(gleam|alire|Project|lakefile)\.toml$/,
		row: /^([\w-]+)\s*=\s*(?:"[\^~<>=]|"[\da-f]{8}-|\{\s*(?:git|path|version))/,
		sections: /depend|depends-on|^deps$|^extras$/i,
	},
	{
		file: /(^|\/)(pubspec\.yaml|shard\.yml)$/,
		row: /^ {2}([a-zA-Z0-9_-]+):\s*(?:[\^\d"'<>]|any\b|$)/,
		sections: /dependenc/,
	},
	{
		file: /(^|\/)environment\.ya?ml$/,
		row: /^\s*-\s*([A-Za-z][\w.-]*)\s*[=<>]/,
	},
	{
		file: /(^|\/)Gemfile$|\.gemspec$/,
		row: /^\s*(?:gem|\w+\.add_\w*dependency)\s*\(?\s*["']([^"']+)/,
	},
	{
		file: /\.gradle(\.kts)?$/,
		row: /^\s*(?:(?:\w*[iI]mplementation|api|\w+Api|\w*[cC]ompileOnly|\w*[rR]untimeOnly|kapt|ksp|classpath|annotationProcessor)\s*\(?\s*(?:platform\(\s*)?["']([^"':]+:[^"':]+)|id\s*\(?\s*["']([^"']+)["']\)?\s+version)/,
	},
	{ file: /libs\.versions\.toml$/, row: /(?:module|id)\s*=\s*"([^"]+)"/ },
	{ file: /\.sbt$/, row: /"[\w.-]+"\s*%{1,3}\s*"([\w.-]+)"\s*%/ },
	{ file: /(^|\/)pom\.xml$/, row: /<artifactId>([^<]+)</ },
	{
		file: /proj$|\.props$/,
		row: /<Package(?:Reference|Version)\s+Include="([^"]+)"/,
	},
	{
		file: /(^|\/)paket\.dependencies$/,
		row: /^\s*(?:nuget|github|git|clitool)\s+(\S+)/,
	},
	{ file: /(^|\/)Podfile$/, row: /^\s*pod\s+["']([^"']+)/ },
	{
		file: /(^|\/)Cartfile(\.private)?$/,
		row: /^\s*(?:github|git|binary)\s+"([^"]+)"/,
	},
	{
		file: /(^|\/)Package\.swift$/,
		row: /\.package\([^)]*url:\s*"([^"]+)"/,
	},
	{ file: /(^|\/)mix\.exs$/, row: /\{:(\w+),\s*["'~]/ },
	{
		file: /(^|\/)rebar\.config$/,
		row: /^\s*(?:\{deps,\s*\[)?\s*\{(\w+),\s*(?:"[~<>=\d]|\{(?:git|hex|pkg)\b)/,
	},
	{
		file: /(^|\/)(deps|bb)\.edn$/,
		row: /([\w.-]+\/[\w.-]+)\s+\{:(?:mvn|git|local|sha)/,
	},
	{ file: /(^|\/)project\.clj$/, row: /\[([\w./-]+)\s+"\d/ },
	{
		file: /\.cabal$/,
		row: /^\s*(?:build-depends:)?\s*,?\s*([a-zA-Z][\w-]*)(?::[\w-]+)?\s*(?:[<>=^]{1,2}\s*[\d{])/,
		plain: /^\s*(?:build-depends:)?\s*,?\s*([a-zA-Z][\w-]*)\s*,?\s*$/,
	},
	{ file: /\.nimble$/, row: /^\s*requires\s*\(?\s*"([^"\s><=~^#@]+)/ },
	{
		file: /\.rockspec$/,
		row: /^\s*["']([\w-]+)\s*(?:[~<>=]=?\s*\d[^"']*)?["']\s*,?\s*$/,
	},
	{ file: /\.opam$/, row: /^\s*"([\w-]+)"\s*(?:\{.*)?$/ },
	{
		file: /(^|\/)dune-project$/,
		row: /^\s*\(([\w-]+)\s+(?:\((?:>=|=|<|and|or)|:)/,
		sections: /depends/,
	},
	{
		file: /(^|\/)cpanfile$/,
		row: /^\s*(?:requires|recommends)\s+["']([\w:]+)/,
	},
	{
		file: /(^|\/)DESCRIPTION$/,
		row: /^\s+([A-Za-z][\w.]*)\s*(?:\([<>=][^)]*\))?\s*,?\s*$/,
		sections: /^(Depends|Imports|Suggests|LinkingTo|Enhances)$/,
	},
	{
		file: /(^|\/)build\.zig\.zon$/,
		row: /^\s*\.(?:@")?([\w-]+)"?\s*=\s*\.\{\s*$/,
	},
	{
		file: /(^|\/)MODULE\.bazel$/,
		row: /\bbazel_dep\(\s*name\s*=\s*"([^"]+)/,
	},
	{ file: /(^|\/)dub\.sdl$/, row: /^\s*dependency\s+"([^"]+)"/ },
	{ file: /(^|\/)lakefile\.lean$/, row: /^\s*require\s+(\S+)/ },
	{
		file: /(^|\/)setup\.(py|cfg)$/,
		row: /^\s*["']?([A-Za-z][\w.-]*)(?:\[[^\]]*\])?\s*(?:[<>=~!]=)\s*\d/,
	},
];

const NOT_A_PACKAGE = new Set(
	"version node npm pnpm yarn bun vscode edition rust-version requires-python python sdk $schema name elm-version gleam lua ocaml dune crystal minimum_otp_vsn dependencies paths R target-version php".split(
		" ",
	),
);

const isIndirect = (row: string) => row.includes("// indirect");

const nameIn = (row: string, pattern?: RegExp): string | null => {
	const m = pattern?.exec(row);
	const name = m?.[1] ?? m?.[2];
	return name && !NOT_A_PACKAGE.has(name) ? name : null;
};

const SECTION_START = [
	/^\s*"([^"]+)"\s*:\s*[[{]/,
	/^\s*\[+([^\]"]+)\]+\s*(?:#.*)?$/,
	/^\s*([\w-]+)\s*=\s*\[\s*$/,
	/^([\w-]+):(?:\s|$)/,
	/^\s*\((depends|depopts|conflicts)\b/,
];
const SECTION_END = /^\s*[\]})]+,?\s*$/;

export interface DependencyRows {
	added: [DiffLine, string][];
	/** Packages the manifest had before: removed rows and unchanged ones. */
	known: Set<string>;
}

/** Packages that a manifest's diff adds, and the ones it shows were there already. */
export function readDependencies(file: DiffFile): DependencyRows {
	const added: [DiffLine, string][] = [];
	const known = new Set<string>();
	const reader = READERS.find((r) => r.file.test(file.path));
	if (!reader) return { added, known };

	const toml = /\.toml$|(^|\/)Pipfile$/.test(file.path);
	for (const hunk of file.hunks) {
		let table = "";
		let section = sectionIn(hunk.section);
		for (const l of hunk.lines) {
			const start = sectionIn(l.text);
			if (start) {
				if (/^\s*\[/.test(l.text)) table = start;
				section = start;
			}
			// In TOML a key such as "dev" says nothing without the table around it.
			const place = toml ? table : section;
			const inside =
				!reader.sections ||
				reader.sections.test(section) ||
				reader.sections.test(table);
			if (l.kind !== "add") {
				const before =
					nameIn(l.text, reader.row) ??
					nameIn(l.text, reader.bare) ??
					nameIn(l.text, reader.plain);
				if (before) known.add(before);
				if (!start && SECTION_END.test(l.text)) section = "";
				continue;
			}
			const name =
				(!place || inside ? nameIn(l.text, reader.row) : null) ??
				((section || table) && inside ? nameIn(l.text, reader.bare) : null);
			if (name && !isIndirect(l.text)) added.push([l, name]);
			if (!start && SECTION_END.test(l.text)) section = "";
		}
	}
	return { added, known };
}

function sectionIn(row: string): string {
	for (const pattern of SECTION_START) {
		const name = pattern.exec(row)?.[1];
		if (name) return name;
	}
	return "";
}
