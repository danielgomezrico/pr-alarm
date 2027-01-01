export interface Reader {
	file: RegExp;
	row: RegExp;
	sections?: RegExp;
	bare?: RegExp;
	plain?: RegExp;
	isToml?: true;
	foreign?: RegExp;
}

const JSON_ROW =
	/^\s*"(@?[\w.-]+(?:\/[\w.-]+)?)"\s*:\s*"(?:[\^~<>=*\d]|v\d|workspace:|npm:|jsr:|git|github:|https?:|file:|link:|catalog:|latest)/;
const DEPENDENCY_SECTION = /depend|require|catalog|imports|^deps$/i;

const OVERRIDE_ROW = /^\s*"(?:[^"@/]+\/|@[^"/]+\/[^"/]+\/|[^"]+[@>*]|\*)[^"]*"\s*:/;

export const READERS: readonly Reader[] = [
	{
		file: /(^|\/)package\.jsonc?$/,
		row: JSON_ROW,
		sections: DEPENDENCY_SECTION,
		foreign: OVERRIDE_ROW,
	},
	{
		file: /(^|\/)(composer|deno|elm|haxelib|dub|manifest)\.jsonc?$/,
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
		isToml: true,
		row: /^([\w-]+)(?:\s*=\s*(?:"[\^~=<>*\d]|\{)|\.workspace\s*=\s*true)/,
		sections: /depend|packages/i,
	},
	{
		file: /(^|\/)pyproject\.toml$/,
		isToml: true,
		row: /^\s*(?:(?:[\w-]+\s*=\s*\[\s*)?"([A-Za-z0-9][\w.-]*)(?:\[[^\]]*\])?\s*[=<>~!;@][^"]*"\s*(?:[,\]].*)?$|([\w-]+)\s*=\s*(?:"[\^~=<>*]|\{\s*version))/,
		sections: DEPENDENCY_SECTION,
		bare: /^\s*(?:"([A-Za-z0-9][\w.-]*)(?:\[[^\]]*\])?",?\s*$|([\w-]+)\s*=\s*"\d+(?!\d*-))/,
	},
	{
		file: /(^|\/)(gleam|alire|Project|lakefile)\.toml$/,
		isToml: true,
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
