import type { Bucket, DiffFile, PathOverride } from "./types.ts";

const PROSE =
	/\.(md|mdx|markdown|rst|adoc|asciidoc|textile|org|pod|rdoc|rd|texi|texinfo|scrbl|rmd|qmd)(\.tpl|\.gotmpl|\.tmpl|\.j2|\.erb)?$/i;

const any = (...parts: (string | RegExp)[]) =>
	new RegExp(
		parts.map((p) => (typeof p === "string" ? p : p.source)).join("|"),
		"i",
	);

const AGENTS = any(
	/(^|\/)(CLAUDE|AGENTS|GEMINI|SKILL)(\.local)?\.md$/,
	/(^|\/)\.(cursor|claude|codex|agents|windsurf|gemini|aider[^/]*)\//,
	/(^|\/)\.(cursorrules|windsurfrules|clinerules|mcp\.json|aider\.conf\.yml)$/,
	/^\.github\/(copilot-instructions\.md$|instructions\/|prompts\/|skills\/|agents\/)/,
);

const THIRD_PARTY = any(
	/(^|\/)(node_modules|bower_components|third[-_]?party|3rd[-_]?party|Pods|Godeps)\//,
	/^vendor\/|\/vendor\/[\w-]+\.(com|org|net|in|io|dev)\//,
);

// "com/example" is a placeholder package name in JVM code, not an example.
const EXAMPLES = any(
	/^(samples?|demos?)\//,
	/(^|\/)examples\//,
	/^(?!.*\/(java|kotlin|scala|groovy)\/(.*\/)?example\/)(.*\/)?(?<!(^|\/)(com|org|net|io|dev)\/)example\//,
);

// Subset of github-linguist's generated.rb and vendor.yml (MIT). Its broad entries
// (cache/, env/, *.d.ts, .github/) are left out because they would hide production code.
const GENERATED = any(
	/(^|\/)(package-lock|npm-shrinkwrap|composer\.lock|packages\.lock)(\.json)?$/,
	/(^|\/)(pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|deno\.lock|Cargo\.lock|Gemfile\.lock|Podfile\.lock|Pipfile\.lock|poetry\.lock|pdm\.lock|uv\.lock|pixi\.lock|pubspec\.lock|mix\.lock|flake\.lock|mise\.lock|gradle\.lockfile|go\.sum|go\.work\.sum|Package\.resolved|MODULE\.bazel\.lock|\.terraform\.lock\.hcl|Cartfile\.resolved)$/,
	/(^|\/)(Carthage\/Build|__generated__|generated|htmlcov|dist|\.yarn\/(releases|plugins|sdks))\//,
	/\.lock$|(^|\/)(packages-lock\.json|[^/]*_lock\.txt|verification-metadata\.xml|SHA(256|512)SUMS|[^/]+\.sha(1|256|512)|[^/]+\.checksums?)$/,
	/\.(interp|tokens|uid|import|meta)$/,
	/(^|\/)(generated_plugin_registrant|GeneratedPluginRegistrant|generated_plugins)\.[a-z]+$/,
	/(^|\/)api\/.+\.api$/,
	/_gen\.(csv|json)$/,
	/(^|\/)(gradlew|mvnw)(\.bat|\.cmd)?$/,
	/(^|\/)gradle\/wrapper\//,
	/(^|\/)\.pnp\.[^/]*$/,
	/[.-]min\.(js|css|mjs)$/,
	/\.(js|css|mjs)\.map$/,
	/\.(g|freezed|gr|mocks|pb|pbenum|pbjson|pbserver)\.dart$/,
	/\.(pb|pb\.gw|pb\.validate|gen)\.go$/,
	/(_pb2(_grpc)?\.pyi?|_pb\.(js|ts|d\.ts)|\.pb\.(cc|h)|_generated\.[a-z]+|\.generated\.[a-z]+|\.gen\.tsx?|\.designer\.cs|\.g\.cs)$/,
	/(^|\/)\.sqlx\/query-/,
);

