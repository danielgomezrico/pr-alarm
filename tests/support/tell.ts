import * as rowPatterns from "../../src/engine/alarm-patterns.ts";
import { analyze } from "../../src/engine/analyze.ts";
import { isSideProject, pathClassifier } from "../../src/engine/classify.ts";
import { markComments } from "../../src/engine/comments.ts";
import { readDependencies } from "../../src/engine/dependencies.ts";
import { exportedNames } from "../../src/engine/exported-names.ts";
import { headerPath, pathsInGitHeader, unquote } from "../../src/engine/git-paths.ts";
import { parseDiff } from "../../src/engine/parse.ts";
import * as pathPatterns from "../../src/engine/path-patterns.ts";
import { sensitiveTopic } from "../../src/engine/sensitive-topics.ts";
import type { Alarm, DiffLine, Hunk } from "../../src/engine/types.ts";
import { fileDiff } from "./mothers/diffs.ts";

interface Rows {
	path: string;
	rows: string[];
	section?: string;
}
interface Change extends Rows {
	status?: "added" | "deleted";
}

const KINDS: Record<string, DiffLine["kind"]> = { "+": "add", "-": "del", " ": "ctx" };
const linesOf = (rows: readonly string[]): DiffLine[] =>
	rows.map((row, at) => ({ kind: KINDS[row.charAt(0)] ?? "ctx", line: at + 1, text: row.slice(1) }));

const matching = (patterns: object, text: string): string =>
	Object.entries(patterns)
		.filter(([, pattern]) => pattern instanceof RegExp && pattern.test(text))
		.map(([name]) => name)
		.sort()
		.join(" ");

const alarmText = ({ id, weight, matches, evidence }: Alarm): string => {
	const places = evidence.map(({ path, side = "", line = "", detail }) =>
		[`${path}${side && ":"}${side}${line}`, detail].filter(Boolean).join(" "),
	);
	return `${id} ${weight} x${matches}${places.length ? ` (${places.join(", ")})` : ""}`;
};

function reportText(changes: readonly Change[]): string {
	const diff = changes.map(({ path, rows, ...options }) => fileDiff(path, rows, options)).join("");
	const { alarms, buckets, effective, files, noise, problem, score, verdict } = analyze(diff);
	return [
		`${verdict} ${score}`,
		...alarms.map(alarmText),
		...alarms.map(({ title }) => title).filter((title) => /\d/.test(title)),
		...Object.entries(buckets)
			.filter(([, { added, deleted }]) => added + deleted)
			.map(([bucket, { added, deleted }]) => `${bucket} +${added} -${deleted}`),
		`counted +${effective.added} -${effective.deleted}`,
		...Object.entries(noise)
			.filter(([, rows]) => rows)
			.map(([name, rows]) => `${name} ${rows}`),
		...files.map((file) => `${file.path} ${file.status} ${file.bucket} ${file.effective}`),
		...(problem ? [problem] : []),
	].join("; ");
}

const hunkText = ({ section, lines }: Hunk): string =>
	` [${section}]${lines.map(({ kind, line, text }) => ` ${kind}${line}:${text}`).join("")}`;

function diffText(text: string): string {
	const { files, problem } = parseDiff(text);
	const all = files.map(
		(file) =>
			`${file.oldPath} > ${file.path} ${file.status}${file.binary ? " binary" : ""}${file.hunks.map(hunkText).join("")}`,
	);
	return [...all, ...(problem ? [problem] : [])].join("; ");
}

function dependencyText({ path, rows, section = "" }: Rows): string {
	const file = { path, oldPath: path, status: "modified" as const, binary: false };
	const { added, known } = readDependencies({ ...file, hunks: [{ section, lines: linesOf(rows) }] });
	return `${added.map(([{ line }, name]) => `${line}:${name}`).join(" ")} | ${[...known].join(" ")}`;
}

const bucketOf = pathClassifier();

export const tell = {
	paths: (path: string) =>
		[bucketOf(path), isSideProject(path) && "side project", sensitiveTopic(path)].filter(Boolean).join(", "),
	pathPatterns: (path: string) => matching(pathPatterns, path),
	rowPatterns: (row: string) => matching(rowPatterns, row),
	names: (row: string) => exportedNames(row).join(","),
	headers: (row: string) => {
		const { oldPath, path } = pathsInGitHeader(`diff --git ${row}`);
		return [oldPath, path, headerPath(row, "b/"), unquote(row)].join(" | ");
	},
	dependencies: dependencyText,
	comments: ({ path, rows }: Rows) =>
		markComments(path, linesOf(rows))
			.map((isComment) => (isComment ? "c" : "."))
			.join(""),
	changes: reportText,
	diffs: diffText,
};
