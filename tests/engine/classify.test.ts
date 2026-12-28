import { describe, expect, it } from "vitest";
import {
	classifyPath,
	globProblem,
	globToRegExp,
} from "../../src/engine/classify.ts";
import type { Bucket } from "../../src/engine/types.ts";

const cases: Record<Bucket, string[]> = {
	production: [
		"src/app.ts",
		"src/cache/store.ts",
		"src/env/loader.ts",
		"lib/latest.dart",
		"src/contest/Latest.java",
		"src/ABTest.kt",
		"src/prompts/system.md",
		"unknown.xyz",
		"src/plans/billing.ts",
		"src/documentation-viewer.tsx",
		"styles/main.css",
		"src/inspector/spec.ts",
		"src/security.ts",
		"src/history.ts",
		"src/vendors/list.ts",
		"src/vendor/profile.ts",
		"lib/app.config.dart",
	],
	tests: [
		"src/app.spec.ts",
		"src/app.test.tsx",
		"src/__tests__/a.ts",
		"pkg/a_test.go",
		"test/widget_test.dart",
		"tests/test_a.py",
		"test_a.py",
		"spec/models/user_spec.rb",
		"specs/user.ts",
		"app/src/androidTest/java/Foo.kt",
		"src/FooTest.java",
		"src/FooTests.cs",
		"Sources/AppTests/Helper.swift",
		"cypress/e2e/login.cy.ts",
		"src/__snapshots__/a.snap",
		"tests/fixtures/readme.md",
		"features/login.feature",
		"integration_test/app.dart",
	],
	docs: [
		"README.md",
		"docs/guide.md",
		"docs/migrations/guide.md",
		"CHANGELOG",
		"LICENSE",
		"packages/a/README.md",
		"docs/conf.py",
		"examples/basic/main.ts",
		".github/PULL_REQUEST_TEMPLATE.md",
	],
	specs: [
		"specs/login.md",
		"docs/adr/0001-use-x.md",
		"docs/rfcs/new.md",
		"openspec/changes/a/proposal.md",
		"PRD.md",
		"docs/plans/feature.md",
		".kiro/specs/login/requirements.md",
	],
	generated: [
		"pnpm-lock.yaml",
		"package-lock.json",
		"Cargo.lock",
		"go.sum",
		"node_modules/a/index.js",
		"vendor/github.com/a/b.go",
		"svc/vendor/golang.org/x/a.go",
		"dist/app.js",
		"lib/a.g.dart",
		"lib/a.freezed.dart",
		"api/x.pb.go",
		"assets/a.min.js",
		"src/__generated__/q.ts",
		"ios/Podfile.lock",
	],
	dependencies: [
		"package.json",
		"packages/a/package.json",
		"requirements.txt",
		"requirements/dev.txt",
		"go.mod",
		"pubspec.yaml",
		"app/build.gradle.kts",
		"gradle/libs.versions.toml",
		"src/App.csproj",
	],
	infra: [
		".github/workflows/ci.yml",
		".github/CODEOWNERS",
		"Dockerfile",
		"deploy/Dockerfile.prod",
		"docker-compose.yml",
		"infra/main.tf",
		"k8s/deploy.yaml",
		"Jenkinsfile",
		"vercel.json",
		".husky/pre-commit",
	],
	schema: [
		"db/migrate/2024_add.rb",
		"migrations/001.sql",
		"prisma/schema.prisma",
		"proto/a.proto",
		"schema.graphql",
		"docs/openapi.yaml",
		"app/migrations/0001_initial.py",
		"supabase/migrations/1.sql",
	],
	config: [
		"config/app.yml",
		"tsconfig.json",
		"vite.config.ts",
		".eslintrc.json",
		".env.example",
		"src/main/resources/application.properties",
		"android/app/src/main/AndroidManifest.xml",
	],
	agents: [
		"CLAUDE.md",
		"docs/AGENTS.md",
		".cursor/rules/a.mdc",
		".claude/skills/a/SKILL.md",
		".github/copilot-instructions.md",
		".mcp.json",
	],
	assets: [
		"public/logo.png",
		"assets/icon.svg",
		"src/locales/en.json",
		"lib/l10n/app_en.arb",
		"fonts/a.woff2",
		"app/src/main/res/values-es/strings.xml",
	],
};

describe("classifyPath", () => {
	for (const [bucket, paths] of Object.entries(cases))
		it.each(paths)(`${bucket}: %s`, (path) => {
			expect(classifyPath(path)).toBe(bucket);
		});

	it("lets a user override win over the built-in rules", () => {
		expect(
			classifyPath("dist/app.js", [{ glob: "dist/**", bucket: "production" }]),
		).toBe("production");
	});
});

describe("globToRegExp", () => {
	it.each([
		["src/**", "src/a/b.ts", true],
		["src/*.ts", "src/a/b.ts", false],
		["**/legacy/**", "legacy/a.ts", true],
		["**/legacy/**", "x/legacy/a.ts", true],
		["*.md", "docs/a.md", false],
		["a?.ts", "ab.ts", true],
		["a.ts", "axts", false],
	])("%s vs %s = %s", (glob, path, match) => {
		expect(globToRegExp(glob).test(path)).toBe(match);
	});
});

describe("globProblem", () => {
	it.each([
		["/src/**", "Use src/**"],
		["./src/**", "Use src/**"],
		["legacy/", "Use legacy/** "],
	])("%s never matches: %s", (glob, advice) => {
		expect(globProblem(glob)).toContain(advice);
	});

	it.each(["", "legacy/**", "**/*.gen.ts", "a.ts"])("%s is fine", (glob) => {
		expect(globProblem(glob)).toBe("");
	});
});
