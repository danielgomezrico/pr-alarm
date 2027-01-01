import { describe, expect, it } from "vitest";
import { analyze, DEFAULT_SETTINGS } from "../../src/engine/analyze.ts";
import type { Report } from "../../src/engine/types.ts";
import { added, fileDiff } from "../support/mothers/diffs.ts";
import { someSettings } from "../support/mothers/settings.ts";

const run = (...parts: string[]) => analyze(parts.join(""));
const ids = (r: Report) => r.alarms.map((a) => a.id);
const hard = (r: Report) => r.alarms.filter((a) => a.weight === "hard").map((a) => a.id);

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
		["security-disabled", fileDiff("src/a.ts", ["+  rejectUnauthorized: false,"])],
		["security-disabled", fileDiff("src/a.py", ["+get(u, verify=False)"])],
		[
			"permissions",
			fileDiff("app/src/main/AndroidManifest.xml", ['+<uses-permission android:name="android.permission.CAMERA"/>']),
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

	it("sees a public declaration leave a Kotlin API dump", () => {
		const r = run(fileDiff("core/api/core.api", ["-\tpublic fun <init> ()V", "+\tpublic fun a ()V"]));
		expect(hard(r)).toEqual(["public-api"]);
	});

	it("flags install scripts", () => {
		const r = run(fileDiff("package.json", ['+    "postinstall": "node x.js",']));
		expect(hard(r)).toContain("install-script");
	});

	it("flags opaque binaries, not images", () => {
		const bin = (p: string) => `diff --git a/${p} b/${p}\nindex 1..2 100644\nBinary files a/${p} and b/${p} differ\n`;
		expect(hard(run(bin("lib/x.so")))).toContain("opaque-binary");
		expect(hard(run(bin("assets/x.png")))).toEqual([]);
	});

	it("still reads code that claims to be generated", () => {
		const r = run(
			fileDiff("src/a.ts", ["+// @generated", "+fetch(u, { rejectUnauthorized: false });"], { status: "added" }),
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
		expect(ids(run(big, fileDiff("src/a.test.ts", added(60))))).not.toContain("no-tests");
	});

	it("sees an access check removed outside auth folders", () => {
		const r = run(fileDiff("src/http/view.ts", ["-  requireAuth(request);"]));
		expect(ids(r)).toContain("access-check");
	});

	it("flags removed error handling and weakened tests", () => {
		const r = run(
			fileDiff("src/a.ts", ["-} catch (e) {", "-  report(e);", "-}"]),
			fileDiff("src/a.test.ts", ["-  expect(total).toBe(3);", "+  it.skip('x')"]),
		);
		expect(ids(r)).toEqual(expect.arrayContaining(["error-handling", "tests-weakened"]));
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
		const own = analyze(fileDiff("copied/a.c", ["+x = 1;"]), someSettings({ paths }));
		expect(ids(own)).toEqual(["vendored"]);
	});

	it("still finds secrets in them", () => {
		const row = `+k = "AKIA${"ABCDEFGHIJ234567"}"`;
		const r = run(fileDiff("examples/a.ts", [row]), fileDiff("third_party/a.ts", [row]));
		expect(r.alarms.find((a) => a.id === "secret")?.matches).toBe(2);
	});
});

describe("alarms across languages", () => {
	it.each([
		["security-disabled", "a.rs", ".danger_accept_invalid_certs(true)"],
		["security-disabled", "a.php", "curl_setopt($c, CURLOPT_SSL_VERIFYPEER, false);"],
		["security-disabled", "a.ps1", "Invoke-WebRequest $u -SkipCertificateCheck"],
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
		["security-disabled", "ci.yml", "if: github.event_name == 'pull_request_target'"],
	])("no %s for a look-alike in %s", (id, path, row) => {
		expect(ids(run(fileDiff(`src/${path}`, [`+${row}`])))).not.toContain(id);
	});

	it("does not blame an edited row for a problem it had before", () => {
		const r = run(fileDiff("src/a.py", ["-f(a)  # type: ignore", "+f(b)  # type: ignore"]));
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
		expect(ids(run(fileDiff(`tests/${path}`, [`-${row}`])))).toContain("tests-weakened");
	});

	it.each([
		["a_test.rs", "#[ignore]"],
		["test_a.py", "@pytest.mark.skip(reason='x')"],
		["a_test.exs", "@tag :skip"],
	])("sees a test skipped in %s", (path, row) => {
		expect(ids(run(fileDiff(`tests/${path}`, [`+${row}`])))).toContain("tests-weakened");
	});

	it.each([
		["model fitting", "test_a.py", "clf.fit(X, y)"],
		["a platform condition", "test_a.py", "@pytest.mark.skipif(WINDOWS)"],
		["a runtime condition", "a.test.ts", "test.skip(!hasBrowser);"],
	])("does not call %s a skipped test", (_n, path, row) => {
		expect(ids(run(fileDiff(`tests/${path}`, [`+${row}`])))).not.toContain("tests-weakened");
	});
});

