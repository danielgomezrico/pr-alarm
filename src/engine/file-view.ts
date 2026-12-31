import { markComments } from "./comments.ts";
import { rustTestRows } from "./rust-tests.ts";
import type { Bucket, DiffFile, FileView, Hunk, Line } from "./types.ts";
import { markWhitespace } from "./whitespace.ts";

const NOISE_UNUSED = new Set<Bucket>(["generated", "third-party", "examples", "assets", "tests", "docs", "specs"]);

export function viewFile(file: DiffFile, bucket: Bucket, selfDeclared: boolean): FileView {
	const hasRustTests = bucket === "production" && file.path.endsWith(".rs");
	const readsNoise = selfDeclared || !NOISE_UNUSED.has(bucket);
	const hunks = file.hunks.map((hunk) => {
		const comments = readsNoise ? markComments(file.path, hunk.lines) : [];
		const tests = hasRustTests ? rustTestRows(hunk) : [];
		const blocks = changedBlocks(hunk, (at) => ({
			bucket: tests[at] ? "tests" : bucket,
			noise: comments[at] ? "comment" : null,
		}));
		const changed = blocks.flat();
		if (readsNoise) markWhitespace(file.path, changed, blocks);
		return changed;
	});
	return { file, bucket, selfDeclared, hunks };
}

function changedBlocks(hunk: Hunk, factsOf: (at: number) => Pick<Line, "bucket" | "noise">): Line[][] {
	const blocks: Line[][] = [];
	let block: Line[] = [];
	for (const [at, row] of hunk.lines.entries()) {
		if (row.kind === "ctx") block = [];
		else {
			if (!block.length) blocks.push(block);
			block.push({ ...row, ...factsOf(at) });
		}
	}
	return blocks;
}
