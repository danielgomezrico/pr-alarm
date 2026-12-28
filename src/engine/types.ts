export const BUCKETS = [
	"production",
	"tests",
	"examples",
	"docs",
	"specs",
	"generated",
	"third-party",
	"dependencies",
	"infra",
	"schema",
	"config",
	"agents",
	"assets",
] as const;

export type Bucket = (typeof BUCKETS)[number];

export type LineKind = "add" | "del" | "ctx";

export interface DiffLine {
	kind: LineKind;
	text: string;
	/** Line number in the new file for add/ctx, in the old file for del. */
	line: number;
}

export interface Hunk {
	section: string;
	lines: DiffLine[];
}

export type FileStatus = "added" | "deleted" | "renamed" | "modified";

export interface DiffFile {
	path: string;
	oldPath: string;
	status: FileStatus;
	binary: boolean;
	hunks: Hunk[];
}

export interface ParsedDiff {
	files: DiffFile[];
	/** Reason the diff cannot be trusted as complete, or null. */
	problem: string | null;
}

export type Noise = "moved" | "whitespace" | "comment";

export interface Count {
	added: number;
	deleted: number;
}

export interface Evidence {
	path: string;
	line?: number;
	side?: "L" | "R";
	detail?: string;
}

export interface Alarm {
	id: string;
	title: string;
	/** "hard" forces a human review; a number adds to the soft score. */
	weight: "hard" | number;
	evidence: Evidence[];
	/** Total matches, which can exceed the evidence kept. */
	matches: number;
}

export interface FileReport {
	path: string;
	status: FileStatus;
	bucket: Bucket;
	counts: Count;
	/** Production lines left after noise is removed. */
	effective: number;
}

export type Verdict = "human" | "no-alarm";

export interface Report {
	verdict: Verdict;
	score: number;
	threshold: number;
	alarms: Alarm[];
	files: FileReport[];
	buckets: Record<Bucket, Count>;
	effective: Count;
	noise: Record<Noise, number>;
	problem: string | null;
}

export interface PathOverride {
	glob: string;
	bucket: Bucket;
}

export interface Settings {
	threshold: number;
	paths: PathOverride[];
	mutedAlarms: string[];
}
