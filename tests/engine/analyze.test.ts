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
	])("reads a new dependency from %s", (path, row, name) => {
		const a = run(fileDiff(path, [row])).alarms.find(
			(x) => x.id === "new-dependency",
		);
		expect(a?.evidence[0]?.detail).toBe(name);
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