const TESTS = any(
	/(^|\/)(__tests__|__mocks__|__snapshots__|__fixtures__|tests?|spec|testing|testdata|test[-_]?fixtures|fixtures|goldens?|e2e|cypress|playwright|integration[-_]?tests?|test_driver)\//,
	/\.(test|spec|cy|e2e|stories|bench)\.[cm]?[jt]sx?$/,
	/(^|\/)(test_[^/]*|conftest)\.py$/,
	/_(test|spec)\.[a-z]+$/,
	/\.(snap|feature|t|rakutest|lvt|tlg)$/,
	/(^|\/)(testsuite|test-suite|testfiles[^/]*|testdir|test_resources|testutils?|testprojects|test[-_]harness|testharness|phpunit|benchmarks?|bench)\//,
	/(^|\/)src\/(benchmark|jmh|multi-jvm)\//,
	/^t\//,
	/(^|\/)benches\//,
	/(^|\/)(platform|sbt|unit|functional|visual|smoke|load|perf|system|acceptance|contract)[-_]tests?\//,
	/(^|\/)[^/]*testing[-_]support\//,
	/_mock\.go$|(^|\/)mock_[^/]+\.go$/,
	/(^|\/)(mocks|snapshots)\/.*(mock|test)[^/]*$/,
	/(^|\/)dv\/.*\.(sv|svh|v|vh|hjson|tpl|core|cfg)$/,
	/(^|\/)tests?\.rs$/,
	/[-_]tests?\.(php|el|lisp|clj|scm|rkt|ss)$/,
	/(^|\/)(jest|vitest|playwright|cypress|karma)\.(config|setup)\.[a-z.]+$/,
);
// Case matters here: "Latest.java" and "ABTest.kt" are not tests.
// So does the word: "ConnectionSpec.kt" is a specification, "ParserSpec.scala" is a test.
const TEST_CLASS =
	/(^|[a-z0-9])(Tests?|TestCase)\.(java|kt|kts|scala|groovy|cs|vb|swift|php|m|mm|fs|cls)$|(^|[a-z0-9])Spec\.(scala|groovy)$|(^|\/)([a-z][A-Za-z]*Test|[\w.-]+Tests|[A-Za-z]+[a-z]Mocks)\//;
const MAIN_SOURCES = /(^|\/)src\/main\//;
const SPECS_DIR_CODE = /(^|\/)specs\/.*\.[cm]?(jsx?|tsx?|rb|py|java|kt|go)$/i;

const DEPENDENCIES = any(
	/(^|\/)(package\.json|pnpm-workspace\.yaml|deno\.jsonc?|pyproject\.toml|setup\.(py|cfg)|Pipfile|environment\.ya?ml|go\.(mod|work)|Cargo\.toml|Gemfile|pom\.xml|(build|settings)\.gradle(\.kts)?|libs\.versions\.toml|pubspec\.yaml|composer\.json|Podfile|Cartfile|Package\.swift|packages\.config|Directory\.Packages\.props|mix\.exs|vcpkg\.json|conanfile\.(txt|py)|build\.sbt|MODULE\.bazel|shard\.yml|deps\.edn|project\.clj|rebar\.config|Project\.toml|DESCRIPTION|elm\.json|gleam\.toml|build\.zig\.zon|dune-project|haxelib\.json|dub\.(json|sdl)|Move\.toml|cpanfile|paket\.dependencies|Packages\/manifest\.json|alire\.toml|lakefile\.(toml|lean)|Cartfile\.private)$/,
	/(^|\/)(requirements|constraints)[^/]*\.(txt|in)$/,
	/(^|\/)requirements\/[^/]+\.(txt|in)$/,
	/\.(gemspec|podspec|[cfv]sproj|cabal|opam|nimble|rockspec)$/,
);

