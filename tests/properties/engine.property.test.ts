import { expect } from "vitest";
import { raiseAlarms } from "../../src/engine/alarms.ts";
import { analyze } from "../../src/engine/analyze.ts";
import { isSideProject, pathClassifier } from "../../src/engine/classify.ts";
import { markComments } from "../../src/engine/comments.ts";
import { readDependencies } from "../../src/engine/dependencies.ts";
import { exportedNames } from "../../src/engine/exported-names.ts";
import { viewFile } from "../../src/engine/file-view.ts";
import { headerPath, pathsInGitHeader, unquote } from "../../src/engine/git-paths.ts";
import { globProblem, globToRegExp } from "../../src/engine/globs.ts";
import { extension } from "../../src/engine/languages.ts";
import { hasGeneratedMarker, isSubmodule } from "../../src/engine/marks.ts";
import { markMoved } from "../../src/engine/moved.ts";
import { parseDiff } from "../../src/engine/parse.ts";
import { group, rowAt } from "../../src/engine/pieces.ts";
import { isCode } from "../../src/engine/row-alarms.ts";
import { rustTestRows } from "../../src/engine/rust-tests.ts";
import { sensitiveTopic } from "../../src/engine/sensitive-topics.ts";
import { tally } from "../../src/engine/tally.ts";
import { BUCKETS } from "../../src/engine/types.ts";
import { markWhitespace } from "../../src/engine/whitespace.ts";
import {
	aDiffFile,
	aFileChange,
	changedRows,
	diffText,
	fileChanges,
	fileDiff,
	hunkOf,
	paths,
} from "../support/mothers/diffs.ts";
import { alarmIds } from "../support/mothers/reports.ts";
import { manySettings, someSettings } from "../support/mothers/settings.ts";
import { gen, property } from "../support/property.ts";

const changes = gen.list(fileChanges, 1, 5);
const oneChange = [aFileChange()];
const texts = gen.list(gen.word(/^[ -~]{0,30}$/), 0, 20);
const words = gen.word(/^[a-z]{1,10}$/);

property("a diff that was written is read back row by row", changes, oneChange, (written) => {
	const { files, problem } = parseDiff(diffText(written));
	expect(problem).toBeNull();
	expect(files.map(({ path }) => path)).toEqual(written.map(({ path }) => path));
	const signs = { add: "+", del: "-", ctx: " " };
	expect(files.map(({ hunks }) => hunks.flatMap(({ lines }) => lines.map((l) => signs[l.kind] + l.text)))).toEqual(
		written.map(({ rows }) => rows),
	);
});

property("a diff that is cut asks for a human", changes, oneChange, (written) => {
	const cut = diffText(written).split("\n").slice(0, -2).join("\n");
	expect(analyze(cut).verdict).toBe("human");
});

property("no text makes the analysis fall", gen.anyText(300), "diff --git a/a b/a", (text) => {
	expect(["human", "no-alarm"]).toContain(analyze(text).verdict);
});

property(
	"each changed line is in one bucket, and in production it counts or is noise",
	changes,
	oneChange,
	(written) => {
		const { buckets, effective, noise } = analyze(diffText(written));
		const sum = Object.values(buckets).reduce((lines, { added, deleted }) => lines + added + deleted, 0);
		expect(sum).toBe(changedRows(written).length);
		const counted = effective.added + effective.deleted + noise.comment + noise.moved + noise.whitespace;
		expect(counted).toBe(buckets.production.added + buckets.production.deleted);
	},
);

property(
	"the verdict follows the limit and the hard rules",
	gen.tuple(changes, manySettings),
	[[aFileChange({ path: "src/auth/login.ts" })], someSettings()],
	([written, settings]) => {
		const { alarms, score, verdict } = analyze(diffText(written), settings);
		const isAlarmed = alarms.some(({ weight }) => weight === "hard") || score >= settings.threshold;
		expect(verdict).toBe(isAlarmed ? "human" : "no-alarm");
	},
);

property(
	"a muted rule is silent and changes no other",
	gen.tuple(changes, manySettings),
	[[aFileChange({ path: "src/auth/login.ts" })], someSettings({ mutedAlarms: ["auth"] })],
	([written, { mutedAlarms }]) => {
		const silent = new Set(mutedAlarms.filter((id) => id !== "secret"));
		const all = alarmIds(analyze(diffText(written)));
		expect(alarmIds(analyze(diffText(written), someSettings({ mutedAlarms })))).toEqual(
			all.filter((id) => !silent.has(id)),
		);
	},
);

property(
	"a rule of the user decides the bucket",
	gen.tuple(paths, gen.either(...BUCKETS)),
	["dist/a.js", "docs"],
	(rule) => {
		const [glob, bucket] = rule;
		expect(pathClassifier([{ glob, bucket }])(glob)).toBe(bucket);
		expect(BUCKETS).toContain(pathClassifier()(glob));
	},
);

property(
	"a pattern with no wildcard fits only its own path",
	gen.tuple(paths, paths),
	["a.ts", "b.ts"],
	([one, other]) => {
		expect(globToRegExp(one).test(other)).toBe(one === other);
		expect(globToRegExp("**").test(one)).toBe(true);
		expect(globProblem(one)).toBe("");
		expect(globProblem(`/${one}`)).toContain(`Use ${one}`);
	},
);

property("a header gives back the path of its file", paths, "src/my file.ts", (path) => {
	expect(pathsInGitHeader(`diff --git a/${path} b/${path}`)).toEqual({ oldPath: path, path });
	expect(headerPath(`a/${path}\t`, "a/")).toBe(path);
});

