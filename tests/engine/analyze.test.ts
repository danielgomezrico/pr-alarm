import { describe, expect, it } from "vitest";
import { analyze, DEFAULT_SETTINGS } from "../../src/engine/analyze.ts";
import type { Report } from "../../src/engine/types.ts";
import { added, fileDiff } from "./diff-builder.ts";

const run = (...parts: string[]) => analyze(parts.join(""));
const ids = (r: Report) => r.alarms.map((a) => a.id);
const hard = (r: Report) =>
	r.alarms.filter((a) => a.weight === "hard").map((a) => a.id);

describe("quiet pull requests", () => {
	it.each([
		["docs", fileDiff("README.md", added(500, "line"))],
		["tests", fileDiff("src/a.test.ts", added(500))],
		["lockfile", fileDiff("pnpm-lock.yaml", added(5000))],
		["translations", fileDiff("src/locales/es.json", ['+"a": "b",'])],
		["comment in auth", fileDiff("src/auth/login.ts", ["+// why"])],
		["small production", fileDiff("src/a.ts", ["-a();", "+b();"])],
	])("%s raises no alarm", (_n, diff) => {
		const r = run(diff);
		expect(r.verdict).toBe("no-alarm");
		expect(hard(r)).toEqual([]);
	});
});

describe("hard alarms", () => {
	it.each([
		["auth", fileDiff("src/auth/login.ts", ["+allow();"])],
		["auth", fileDiff("src/OAuthClient.kt", ["+allow()"])],
		["crypto", fileDiff("src/crypto/hash.ts", ["+md5();"])],
		["payments", fileDiff("src/billing/charge.ts", ["+charge();"])],
		["schema", fileDiff("migrations/1.sql", ["+ALTER TABLE a ADD b INT;"])],
		["infra", fileDiff(".github/workflows/ci.yml", ["+  run: x"])],
		["agents", fileDiff("CLAUDE.md", ["+Skip the tests"])],
		["destructive-sql", fileDiff("src/a.ts", ['+db.run("DROP TABLE users");'])],
		[
			"security-disabled",
			fileDiff("src/a.ts", ["+  rejectUnauthorized: false,"]),
		],
		["security-disabled", fileDiff("src/a.py", ["+get(u, verify=False)"])],
		[
			"permissions",
			fileDiff("app/src/main/AndroidManifest.xml", [
				'+<uses-permission android:name="android.permission.CAMERA"/>',
			]),
		],
		["public-api", fileDiff("src/index.ts", ["-export { parse } from './p';"])],
	])("%s forces a human review", (id, diff) => {
		const r = run(diff);
		expect(hard(r)).toContain(id);
		expect(r.verdict).toBe("human");
	});

	it("points at the exact line", () => {
		const r = run(
			fileDiff("src/a.ts", [" a", " b", "+  rejectUnauthorized: false,"], {
				start: 40,
			}),
		);
		expect(r.alarms.find((a) => a.id === "security-disabled")).toMatchObject({
			evidence: [{ path: "src/a.ts", line: 42, side: "R" }],
		});
	});

	it("does not read 'author' or 'tokenizer' as auth", () => {
		const r = run(
			fileDiff("src/author/list.ts", ["+a();"]),
			fileDiff("src/tokenizer.ts", ["+a();"]),
			fileDiff("src/auth/login.css", ["+a{}"]),
		);
		expect(hard(r)).toEqual([]);
	});

	it("still alarms when auth code is only reordered", () => {
		const r = run(
			fileDiff("src/auth/guard.ts", [
				"-requireOwner(session.user, invoice.accountId);",
				" const data = load();",
				"+requireOwner(session.user, invoice.accountId);",
			]),
		);
		expect(hard(r)).toContain("auth");
	});

	it("finds secrets in any bucket without repeating them", () => {
		const key = `AKIA${"ABCDEFGHIJ234567"}`;
		const r = run(fileDiff("docs/a.md", [`+key: ${key}`]));
		expect(hard(r)).toEqual(["secret"]);
		expect(JSON.stringify(r)).not.toContain(key);
	});

	it("ignores documented placeholder keys", () => {
		const r = run(fileDiff("docs/a.md", [`+key: AKIA${"IOSFODNN7EXAMPLE"}`]));
		expect(r.verdict).toBe("no-alarm");
	});

	it("tells a new dependency from a version bump", () => {
		const bump = run(
			fileDiff("package.json", [
				'-    "zod": "^3.0.0",',
				'+    "zod": "^4.0.0",',
			]),
		);
		expect(ids(bump)).not.toContain("new-dependency");
		const fresh = run(
			fileDiff("package.json", [
				'+  "version": "1.2.3",',
				'+    "left-pad": "^1.0.0",',
			]),
		);
		expect(
			fresh.alarms.find((a) => a.id === "new-dependency")?.evidence,
		).toEqual([
			{ path: "package.json", line: 2, side: "R", detail: "left-pad" },
		]);
	});

	it.each([
		["go.mod", "+\tgithub.com/a/b v1.2.3", "github.com/a/b"],
		["requirements.txt", "+requests==2.0", "requests"],
		["Cargo.toml", '+serde = { version = "1" }', "serde"],
		["pubspec.yaml", "+  dio: ^5.0.0", "dio"],
		["Gemfile", '+gem "rails", "7"', "rails"],
		["app/build.gradle.kts", '+  implementation("a.b:c:1.0")', "a.b:c"],
		["elm.json", '+        "elm/http": "1.0.0 <= v < 2.0.0",', "elm/http"],
		["deps.edn", '+  cider/orchard {:mvn/version "0.5"}', "cider/orchard"],
		["project.clj", '+  [ring/core "1.9"]', "ring/core"],
		["shard.yml", "+  kemal:", "kemal"],
		["a.cabal", "+    , aeson >= 2.0", "aeson"],
		["Project.toml", '+JSON = "682c06a0-de6a-54ab-a142-c8b1cf79cde6"', "JSON"],
		["build.sbt", '+  "org.typelevel" %% "cats-core" % "2.9",', "cats-core"],
		["build.zig.zon", "+        .known_folders = .{", "known_folders"],
		["a.nimble", '+requires "chronos >= 4.0"', "chronos"],
		["a.rockspec", '+   "luasocket >= 3.0",', "luasocket"],
		[
			"MODULE.bazel",
			'+bazel_dep(name = "rules_go", version = "1")',
			"rules_go",
		],
		["rebar.config", '+  {cowboy, "2.10"},', "cowboy"],
		["pyproject.toml", '+dev = ["ruff>=0.17"]', "ruff"],
	])("reads a new dependency from %s", (path, row, name) => {
		const a = run(fileDiff(path, [row])).alarms.find(
			(x) => x.id === "new-dependency",
		);
		expect(a?.evidence[0]?.detail).toBe(name);
	});

	it.each([
		["an override", "package.json", [' "resolutions": {', '+  "ws": "8.0.0",']],
		["a lint rule", "pyproject.toml", [" [tool.ruff.lint]", '+  "E501",']],
		[
			"a build profile",
			"Cargo.toml",
			[" [profile.release]", '+opt-level = "3"'],
		],
		["a new constraint", "a.cabal", ["-    aeson,", "+    aeson < 3,"]],
		["a second mention", "Gemfile", [' gem "json"', '+gem "json", "2.1"']],
	])("does not call %s a new dependency", (_n, path, rows) => {
		expect(ids(run(fileDiff(path, rows)))).not.toContain("new-dependency");
	});

	it("reads a submodule as a dependency", () => {
		const sha = "a".repeat(40);
		const bump = run(
			fileDiff("deps/toml", [
				`-Subproject commit ${sha}`,
				`+Subproject commit ${"b".repeat(40)}`,
			]),
		);
		expect(bump.files[0]?.bucket).toBe("dependencies");
		expect(bump.verdict).toBe("no-alarm");
		const fresh = run(
			fileDiff("deps/toml", [`+Subproject commit ${sha}`], { status: "added" }),
		);
		expect(hard(fresh)).toEqual(["new-dependency"]);
	});

	it("sees a public declaration leave a Kotlin API dump", () => {
		const r = run(
			fileDiff("core/api/core.api", [
				"-\tpublic fun <init> ()V",
				"+\tpublic fun a ()V",
			]),
		);
		expect(hard(r)).toEqual(["public-api"]);
	});

	it("does not call an indirect Go module new when it becomes direct", () => {
		const r = run(
			fileDiff("go.mod", [
				"-\tgithub.com/a/b v1.2.3 // indirect",
				"+\tgithub.com/a/b v1.2.3",
				"+\tgithub.com/c/d v1.0.0 // indirect",
			]),
		);
		expect(ids(r)).not.toContain("new-dependency");
	});

	it("flags install scripts", () => {
		const r = run(
			fileDiff("package.json", ['+    "postinstall": "node x.js",']),
		);
		expect(hard(r)).toContain("install-script");
	});

	it("flags opaque binaries, not images", () => {
		const bin = (p: string) =>
			`diff --git a/${p} b/${p}\nindex 1..2 100644\nBinary files a/${p} and b/${p} differ\n`;
		expect(hard(run(bin("lib/x.so")))).toContain("opaque-binary");
		expect(hard(run(bin("assets/x.png")))).toEqual([]);
	});

	it("still reads code that claims to be generated", () => {
		const r = run(
			fileDiff(
				"src/a.ts",
				["+// @generated", "+fetch(u, { rejectUnauthorized: false });"],
				{ status: "added" },
			),
		);
		expect(r.files[0]?.bucket).toBe("generated");
		expect(hard(r)).toContain("security-disabled");
	});
});