const SPEC_DOC = any(
	/(^|\/)(specs?|rfcs?|adrs?|decisions|prds?|plans?|proposals?|design[-_]?docs?|openspec|\.kiro|\.specify|requirements)\//,
	/(^|\/)(PRD|SPEC|RFC|ADR|PLAN|REQUIREMENTS|DESIGN|TASKS)([-_.][^/]*)?\.[a-z]+$/,
	/\.(spec|plan|prd)\.[a-z]+$/,
);
const PROMPTS = /(^|\/)prompts?\//i;

/** SQL that reads data (dbt, sqlc) is code, not a change to the tables. */
const SQL_CODE =
	/(^|\/)(models|macros|analyses|queries)\/([^/]+\/)*(?!schema)[^/]+\.sql$/i;
/** A one-off rewrite of source code, not of a database. */
const CODEMOD = /(^|\/)codemods?\//i;
const SCHEMA = any(
	/(^|\/)(migrations|migrate|flyway|liquibase)\/.*\.(sql|rb|py|[cm]?[jt]s|php|go|java|kt|cs|exs?|ya?ml|xml|toml)$/,
	/(^|\/)migration\/.*\.(sql|rb|py|[cm]?[jt]s|php|exs?|ya?ml|xml|toml)$/,
	/(^|\/)migration\/([^/]*\/)*[^/]*\d[^/]*\.(go|java|kt|cs)$/,
	/(^|\/)db\/changelog\/|(^|\/)db\.changelog[^/]*\.(xml|ya?ml|json|sql)$/,
	/(^|\/)alembic\/versions\//,
	/\.(sql|prisma|proto|graphqls?|gql|avsc|thrift|xsd|wsdl)$/,
	/(^|\/)(schema|structure)\.(rb|sql|json)$/,
	/(^|\/)[^/]*(openapi|swagger|asyncapi)[^/]*\.(ya?ml|json)$/,
);

const DOCS = any(
	/^(docs?|docs_src|documentation|man)\//,
	/(^|\/)(documentation|javadoc|groovydoc)\//,
	/(^|\/)docs?\/.*\.(txt|tex|html|csv|dtx)$/,
	/^(changelogs?|changes|news|releasenotes)\/.*\.(ya?ml|txt|dd|toml|bugfix|feature)$|(^|\/)pending_changelogs\//,
	/(^|\/)llms(-[a-z]+)?\.txt$/,
	/^\.github\/((ISSUE|DISCUSSION|PULL_REQUEST)_TEMPLATE\/|(FUNDING|VULNERABILITY_REPORT)\.ya?ml$|(MAINTAINERS|SUPPORT)$)/,
);
// Case and extension matter: "src/security.ts" and "history.ts" are not docs.
const DOC_FILE =
	/(^|\/)(README|Readme|CHANGES|Changes|CHANGELOG|ChangeLog|Changelog|NEWS|(\d+-)?RELEASE_?NOTES|CONTRIBUTING|COPYING|INSTALL|LICEN[CS]E|NOTICE|AUTHORS|SECURITY|CODE_OF_CONDUCT|CITATION|HISTORY)([-.](txt|html|cff|MIT|APACHE|BSD))?$/;

