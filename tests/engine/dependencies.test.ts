import { expect, it } from "vitest";
import { analyze } from "../../src/engine/analyze.ts";
import type { Report } from "../../src/engine/types.ts";
import { fileDiff } from "../support/mothers/diffs.ts";

const run = (...parts: string[]) => analyze(parts.join(""));
const ids = ({ alarms }: Report) => alarms.map(({ id }) => id);

it("tells a new dependency from a version bump", () => {
	const bump = run(fileDiff("package.json", ['-    "zod": "^3.0.0",', '+    "zod": "^4.0.0",']));
	expect(ids(bump)).not.toContain("new-dependency");
	const fresh = run(fileDiff("package.json", ['+  "version": "1.2.3",', '+    "left-pad": "^1.0.0",']));
	expect(fresh.alarms.find((a) => a.id === "new-dependency")?.evidence).toEqual([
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
	["MODULE.bazel", '+bazel_dep(name = "rules_go", version = "1")', "rules_go"],
	["rebar.config", '+  {cowboy, "2.10"},', "cowboy"],
	["pyproject.toml", '+dev = ["ruff>=0.17"]', "ruff"],
])("reads a new dependency from %s", (path, row, name) => {
	const a = run(fileDiff(path, [row])).alarms.find((x) => x.id === "new-dependency");
	expect(a?.evidence[0]?.detail).toBe(name);
});

it.each([
	["an override", "package.json", [' "resolutions": {', '+  "ws": "8.0.0",']],
	["a pin in a hunk below its key", "package.json", ['+  "ws": "8.0.0",', ' "@acme/build/parser": "5.5.9",']],
	["a pin next to a glob", "package.json", [' "**/parser": "5.5.9",', '+  "ws": "8.0.0",']],
	["a lint rule", "pyproject.toml", [" [tool.ruff.lint]", '+  "E501",']],
	["a build profile", "Cargo.toml", [" [profile.release]", '+opt-level = "3"']],
	["a new constraint", "a.cabal", ["-    aeson,", "+    aeson < 3,"]],
	["a second mention", "Gemfile", [' gem "json"', '+gem "json", "2.1"']],
])("does not call %s a new dependency", (_n, path, rows) => {
	expect(ids(run(fileDiff(path, rows)))).not.toContain("new-dependency");
});

it.each([
	["an exact version next to exact versions", [' "@acme/parser": "5.5.9",', '+  "ws": "8.0.0",']],
	["a section after the pins", [' "**/parser": "5.5.9",', " },", ' "dependencies": {', '+  "ws": "8.0.0",']],
	["a section that ends before the pins", ['+  "ws": "8.0.0",', " },", ' "**/parser": "5.5.9",']],
])("still calls %s a new dependency", (_name, rows) => {
	expect(ids(run(fileDiff("package.json", rows)))).toContain("new-dependency");
});

it("reads a submodule as a dependency", () => {
	const sha = "a".repeat(40);
	const bump = run(fileDiff("deps/toml", [`-Subproject commit ${sha}`, `+Subproject commit ${"b".repeat(40)}`]));
	expect(bump.files[0]?.bucket).toBe("dependencies");
	expect(bump.verdict).toBe("no-alarm");
	const fresh = run(fileDiff("deps/toml", [`+Subproject commit ${sha}`], { status: "added" }));
	expect(ids(fresh)).toEqual(["new-dependency"]);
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
