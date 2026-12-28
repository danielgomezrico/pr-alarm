import type { Bucket, DiffFile, PathOverride } from "./types.ts";

const PROSE = /\.(md|mdx|markdown|rst|adoc|asciidoc|textile)$/i;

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

// Subset of github-linguist's generated.rb and vendor.yml (MIT). Its broad entries
// (cache/, env/, *.d.ts, .github/) are left out because they would hide production code.
const GENERATED = any(
	/(^|\/)(package-lock|npm-shrinkwrap|composer\.lock|packages\.lock)(\.json)?$/,
	/(^|\/)(pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|deno\.lock|Cargo\.lock|Gemfile\.lock|Podfile\.lock|Pipfile\.lock|poetry\.lock|pdm\.lock|uv\.lock|pixi\.lock|pubspec\.lock|mix\.lock|flake\.lock|mise\.lock|gradle\.lockfile|go\.sum|go\.work\.sum|Package\.resolved|MODULE\.bazel\.lock|\.terraform\.lock\.hcl|Cartfile\.resolved)$/,
	/(^|\/)(node_modules|bower_components|third[-_]?party|3rd[-_]?party|Pods|Carthage\/Build|Godeps|__generated__|generated|htmlcov|dist|\.yarn\/(releases|plugins|sdks))\//,
	/^vendor\/|\/vendor\/[\w-]+\.(com|org|net|in|io|dev)\//,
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
	/\.(snap|feature)$/,
	/(^|\/)(jest|vitest|playwright|cypress|karma)\.(config|setup)\.[a-z.]+$/,
);
// Case matters here: "Latest.java" and "ABTest.kt" are not tests.
const TEST_CLASS =
	/(^|[a-z0-9])(Tests?|TestCase|Spec)\.(java|kt|kts|scala|groovy|cs|vb|swift|php|m|mm)$|(^|\/)([a-z]+Test|[\w.-]+Tests)\//;
const SPECS_DIR_CODE = /(^|\/)specs\/.*\.[cm]?(jsx?|tsx?|rb|py|java|kt|go)$/i;

const DEPENDENCIES = any(
	/(^|\/)(package\.json|pnpm-workspace\.yaml|deno\.jsonc?|pyproject\.toml|setup\.(py|cfg)|Pipfile|environment\.ya?ml|go\.(mod|work)|Cargo\.toml|Gemfile|pom\.xml|(build|settings)\.gradle(\.kts)?|libs\.versions\.toml|pubspec\.yaml|composer\.json|Podfile|Cartfile|Package\.swift|packages\.config|Directory\.Packages\.props|mix\.exs|vcpkg\.json|conanfile\.(txt|py)|build\.sbt|MODULE\.bazel)$/,
	/(^|\/)(requirements|constraints)[^/]*\.(txt|in)$/,
	/(^|\/)requirements\/[^/]+\.(txt|in)$/,
	/\.(gemspec|podspec|[cfv]sproj)$/,
);

const SPEC_DOC = any(
	/(^|\/)(specs?|rfcs?|adrs?|decisions|prds?|plans?|proposals?|design[-_]?docs?|openspec|\.kiro|\.specify|requirements)\//,
	/(^|\/)(PRD|SPEC|RFC|ADR|PLAN|REQUIREMENTS|DESIGN|TASKS)([-_.][^/]*)?\.[a-z]+$/,
	/\.(spec|plan|prd)\.[a-z]+$/,
);
const PROMPTS = /(^|\/)prompts?\//i;

const SCHEMA = any(
	/(^|\/)(migrations?|migrate|flyway|liquibase)\/.*\.(sql|rb|py|[cm]?[jt]s|php|go|java|kt|cs|exs?|ya?ml|xml|toml)$/,
	/(^|\/)alembic\/versions\//,
	/\.(sql|prisma|proto|graphqls?|gql|avsc|thrift|xsd|wsdl)$/,
	/(^|\/)(schema|structure)\.(rb|sql|json)$/,
	/(^|\/)[^/]*(openapi|swagger|asyncapi)[^/]*\.(ya?ml|json)$/,
);