const INFRA = any(
	/^\.(github|circleci|buildkite|gitlab|teamcity|azure|azure-pipelines|devcontainer|ci|woodpecker|semaphore|yamato|tekton)\//,
	/^eng\/pipelines\//,
	/(^|\/)(\.husky|pulumi|fastlane)\//,
	/(^|\/)(terraform|k8s|kubernetes|helm|kustomize|ansible)\/.*\.(ya?ml|tpl|json|jsonnet|libsonnet|toml|sh|j2|gotmpl|env|conf|cfg|ini|txt)$/,
	/(^|\/)charts\/.*(\.(ya?ml|tpl|sh|gotmpl)|values\.schema\.json|NOTES\.txt|\.helmignore)$/,
	/(^|\/)(terraform|k8s|kubernetes|kustomize|ansible)\/([^/]+\/)*[^./]+$/,
	/(^|\/)(\.gitlab-ci|azure-pipelines|bitbucket-pipelines|cloudbuild|appveyor|\.travis|\.drone|\.cirrus|\.woodpecker|codecov|\.pre-commit-config|lefthook|serverless|render|fly|netlify|wrangler|vercel|firebase|cdk|skaffold|kustomization)\.(ya?ml|toml|jsonc?)$/,
	/(^|\/)([^/]*\.)?(Dockerfile|Containerfile)(\.[^/]*)?$/,
	/(^|\/)(docker-)?compose[^/]*\.ya?ml$/,
	/(^|\/)(Jenkinsfile|Vagrantfile|Procfile|CODEOWNERS|nginx\.conf|\.dockerignore)$/,
	/\.(tf|tfvars|hcl|bicep)$/,
);

/** Bots that label, greet or spell-check: nothing here builds or ships. */
const REPO_BOTS =
	/^\.github\/((.*-)?labeler|stale|release|lock|.*greetings)\.ya?ml$|^\.github\/.*(spelling|cspell)\/.*\.txt$/i;

const ASSETS = any(
	/\.(png|jpe?g|gif|webp|avif|ico|icns|bmp|tiff?|svg|psd|fig|sketch|pen|ttf|otf|woff2?|eot|mp[34]|wav|ogg|m4a|flac|webm|mov|avi|pdf|lottie|glb|gltf|obj|arb|po|pot|xliff|xlf|strings|xcstrings|stringsdict|ftl|resx|resw)$/,
	/(^|\/)package\.nls(\.[\w-]+)?\.json$/,
	/(^|\/)(locales?|i18n|l10n|lang|langs|translations?)\/.*\.(json|ya?ml|properties|toml)$/,
	/(^|\/)(lang|langs|locales?)\/[a-z]{2,3}([-_][a-z]{2,4})?\/.*\.php$/,
	/(^|\/)translations\/[^/]+\.[a-z]{2,3}([-_][a-z]{2,4})?\.php$/,
	/(^|\/)res\/(drawable|mipmap|raw|font)[^/]*\/[^/]+$/,
	/(^|\/)values(-[^/]+)?\/strings\.xml$/,
);

const CONFIG = any(
	/(^|\/)(config|conf|settings)\/.*\.(json|ya?ml|toml|ini|xml|properties|rb|exs)$/,
	/\.(ya?ml|toml|ini|cfg|conf|properties|plist|entitlements|xcconfig|editorconfig|jsonc|json5)$/,
	/\.config\.([cm]?[jt]s|json)$/,
	/(^|\/)(tsconfig|jsconfig|biome|turbo|nx|lerna|project|angular|config|settings|appsettings|manifest)[^/]*\.json$/,
	/(^|\/)\.[^/]+$/,
	/(^|\/)\.[^/]*rc(\.[a-z]+)?$/,
	/(^|\/)(AndroidManifest\.xml|proguard[^/]*\.pro|(GNU)?Makefile(\.[a-z]+)?|justfile|CMakeLists\.txt|meson\.build|SCsub|SConstruct|dune|Rakefile|cabal\.project|project\.godot|OWNERS|VERSION)$/,
	/\.(pbxproj|xcscheme|xcworkspacedata|props|targets|rsp|gn|gni)$/,
	/(^|\/)\.idea\//,
	/-suppressions\.json$|(^|\/)(global|sfdx-project)\.json$/,
	/\.(config|asmdef)$/,
);

/** Bazel's file. Case matters: "Build.hs" and "build" are code. */
const BAZEL = /(^|\/)BUILD(\.([\w-]+\.)?bazel)?$/;

const compiled = new Map<string, RegExp>();