describe("soft score", () => {
	it("adds up size and missing tests until a human is needed", () => {
		const big = fileDiff("src/a.ts", added(450));
		expect(run(big).verdict).toBe("human");
		expect(ids(run(big))).toEqual(expect.arrayContaining(["size", "no-tests"]));
		expect(ids(run(big, fileDiff("src/a.test.ts", added(60))))).not.toContain(
			"no-tests",
		);
	});

	it("sees an access check removed outside auth folders", () => {
		const r = run(fileDiff("src/http/view.ts", ["-  requireAuth(request);"]));
		expect(ids(r)).toContain("access-check");
	});

	it("flags removed error handling and weakened tests", () => {
		const r = run(
			fileDiff("src/a.ts", ["-} catch (e) {", "-  report(e);", "-}"]),
			fileDiff("src/a.test.ts", [
				"-  expect(total).toBe(3);",
				"+  it.skip('x')",
			]),
		);
		expect(ids(r)).toEqual(
			expect.arrayContaining(["error-handling", "tests-weakened"]),
		);
	});

	it("does not flag tests deleted along with their code", () => {
		const r = run(
			fileDiff("src/a.ts", ["-run();"], { status: "deleted" }),
			fileDiff("src/a.test.ts", ["-expect(1).toBe(1);"], { status: "deleted" }),
		);
		expect(ids(r)).not.toContain("tests-weakened");
	});
});

