export const PROSE =
	/\.(md|mdx|markdown|rst|adoc|asciidoc|textile|org|pod|rdoc|rd|texi|texinfo|scrbl|rmd|qmd)(\.tpl|\.gotmpl|\.tmpl|\.j2|\.erb)?$/i;

const any = (...parts: (string | RegExp)[]) =>
	new RegExp(parts.map((p) => (typeof p === "string" ? p : p.source)).join("|"), "i");

export const AGENTS = any(
	/(^|\/)(CLAUDE|AGENTS|GEMINI|SKILL)(\.local)?\.md$/,
	/(^|\/)\.(cursor|claude|codex|agents|windsurf|gemini|aider[^/]*)\//,
	/(^|\/)\.(cursorrules|windsurfrules|clinerules|mcp\.json|aider\.conf\.yml)$/,
	/^\.github\/(copilot-instructions\.md$|instructions\/|prompts\/|skills\/|agents\/)/,
);

export const THIRD_PARTY = any(
	/(^|\/)(node_modules|bower_components|third[-_]?party|3rd[-_]?party|Pods|Godeps)\//,
	/^vendor\/|\/vendor\/[\w-]+\.(com|org|net|in|io|dev)\//,
);

export const EXAMPLES = any(
	/^(samples?|demos?)\//,
	/(^|\/)examples\//,
	/^(?!.*\/(java|kotlin|scala|groovy)\/(.*\/)?example\/)(.*\/)?(?<!(^|\/)(com|org|net|io|dev)\/)example\//,
);