describe("fail safe", () => {
	it.each([
		["empty", ""],
		["login page", "<html></html>"],
		["truncated", "diff --git a/a b/a\n--- a/a\n+++ b/a\n@@ -1,9 +1,9 @@\n x\n"],
	])("asks for a human when the diff is %s", (_n, diff) => {
		const r = analyze(diff);
		expect(r.verdict).toBe("human");
		expect(r.problem).not.toBeNull();
	});

	it("asks for a human when GitHub lists more files than the diff has", () => {
		const r = analyze(fileDiff("README.md", ["+a"]), someSettings(), 2);
		expect(r.verdict).toBe("human");
		expect(r.problem).toMatch(/1 of 2 files/);
	});
});

describe("settings", () => {
	it("applies threshold, path overrides and muted alarms", () => {
		const diff = fileDiff("src/auth/a.ts", ["+a();"]);
		expect(analyze(diff, someSettings({ mutedAlarms: ["auth"] })).verdict).toBe("no-alarm");
		expect(analyze(diff, someSettings({ paths: [{ glob: "src/auth/**", bucket: "tests" }] })).verdict).toBe("no-alarm");
	});

	it("never lets the secret alarm be muted", () => {
		const diff = fileDiff("a.ts", [`+k = "AKIA${"ABCDEFGHIJ234567"}"`]);
		expect(analyze(diff, someSettings({ mutedAlarms: ["secret"] })).verdict).toBe("human");
	});
});

it("puts every changed line in exactly one bucket", () => {
	const r = run(
		fileDiff("src/a.ts", ["+a();", "-b();"]),
		fileDiff("a.md", ["+x"]),
		fileDiff("src/b.rs", ["+#[cfg(test)]", "+mod tests {", "+}"]),
	);
	const total = Object.values(r.buckets).reduce((n, c) => n + c.added + c.deleted, 0);
	expect(total).toBe(6);
});

describe("files without rows", () => {
	const header = (path: string, ...rows: string[]) => `diff --git a/${path} b/${path}\n${rows.join("\n")}\n`;
	const mode = ["old mode 100644", "new mode 100755"];

	it("a new mode of a workflow changes the infrastructure", () => {
		expect(run(header("Dockerfile", ...mode)).alarms).toMatchObject([
			{ id: "infra", evidence: [{ path: "Dockerfile" }] },
		]);
	});

	it("a new mode of a library is opaque, and its text or its end is not", () => {
		const opaque = { id: "opaque-binary", evidence: [{ path: "lib/x.jar" }] };
		expect(run(header("lib/x.jar", ...mode)).alarms).toMatchObject([opaque]);
		expect(ids(run(fileDiff("lib/x.jar", ["+run();"])))).not.toContain("opaque-binary");
		expect(ids(run(header("lib/x.jar", "deleted file mode 100644", "index 1..0")))).not.toContain("opaque-binary");
	});

	it("a new mode of a script is production code", () => {
		expect(run(header("src/a.ts", ...mode)).files[0]?.bucket).toBe("production");
	});
});

it("a secret that leaves the code is no alarm", () => {
	const key = `AKIA${"ABCDEFGHIJ234567"}`;
	expect(ids(run(fileDiff("src/a.ts", [`-${key}`])))).not.toContain("secret");
	expect(ids(run(fileDiff("src/a.ts", [`+${key}`])))).toContain("secret");
});

it("nothing is muted until the user says so", () => {
	expect(DEFAULT_SETTINGS).toEqual({ threshold: 6, paths: [], mutedAlarms: [] });
});

describe("a risky row that replaces a risky row", () => {
	const replaced = (row: string) => ids(run(fileDiff("src/a.ts", [`-old(); ${row}`, `+run(); ${row}`])));

	it.each([
		["error-handling", "try { a(); } catch {}"],
		["suppression", "a(); // eslint-disable-line"],
	])("is no new %s", (id, row) => {
		expect(ids(run(fileDiff("src/a.ts", [`+${row}`])))).toContain(id);
		expect(replaced(row)).not.toContain(id);
	});

	it("is an alarm again where each one counts", () => {
		expect(replaced("fetch(u, { rejectUnauthorized: false });")).toContain("security-disabled");
	});
});