const DOCS = any(
	/^(docs?|documentation|examples?|samples?|demos?|man)\//,
	/(^|\/)(documentation|javadoc|groovydoc)\//,
);
// Case and extension matter: "src/security.ts" and "history.ts" are not docs.
const DOC_FILE =
	/(^|\/)(README|Readme|CHANGES|CHANGELOG|CONTRIBUTING|COPYING|INSTALL|LICEN[CS]E|NOTICE|AUTHORS|SECURITY|CODE_OF_CONDUCT|CITATION|HISTORY)([-.](txt|html|cff|MIT|APACHE|BSD))?$/;

const INFRA = any(
	/^\.(github|circleci|buildkite|gitlab|teamcity|azure-pipelines|devcontainer)\//,
	/(^|\/)(\.husky|terraform|k8s|kubernetes|helm|charts|kustomize|ansible|pulumi|fastlane)\//,
	/(^|\/)(\.gitlab-ci|azure-pipelines|bitbucket-pipelines|cloudbuild|appveyor|\.travis|codecov|\.pre-commit-config|lefthook|serverless|render|fly|netlify|wrangler|vercel|firebase|cdk|skaffold|kustomization)\.(ya?ml|toml|jsonc?)$/,
	/(^|\/)([^/]*\.)?(Dockerfile|Containerfile)(\.[^/]*)?$/,
	/(^|\/)(docker-)?compose[^/]*\.ya?ml$/,
	/(^|\/)(Jenkinsfile|Vagrantfile|Procfile|CODEOWNERS|nginx\.conf|\.dockerignore)$/,
	/\.(tf|tfvars|hcl|bicep)$/,
);

const ASSETS = any(
	/\.(png|jpe?g|gif|webp|avif|ico|icns|bmp|tiff?|svg|psd|fig|sketch|pen|ttf|otf|woff2?|eot|mp[34]|wav|ogg|m4a|flac|webm|mov|avi|pdf|lottie|glb|gltf|obj|arb|po|pot|xliff|xlf|strings|xcstrings|stringsdict|ftl)$/,
	/(^|\/)(locales?|i18n|l10n|lang|langs|translations?)\/.*\.(json|ya?ml|properties|php|toml)$/,
	/(^|\/)values(-[^/]+)?\/strings\.xml$/,
);

const CONFIG = any(
	/(^|\/)(config|conf|settings)\/.*\.(json|ya?ml|toml|ini|xml|properties|rb|exs)$/,
	/\.(ya?ml|toml|ini|cfg|conf|properties|plist|entitlements|xcconfig|editorconfig|jsonc|json5)$/,
	/\.config\.([cm]?[jt]s|json)$/,
	/(^|\/)(tsconfig|jsconfig|biome|turbo|nx|lerna|project|angular|config|settings|appsettings|manifest)[^/]*\.json$/,
	/(^|\/)\.[^/]+$/,
	/(^|\/)\.[^/]*rc(\.[a-z]+)?$/,
	/(^|\/)(AndroidManifest\.xml|proguard[^/]*\.pro|Makefile|justfile|CMakeLists\.txt)$/,
);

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

export function classifyPath(
	path: string,
	overrides: PathOverride[] = [],
): Bucket {
	for (const o of overrides)
		if (globToRegExp(o.glob).test(path)) return o.bucket;

	if (AGENTS.test(path)) return "agents";
	if (GENERATED.test(path)) return "generated";

	if (PROSE.test(path)) {
		if (TESTS.test(path) && !/(^|\/)specs?\//i.test(path)) {
			return /(^|\/)README\.\w+$/.test(path) ? "docs" : "tests";
		}
		if (PROMPTS.test(path)) return "production";
		return SPEC_DOC.test(path) ? "specs" : "docs";
	}

	if (TESTS.test(path) || TEST_CLASS.test(path) || SPECS_DIR_CODE.test(path))
		return "tests";
	if (DEPENDENCIES.test(path)) return "dependencies";
	if (SCHEMA.test(path)) return "schema";
	if (ASSETS.test(path)) return "assets";
	if (INFRA.test(path)) return "infra";
	if (DOCS.test(path) || DOC_FILE.test(path)) return "docs";
	if (CONFIG.test(path)) return "config";
	return "production";
}

const GENERATED_MARKER =
	/@generated\b|\bcode generated\b.*\bdo not edit\b|\b(auto-?generated|machine generated)\b.*\bdo not (edit|modify)\b|<auto-?generated/i;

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