export const GENERATED = any(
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

export const TESTS = any(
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
export const TEST_CLASS =
	/(^|[a-z0-9])(Tests?|TestCase)\.(java|kt|kts|scala|groovy|cs|vb|swift|php|m|mm|fs|cls)$|(^|[a-z0-9])Spec\.(scala|groovy)$|(^|\/)([a-z][A-Za-z]*Test|[\w.-]+Tests|[A-Za-z]+[a-z]Mocks)\//;
export const MAIN_SOURCES = /(^|\/)src\/main\//;
export const SPECS_DIR_CODE = /(^|\/)specs\/.*\.[cm]?(jsx?|tsx?|rb|py|java|kt|go)$/i;

export const DEPENDENCIES = any(
	/(^|\/)(package\.json|pnpm-workspace\.yaml|deno\.jsonc?|pyproject\.toml|setup\.(py|cfg)|Pipfile|environment\.ya?ml|go\.(mod|work)|Cargo\.toml|Gemfile|pom\.xml|(build|settings)\.gradle(\.kts)?|libs\.versions\.toml|pubspec\.yaml|composer\.json|Podfile|Cartfile|Package\.swift|packages\.config|Directory\.Packages\.props|mix\.exs|vcpkg\.json|conanfile\.(txt|py)|build\.sbt|MODULE\.bazel|shard\.yml|deps\.edn|project\.clj|rebar\.config|Project\.toml|DESCRIPTION|elm\.json|gleam\.toml|build\.zig\.zon|dune-project|haxelib\.json|dub\.(json|sdl)|Move\.toml|cpanfile|paket\.dependencies|Packages\/manifest\.json|alire\.toml|lakefile\.(toml|lean)|Cartfile\.private)$/,
	/(^|\/)(requirements|constraints)[^/]*\.(txt|in)$/,
	/(^|\/)requirements\/[^/]+\.(txt|in)$/,
	/\.(gemspec|podspec|[cfv]sproj|cabal|opam|nimble|rockspec)$/,
);

export const SPEC_DOC = any(
	/(^|\/)(specs?|rfcs?|adrs?|decisions|prds?|plans?|proposals?|design[-_]?docs?|openspec|\.kiro|\.specify|requirements)\//,
	/(^|\/)(PRD|SPEC|RFC|ADR|PLAN|REQUIREMENTS|DESIGN|TASKS)([-_.][^/]*)?\.[a-z]+$/,
	/\.(spec|plan|prd)\.[a-z]+$/,
);
export const PROMPTS = /(^|\/)prompts?\//i;

export const SQL_CODE = /(^|\/)(models|macros|analyses|queries)\/([^/]+\/)*(?!schema)[^/]+\.sql$/i;
export const CODEMOD = /(^|\/)codemods?\//i;
export const SCHEMA = any(
	/(^|\/)(migrations|migrate|flyway|liquibase)\/.*\.(sql|rb|py|[cm]?[jt]s|php|go|java|kt|cs|exs?|ya?ml|xml|toml)$/,
	/(^|\/)migration\/.*\.(sql|rb|py|[cm]?[jt]s|php|exs?|ya?ml|xml|toml)$/,
	/(^|\/)migration\/([^/]*\/)*[^/]*\d[^/]*\.(go|java|kt|cs)$/,
	/(^|\/)db\/changelog\/|(^|\/)db\.changelog[^/]*\.(xml|ya?ml|json|sql)$/,
	/(^|\/)alembic\/versions\//,
	/\.(sql|prisma|proto|graphqls?|gql|avsc|thrift|xsd|wsdl)$/,
	/(^|\/)(schema|structure)\.(rb|sql|json)$/,
	/(^|\/)[^/]*(openapi|swagger|asyncapi)[^/]*\.(ya?ml|json)$/,
);

export const DOCS = any(
	/^(docs?|docs_src|documentation|man)\//,
	/(^|\/)(documentation|javadoc|groovydoc)\//,
	/(^|\/)docs?\/.*\.(txt|tex|html|csv|dtx)$/,
	/^(changelogs?|changes|news|releasenotes)\/.*\.(ya?ml|txt|dd|toml|bugfix|feature)$|(^|\/)pending_changelogs\//,
	/(^|\/)llms(-[a-z]+)?\.txt$/,
	/^\.github\/((ISSUE|DISCUSSION|PULL_REQUEST)_TEMPLATE\/|(FUNDING|VULNERABILITY_REPORT)\.ya?ml$|(MAINTAINERS|SUPPORT)$)/,
);
export const DOC_FILE =
	/(^|\/)(README|Readme|CHANGES|Changes|CHANGELOG|ChangeLog|Changelog|NEWS|(\d+-)?RELEASE_?NOTES|CONTRIBUTING|COPYING|INSTALL|LICEN[CS]E|NOTICE|AUTHORS|SECURITY|CODE_OF_CONDUCT|CITATION|HISTORY)([-.](txt|html|cff|MIT|APACHE|BSD))?$/;

export const INFRA = any(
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

export const REPO_BOTS =
	/^\.github\/((.*-)?labeler|stale|release|lock|.*greetings)\.ya?ml$|^\.github\/.*(spelling|cspell)\/.*\.txt$/i;

export const ASSETS = any(
	/\.(png|jpe?g|gif|webp|avif|ico|icns|bmp|tiff?|svg|psd|fig|sketch|pen|ttf|otf|woff2?|eot|mp[34]|wav|ogg|m4a|flac|webm|mov|avi|pdf|lottie|glb|gltf|obj|arb|po|pot|xliff|xlf|strings|xcstrings|stringsdict|ftl|resx|resw)$/,
	/(^|\/)package\.nls(\.[\w-]+)?\.json$/,
	/(^|\/)(locales?|i18n|l10n|lang|langs|translations?)\/.*\.(json|ya?ml|properties|toml)$/,
	/(^|\/)(lang|langs|locales?)\/[a-z]{2,3}([-_][a-z]{2,4})?\/.*\.php$/,
	/(^|\/)translations\/[^/]+\.[a-z]{2,3}([-_][a-z]{2,4})?\.php$/,
	/(^|\/)res\/(drawable|mipmap|raw|font)[^/]*\/[^/]+$/,
	/(^|\/)values(-[^/]+)?\/strings\.xml$/,
);

export const CONFIG = any(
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

export const BAZEL = /(^|\/)BUILD(\.([\w-]+\.)?bazel)?$/;
