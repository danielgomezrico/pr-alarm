import { describe, expect, it } from "vitest";
import { parseDiff } from "../../src/engine/parse.ts";

const lines = (...l: string[]) => `${l.join("\n")}\n`;

describe("parseDiff", () => {
	it("reads paths, status and line numbers", () => {
		const { files, problem } = parseDiff(
			lines(
				"diff --git a/src/a.ts b/src/a.ts",
				"index 1..2 100644",
				"--- a/src/a.ts",
				"+++ b/src/a.ts",
				"@@ -10,3 +10,3 @@ function x() {",
				" keep",
				"-old",
				"+new",
				" keep",
			),
		);
		expect(problem).toBeNull();
		expect(files).toHaveLength(1);
		expect(files[0]).toMatchObject({ path: "src/a.ts", status: "modified" });
		expect(files[0]?.hunks[0]?.section).toBe("function x() {");
		expect(files[0]?.hunks[0]?.lines[1]).toEqual({
			kind: "del",
			text: "old",
			line: 11,
		});
		expect(files[0]?.hunks[0]?.lines[2]).toEqual({
			kind: "add",
			text: "new",
			line: 11,
		});
	});

	it("does not mistake deleted '-- ' or added '++ ' content for file headers", () => {
		const { files, problem } = parseDiff(
			lines(
				"diff --git a/q.sql b/q.sql",
				"--- a/q.sql",
				"+++ b/q.sql",
				"@@ -1,2 +1,2 @@",
				"--- a/comment",
				"-x",
				"+++ b/other",
				"+y",
			),
		);
		expect(problem).toBeNull();
		expect(files).toHaveLength(1);
		expect(files[0]?.path).toBe("q.sql");
		expect(files[0]?.hunks[0]?.lines.map((l) => l.text)).toEqual([
			"-- a/comment",
			"x",
			"++ b/other",
			"y",
		]);
	});

	it("handles added, deleted, renamed, mode-only and binary files", () => {
		const { files, problem } = parseDiff(
			lines(
				"diff --git a/new.ts b/new.ts",
				"new file mode 100644",
				"--- /dev/null",
				"+++ b/new.ts",
				"@@ -0,0 +1 @@",
				"+x",
				"\\ No newline at end of file",
				"diff --git a/gone.ts b/gone.ts",
				"deleted file mode 100644",
				"--- a/gone.ts",
				"+++ /dev/null",
				"@@ -1 +0,0 @@",
				"-x",
				"diff --git a/from me.ts b/to me.ts",
				"similarity index 100%",
				"rename from from me.ts",
				"rename to to me.ts",
				"diff --git a/run.sh b/run.sh",
				"old mode 100644",
				"new mode 100755",
				"diff --git a/lib/x.jar b/lib/x.jar",
				"index 1..2 100644",
				"Binary files a/lib/x.jar and b/lib/x.jar differ",
			),
		);
		expect(problem).toBeNull();
		expect(files.map((f) => [f.path, f.status, f.binary])).toEqual([
			["new.ts", "added", false],
			["gone.ts", "deleted", false],
			["to me.ts", "renamed", false],
			["run.sh", "modified", false],
			["lib/x.jar", "modified", true],
		]);
		expect(files[2]?.oldPath).toBe("from me.ts");
	});

	it("decodes quoted UTF-8 paths and paths with spaces", () => {
		const { files } = parseDiff(
			lines(
				'diff --git "a/caf\\303\\251.ts" "b/caf\\303\\251.ts"',
				'--- "a/caf\\303\\251.ts"',
				'+++ "b/caf\\303\\251.ts"',
				"@@ -1 +1 @@",
				"-a",
				"+b",
				"diff --git a/my file.ts b/my file.ts",
				"--- a/my file.ts\t",
				"+++ b/my file.ts\t",
				"@@ -1 +1 @@",
				"-a",
				"+b",
			),
		);
		expect(files.map((f) => f.path)).toEqual(["café.ts", "my file.ts"]);
	});

	it("handles CRLF content", () => {
		const { files, problem } = parseDiff(
			"diff --git a/a.ts b/a.ts\n--- a/a.ts\n+++ b/a.ts\n@@ -1 +1 @@\n-a\r\n+b\r\n",
		);
		expect(problem).toBeNull();
		expect(files[0]?.hunks[0]?.lines[1]?.text).toBe("b");
	});

	it.each([
		["empty", ""],
		["not a diff", "<html>Sign in</html>"],
		[
			"cut mid-hunk",
			"diff --git a/a.ts b/a.ts\n--- a/a.ts\n+++ b/a.ts\n@@ -1,3 +1,3 @@\n a\n-b\n",
		],
		[
			"cut before the hunk",
			"diff --git a/a.ts b/a.ts\nindex 1..2 100644\n--- a/a.ts\n",
		],
		[
			"cut inside the file header",
			"diff --git a/a.ts b/a.ts\nindex 1111111..2222222 100644\n",
		],
	])("reports a problem when the diff is %s", (_name, text) => {
		expect(parseDiff(text).problem).not.toBeNull();
	});

	it("accepts an added empty file", () => {
		expect(
			parseDiff(
				"diff --git a/e.txt b/e.txt\nnew file mode 100644\nindex 000..e69\n",
			).problem,
		).toBeNull();
	});
});