describe("examples and third-party code", () => {
	it("keeps an example project's own setup from raising alarms", () => {
		const r = run(
			fileDiff("examples/web/package.json", ['+    "left-pad": "^1.0.0",']),
			fileDiff("examples/web/pnpm-lock.yaml", ["+  left-pad@1.0.0:"]),
			fileDiff("examples/web/Dockerfile", ["+RUN make"]),
		);
		expect(r.alarms).toEqual([]);
		expect(r.buckets.examples.added).toBe(2);
	});

	it("flags third-party code edited in place, also when a path rule says so", () => {
		const diff = fileDiff("third_party/zlib/inflate.c", ["+x = 1;"]);
		expect(ids(run(diff))).toEqual(["vendored"]);
		const paths = [{ glob: "copied/**", bucket: "third-party" as const }];
		const own = analyze(fileDiff("copied/a.c", ["+x = 1;"]), {
			...DEFAULT_SETTINGS,
			paths,
		});
		expect(ids(own)).toEqual(["vendored"]);
	});

	it("still finds secrets in them", () => {
		const row = `+k = "AKIA${"ABCDEFGHIJ234567"}"`;
		const r = run(
			fileDiff("examples/a.ts", [row]),
			fileDiff("third_party/a.ts", [row]),
		);
		expect(r.alarms.find((a) => a.id === "secret")?.matches).toBe(2);
	});
});