property("a quoted path loses only its quotes", gen.word(/^[^"\\]{0,20}$/), "café.ts", (path) => {
	expect(unquote(`"${path}"`)).toBe(path);
});

property("the ending of a path is small and has no point", paths, "a/B.TS", (path) => {
	expect(extension(path)).toMatch(/^[a-z0-9]+$/);
});

property("a row of code is no comment, and each row gets one answer", texts, ["// why"], (rows) => {
	const marks = markComments("src/a.ts", hunkOf(rows));
	expect(marks).toHaveLength(rows.length);
	const opens = rows.some((row) => /\/\*|^\s*\*/.test(row));
	const wrong = rows.filter((row, at) => marks[at] && !row.trim().startsWith("//"));
	if (!opens) expect(wrong).toEqual([]);
});

property("new spaces before a row are only format", gen.tuple(words, gen.int(1, 8)), ["run", 2], ([word, more]) => {
	const { effective } = analyze(fileDiff("src/a.ts", [`-${word}();`, `+${" ".repeat(more)}${word}();`]));
	expect(effective).toEqual({ added: 0, deleted: 0 });
});

property("only blank rows are format where nothing was before", texts, [" ", "a"], (rows) => {
	const view = viewFile(aDiffFile({ hunks: [{ section: "", lines: hunkOf(rows) }] }), "production", false);
	const [lines = []] = view.hunks;
	markWhitespace("src/a.py", lines, []);
	for (const line of lines) if (!line.text.trim()) expect(line.noise).toBe("whitespace");
});

property(
	"a block that moves to another file is no production change",
	gen.list(words, 5, 10),
	["total", "of", "the", "whole", "invoice"],
	(names) => {
		const body = names.map((name, at) => `${name}${at}(${name});`);
		const { effective, noise } = analyze(
			fileDiff(
				"src/a.ts",
				body.map((row) => `-${row}`),
			) +
				fileDiff(
					"src/b.ts",
					body.map((row) => `+${row}`),
				),
		);
		expect(effective).toEqual({ added: 0, deleted: 0 });
		expect(noise.moved).toBe(2 * body.length);
	},
);

property("with nothing removed nothing has moved", texts, ["a"], (rows) => {
	const view = viewFile(aDiffFile({ hunks: [{ section: "", lines: hunkOf(rows) }] }), "production", false);
	markMoved([view]);
	expect(view.hunks.flat().some(({ noise }) => noise === "moved")).toBe(false);
});

property("the sum of the files is the sum of the buckets", changes, oneChange, (written) => {
	const views = parseDiff(diffText(written)).files.map((file) => viewFile(file, "production", false));
	const { buckets, files } = tally(views);
	expect(files.reduce((sum, { counts }) => sum + counts.added, 0)).toBe(
		Object.values(buckets).reduce((sum, { added }) => sum + added, 0),
	);
	expect(views.every(isCode)).toBe(true);
	for (const { evidence, matches } of raiseAlarms(views, tally(views).effective, 0))
		expect(evidence.length).toBeLessThanOrEqual(Math.min(3, matches));
});

property("a new row in a manifest is a new package only once", words, "zod", (name) => {
	const file = aDiffFile({ path: "package.json", hunks: [{ section: "", lines: hunkOf([`"x${name}": "^1.0.0",`]) }] });
	expect(readDependencies(file).added.map(([, found]) => found)).toEqual([`x${name}`]);
	expect(readDependencies({ ...file, path: "notes.txt" }).added).toEqual([]);
});

property("an exported name is found", words, "parse", (name) => {
	expect(exportedNames(`export const ${name} = 1;`)).toEqual([name]);
	expect(exportedNames(`export { a as ${name} };`)).toEqual([name]);
	expect(exportedNames(`const ${name} = 1;`)).toEqual([]);
});

property("a folder of tests is a side project with any file", paths, "a.ts", (path) => {
	expect(isSideProject(`tests/${path}`)).toBe(true);
});

property("a folder of sign-in is sensitive with any file but a style", paths, "a.ts", (path) => {
	expect(sensitiveTopic(`oauth/${path}`)).toBe(path.endsWith(".css") ? null : "auth");
});

property("a mark in the first ten rows makes a file generated", gen.int(1, 20), 10, (row) => {
	const rows = Array.from({ length: 20 }, (_, at) => (at + 1 === row ? "// @generated" : "run();"));
	const file = aDiffFile({ hunks: [{ section: "", lines: hunkOf(rows) }] });
	expect(hasGeneratedMarker(file)).toBe(row <= 10);
	expect(isSubmodule(file)).toBe(false);
});

property("rows outside a module of tests are production", gen.list(words, 1, 10), ["run"], (names) => {
	const rows = names.map((name) => `fn ${name}() {}`);
	expect(rustTestRows({ section: "", lines: hunkOf(rows) })).toEqual(rows.map(() => false));
	expect(rustTestRows({ section: "mod tests {", lines: hunkOf(rows) })).toEqual(rows.map(() => true));
});

property("a row or a group that is not there reads as empty", gen.int(0, 9), 3, (at) => {
	const rows = ["a", "b", "c"];
	expect(rowAt(rows, at)).toBe(rows.slice(at, at + 1).join(""));
	expect(group(/(a)(b)?/.exec("a"), at + 2)).toBe("");
	expect(group(/(a)(b)?/.exec("a"), 1)).toBe("a");
	expect(group(null, at)).toBe("");
});