export function globToRegExp(glob: string): RegExp {
	let re = compiled.get(glob);
	if (!re) {
		const source = glob.replace(/\*\*\/|\*\*|\*|\?|[.+^${}()|[\]\\]/g, (t) =>
			t === "**/"
				? "(?:.*/)?"
				: t === "**"
					? ".*"
					: t === "*"
						? "[^/]*"
						: t === "?"
							? "[^/]"
							: `\\${t}`,
		);
		re = new RegExp(`^${source}$`);
		compiled.set(glob, re);
	}
	return re;
}

/** Why a pattern can never match, or "". People expect .gitignore rules here. */
export function globProblem(glob: string): string {
	if (/^\.?\//.test(glob))
		return `Paths start at the repository root, so this never matches. Use ${glob.replace(/^\.?\/+/, "") || "**"}`;
	if (glob.endsWith("/"))
		return `This never matches a file. Use ${glob}** for the whole folder`;
	return "";
}

/** Tests and examples can hold whole projects, with manifests and lockfiles of their own. */
export const isSideProject = (path: string) =>
	TESTS.test(path) || EXAMPLES.test(path);

export function classifyPath(
	path: string,
	overrides: PathOverride[] = [],
): Bucket {
	for (const o of overrides)
		if (globToRegExp(o.glob).test(path)) return o.bucket;

	if (AGENTS.test(path)) return "agents";
	if (path.startsWith(".github/workflows/") && !PROSE.test(path))
		return TESTS.test(path) ? "tests" : "infra";
	if (THIRD_PARTY.test(path)) return "third-party";
	if (GENERATED.test(path)) return "generated";

	if (PROSE.test(path)) {
		if (TESTS.test(path) && !/(^|\/)specs?\//i.test(path)) {
			return /(^|\/)README\.\w+$/.test(path) ? "docs" : "tests";
		}
		if (PROMPTS.test(path)) return "production";
		return SPEC_DOC.test(path) ? "specs" : "docs";
	}

	if (TESTS.test(path) || SPECS_DIR_CODE.test(path)) return "tests";
	if (TEST_CLASS.test(path) && !MAIN_SOURCES.test(path)) return "tests";
	if (EXAMPLES.test(path) && !path.startsWith(".github/")) return "examples";
	if (DEPENDENCIES.test(path)) return "dependencies";
	if (DOCS.test(path) && path.startsWith(".github/")) return "docs";
	if (REPO_BOTS.test(path)) return "config";
	if (path.startsWith(".github/")) return "infra";
	if (SQL_CODE.test(path)) return "production";
	if (SCHEMA.test(path) && !CODEMOD.test(path)) return "schema";
	if (ASSETS.test(path)) return "assets";
	if (INFRA.test(path)) return "infra";
	if (DOCS.test(path) || DOC_FILE.test(path)) return "docs";
	if (CONFIG.test(path) || BAZEL.test(path)) return "config";
	return "production";
}

const GENERATED_MARKER =
	/@generated\b|<auto-?generated|generated\b.*\bdo not (hand-?)?(edit|modify)\b|\bdo not (hand-?)?(edit|modify)\b.*\bgenerated\b|\bfile (is |was )?(auto(matically)?[- ]?)?generated (by|from|as)\b/i;

/** Only a marker at the top of the new file counts, as generators write it there. */
export function hasGeneratedMarker(file: DiffFile): boolean {
	const first = file.hunks[0]?.lines;
	if (!first) return false;
	for (const l of first) {
		if (l.kind === "del") continue;
		if (l.line > 10) return false;
		if (GENERATED_MARKER.test(l.text)) return true;
	}
	return false;
}

const SUBMODULE_ROW = /^Subproject commit [0-9a-f]{40}/;

/** A submodule is a pinned version of another repository, not a file. */
export function isSubmodule(file: DiffFile): boolean {
	const rows = file.hunks[0]?.lines ?? [];
	return (
		rows.length > 0 &&
		rows.length <= 2 &&
		rows.every((l) => SUBMODULE_ROW.test(l.text))
	);
}