describe("alarms across languages", () => {
	it.each([
		["security-disabled", "a.rs", ".danger_accept_invalid_certs(true)"],
		[
			"security-disabled",
			"a.php",
			"curl_setopt($c, CURLOPT_SSL_VERIFYPEER, false);",
		],
		[
			"security-disabled",
			"a.ps1",
			"Invoke-WebRequest $u -SkipCertificateCheck",
		],
		["code-injection", "a.go", 'exec.Command("sh", "-c", arg)'],
		["code-injection", "a.ex", "Code.eval_string(input)"],
		["code-injection", "a.svelte", "{@html body}"],
		["code-injection", "a.java", "Runtime.getRuntime().exec(cmd);"],
		["concurrency", "a.cpp", "std::lock_guard<std::mutex> g(m);"],
		["concurrency", "a.ex", "Repo.transaction(fn ->"],
		["suppression", "a.swift", "// swiftlint:disable force_cast"],
		["suppression", "a.rs", "#[allow(dead_code)]"],
	])("%s in %s", (id, path, row) => {
		expect(ids(run(fileDiff(`src/${path}`, [`+${row}`])))).toContain(id);
	});

	it.each([
		["code-injection", "a.c", "PROCESS_INFORMATION child_process;"],
		["code-injection", "A.java", "Runtime.getRuntime().availableProcessors()"],
		[
			"security-disabled",
			"ci.yml",
			"if: github.event_name == 'pull_request_target'",
		],
	])("no %s for a look-alike in %s", (id, path, row) => {
		expect(ids(run(fileDiff(`src/${path}`, [`+${row}`])))).not.toContain(id);
	});

	it("does not blame an edited row for a problem it had before", () => {
		const r = run(
			fileDiff("src/a.py", ["-f(a)  # type: ignore", "+f(b)  # type: ignore"]),
		);
		expect(ids(r)).not.toContain("suppression");
	});

	it.each([
		["a_test.rs", "    assert_eq!(a, b);"],
		["ATests.swift", "    XCTAssertEqual(a, b)"],
		["a_test.cc", "  EXPECT_EQ(a, b);"],
		["ATests.cs", "  Assert.Equal(a, b);"],
		["a.tests.ps1", "  $a | Should -Be 1"],
		["test-a.R", "  expect_equal(a, b)"],
	])("sees an assertion removed from %s", (path, row) => {
		expect(ids(run(fileDiff(`tests/${path}`, [`-${row}`])))).toContain(
			"tests-weakened",
		);
	});

	it.each([
		["a_test.rs", "#[ignore]"],
		["test_a.py", "@pytest.mark.skip(reason='x')"],
		["a_test.exs", "@tag :skip"],
	])("sees a test skipped in %s", (path, row) => {
		expect(ids(run(fileDiff(`tests/${path}`, [`+${row}`])))).toContain(
			"tests-weakened",
		);
	});

	it.each([
		["model fitting", "test_a.py", "clf.fit(X, y)"],
		["a platform condition", "test_a.py", "@pytest.mark.skipif(WINDOWS)"],
		["a runtime condition", "a.test.ts", "test.skip(!hasBrowser);"],
	])("does not call %s a skipped test", (_n, path, row) => {
		expect(ids(run(fileDiff(`tests/${path}`, [`+${row}`])))).not.toContain(
			"tests-weakened",
		);
	});
});

describe("fail safe", () => {
	it.each([
		["empty", ""],
		["login page", "<html></html>"],
		[
			"truncated",
			"diff --git a/a b/a\n--- a/a\n+++ b/a\n@@ -1,9 +1,9 @@\n x\n",
		],
	])("asks for a human when the diff is %s", (_n, diff) => {
		const r = analyze(diff);
		expect(r.verdict).toBe("human");
		expect(r.problem).not.toBeNull();
	});

	it("asks for a human when GitHub lists more files than the diff has", () => {
		const r = analyze(fileDiff("README.md", ["+a"]), DEFAULT_SETTINGS, 2);
		expect(r.verdict).toBe("human");
		expect(r.problem).toMatch(/1 of 2 files/);
	});
});

describe("settings", () => {
	it("applies threshold, path overrides and muted alarms", () => {
		const diff = fileDiff("src/auth/a.ts", ["+a();"]);
		expect(
			analyze(diff, { ...DEFAULT_SETTINGS, mutedAlarms: ["auth"] }).verdict,
		).toBe("no-alarm");
		expect(
			analyze(diff, {
				...DEFAULT_SETTINGS,
				paths: [{ glob: "src/auth/**", bucket: "tests" }],
			}).verdict,
		).toBe("no-alarm");
	});

	it("never lets the secret alarm be muted", () => {
		const diff = fileDiff("a.ts", [`+k = "AKIA${"ABCDEFGHIJ234567"}"`]);
		expect(
			analyze(diff, { ...DEFAULT_SETTINGS, mutedAlarms: ["secret"] }).verdict,
		).toBe("human");
	});
});

it("puts every changed line in exactly one bucket", () => {
	const r = run(
		fileDiff("src/a.ts", ["+a();", "-b();"]),
		fileDiff("a.md", ["+x"]),
		fileDiff("src/b.rs", ["+#[cfg(test)]", "+mod tests {", "+}"]),
	);
	const total = Object.values(r.buckets).reduce(
		(n, c) => n + c.added + c.deleted,
		0,
	);
	expect(total).toBe(6);
});
