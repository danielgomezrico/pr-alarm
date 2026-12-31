import { raiseAlarms } from "./alarms.ts";
import { pathClassifier } from "./classify.ts";
import { viewFile } from "./file-view.ts";
import { hasGeneratedMarker, isSubmodule } from "./marks.ts";
import { markMoved } from "./moved.ts";
import { parseDiff } from "./parse.ts";
import { tally } from "./tally.ts";
import type { Alarm, Bucket, DiffFile, FileView, ParsedDiff, Report, Settings } from "./types.ts";

export const DEFAULT_SETTINGS: Settings = {
	threshold: 6,
	paths: [],
	mutedAlarms: [],
};

export const UNMUTABLE: ReadonlySet<string> = new Set(["secret"]);

const ABOVE_ALL_POINTS = 100;

export const analyze = (diff: string, settings: Settings = DEFAULT_SETTINGS, expectedFiles = 0): Report =>
	judge(parseDiff(diff), settings, expectedFiles);

export const reportUnread = (reason: string, settings: Settings): Report =>
	judge({ files: [], problem: reason }, settings, 0);

function judge(parsed: ParsedDiff, settings: Settings, expectedFiles: number): Report {
	const problem = problemOf(parsed, expectedFiles);
	const bucketOf = pathClassifier(settings.paths);
	const views = parsed.files.map((file) => viewOf(file, bucketOf));
	markMoved(views);
	const sums = tally(views);
	const alarms = audible(raiseAlarms(views, sums.effective, sums.buckets.tests.added), settings);
	const score = alarms.reduce((sum, { weight }) => sum + (weight === "hard" ? 0 : weight), 0);
	const needsHuman = problem !== null || score >= settings.threshold || alarms.some(({ weight }) => weight === "hard");
	return {
		verdict: needsHuman ? "human" : "no-alarm",
		score,
		threshold: settings.threshold,
		alarms,
		...sums,
		problem,
	};
}

function problemOf({ files, problem }: ParsedDiff, expectedFiles: number): string | null {
	if (problem || files.length >= expectedFiles) return problem;
	return `The diff has only ${files.length} of ${expectedFiles} files`;
}

function viewOf(file: DiffFile, bucketOf: (path: string) => Bucket): FileView {
	if (isSubmodule(file)) return viewFile(file, "dependencies", false);
	const byPath = bucketOf(file.path);
	const selfDeclared = byPath === "production" && hasGeneratedMarker(file);
	return viewFile(file, selfDeclared ? "generated" : byPath, selfDeclared);
}

function audible(alarms: readonly Alarm[], { mutedAlarms }: Settings): Alarm[] {
	const muted = new Set(mutedAlarms.filter((id) => !UNMUTABLE.has(id)));
	return alarms.filter(({ id }) => !muted.has(id)).sort((a, b) => rank(b.weight) - rank(a.weight));
}

const rank = (weight: Alarm["weight"]): number => (weight === "hard" ? ABOVE_ALL_POINTS : weight);
