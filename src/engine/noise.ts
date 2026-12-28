import type { Bucket, DiffFile, DiffLine, Noise } from "./types.ts";

export interface Line extends DiffLine {
	bucket: Bucket;
	noise: Noise | null;
}

export interface FileView {
	file: DiffFile;
	bucket: Bucket;
	/** Generated only because the file says so, not because of its path. */
	selfDeclared: boolean;
	/** Changed lines only, grouped by hunk. */
	hunks: Line[][];
}

const extension = (path: string) =>
	/\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase() ?? "";

const words = (s: string) => new Set(s.split(" "));
const SLASH = words(
	"js jsx ts tsx mjs cjs mts cts java kt kts scala groovy gradle go rs c h cc cpp hpp cs swift dart php m mm proto css scss less sol zig vue svelte prisma jsonc json5",
);
const HASH = words(
	"py rb sh bash zsh fish yml yaml toml r pl ex exs tf hcl conf cfg ini properties graphql gql mk php",
);
const DASH = words("sql lua hs elm");
const MARKUP = words("html xml vue svelte plist");
const INDENTED = words(
	"py yml yaml pug haml slim coffee nim fs fsx hs elm sass gd mk",
);
const HASH_FILE = /(^|\/)(Dockerfile|Makefile|justfile|CODEOWNERS|Gemfile)/;

const DIRECTIVE =
	/@ts-|eslint|biome-|prettier-ignore|noqa|nosec|NOSONAR|type:\s*ignore|pylint|rubocop|pragma|go:|\+build|istanbul|c8 ignore|v8 ignore|ignore(_for_file)?:|noinspection|nolint|^\s*#!|webpack\w+:|@vite-ignore|syntax=/i;

export function markComments(path: string, hunk: DiffLine[]): boolean[] {
	const ext = extension(path);
	const slash = SLASH.has(ext);
	const hash = HASH.has(ext) || HASH_FILE.test(path);
	const dash = DASH.has(ext);
	const markup = MARKUP.has(ext);
	const marks = new Array<boolean>(hunk.length).fill(false);
	if (!slash && !hash && !dash && !markup) return marks;

	let closer: string | null = null;
	for (let i = 0; i < hunk.length; i++) {
		const raw = hunk[i]?.text ?? "";
		const t = raw.trim();
		if (!t) continue;
		if (closer) {
			const end = t.indexOf(closer);
			marks[i] = end < 0 || end + closer.length === t.length;
			if (end >= 0) closer = null;
			continue;
		}
		const open =
			(slash || dash) && t.startsWith("/*")
				? "*/"
				: markup && t.startsWith("<!--")
					? "-->"
					: null;
		if (open) {
			const end = t.indexOf(open, 2);
			marks[i] = end < 0 || end + open.length === t.length;
			if (end < 0) closer = open;
		} else if (
			(slash && t.startsWith("//")) ||
			(hash && t.startsWith("#")) ||
			(dash && t.startsWith("--"))
		)
			marks[i] = true;
		else if (slash && t.startsWith("*") && closesComment(hunk, i))
			marks[i] = true;
	}
	for (let i = 0; i < hunk.length; i++)
		if (marks[i] && DIRECTIVE.test(hunk[i]?.text ?? "")) marks[i] = false;
	return marks;
}

/** A hunk can start inside a block comment; "*" rows count only if they run down to its end. */
function closesComment(hunk: DiffLine[], from: number): boolean {
	for (let i = from; i < hunk.length; i++) {
		const t = hunk[i]?.text.trim() ?? "";
		if (!t.startsWith("*")) return false;
		if (t.endsWith("*/")) return true;
	}
	return false;
}

const QUOTE = /["'`]/;
const squash = (s: string) =>
	QUOTE.test(s)
		? s.replace(
				/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\s+/g,
				(t) => (/^\s/.test(t) ? "" : t),
			)
		: s.replace(/\s+/g, "");

function markWhitespace(path: string, hunk: Line[], blocks: Line[][]): void {
	for (const l of hunk) if (!l.text.trim()) l.noise = "whitespace";
	if (INDENTED.has(extension(path))) return;
	for (const block of blocks) {
		const live = block.filter((l) => !l.noise);
		const pool = new Map<string, Line[]>();
		const adds: [Line, string][] = [];
		let before = "";
		let after = "";
		for (const l of live) {
			const key = squash(l.text);
			if (l.kind === "add") {
				adds.push([l, key]);
				after += key;
				continue;
			}
			before += key;
			const same = pool.get(key);
			if (same) same.push(l);
			else pool.set(key, [l]);
		}
		if (!before || !after) continue;
		if (before === after) {
			for (const l of live) l.noise = "whitespace";
			continue;
		}
		for (const [a, key] of adds) {
			const twin = pool.get(key);
			const d = twin?.at(-1);
			if (!d || d.text === a.text) continue;
			twin?.pop();
			a.noise = "whitespace";
			d.noise = "whitespace";
		}
	}
}

/** Buckets where nothing downstream reads noise, so finding it is wasted work. */
const NOISE_UNUSED = new Set<Bucket>([
	"generated",
	"assets",
	"tests",
	"docs",
	"specs",
]);

/** Splits a file into changed lines with a bucket each and local noise marked. */
export function viewFile(
	file: DiffFile,
	bucket: Bucket,
	selfDeclared: boolean,
): FileView {
	const rust = bucket === "production" && file.path.endsWith(".rs");
	const inspect = selfDeclared || !NOISE_UNUSED.has(bucket);
	const hunks = file.hunks.map((h) => {
		const comments = inspect ? markComments(file.path, h.lines) : [];
		const inTests = rust ? rustTestRows(h.section, h.lines) : null;
		const changed: Line[] = [];
		const blocks: Line[][] = [];
		let block: Line[] | null = null;
		h.lines.forEach((l, i) => {
			if (l.kind === "ctx") {
				block = null;
				return;
			}
			const line: Line = {
				kind: l.kind,
				text: l.text,
				line: l.line,
				bucket: inTests?.[i] ? "tests" : bucket,
				noise: comments[i] ? "comment" : null,
			};
			changed.push(line);
			if (!block) {
				block = [];
				blocks.push(block);
			}
			block.push(line);
		});
		if (inspect) markWhitespace(file.path, changed, blocks);
		return changed;
	});
	return { file, bucket, selfDeclared, hunks };
}

function rustTestRows(section: string, rows: DiffLine[]): boolean[] {
	let inside = /\bmod\s+tests?\b/.test(section);
	let armed = -1;
	return rows.map((r, i) => {
		if (inside) {
			if (/^\}/.test(r.text)) {
				inside = false;
				return true;
			}
			return true;
		}
		if (/^\s*#\[cfg\(test\)\]/.test(r.text)) {
			armed = i;
			return /^\s*(pub\s+)?mod\s/.test(rows[i + 1]?.text ?? "");
		}
		if (armed === i - 1 && /^\s*(pub\s+)?mod\s/.test(r.text)) {
			inside = !r.text.trim().endsWith(";");
			return true;
		}
		return false;
	});
}

const MIN_MOVED_CHARS = 20;

/** Marks production blocks that left one place and reappeared in another. */
export function markMoved(views: FileView[]): void {
	const removed = new Map<string, number>();
	const keyOf = (path: string, l: Line) =>
		INDENTED.has(extension(path)) ? l.text.trimEnd() : l.text.trim();
	const live = (l: Line) => l.bucket === "production" && !l.noise;

	for (const v of views)
		for (const h of v.hunks)
			for (const l of h)
				if (l.kind === "del" && live(l)) {
					const k = keyOf(v.file.path, l);
					removed.set(k, (removed.get(k) ?? 0) + 1);
				}
	if (!removed.size) return;

	const accepted = new Map<string, number>();
	for (const v of views)
		for (const h of v.hunks) {
			let run: { line: Line; key: string }[] = [];
			const flush = () => {
				const chars = run.reduce(
					(n, r) => n + r.key.replace(/[^\p{L}\p{N}]/gu, "").length,
					0,
				);
				const moved = chars >= MIN_MOVED_CHARS;
				for (const r of run) {
					if (moved) {
						r.line.noise = "moved";
						accepted.set(r.key, (accepted.get(r.key) ?? 0) + 1);
					} else removed.set(r.key, (removed.get(r.key) ?? 0) + 1);
				}
				run = [];
			};
			for (const l of h) {
				if (l.kind !== "add" || !live(l)) continue;
				const key = keyOf(v.file.path, l);
				const left = removed.get(key) ?? 0;
				if (left > 0) {
					removed.set(key, left - 1);
					run.push({ line: l, key });
				} else flush();
			}
			flush();
		}

	for (const v of views)
		for (const h of v.hunks)
			for (const l of h) {
				if (l.kind !== "del" || !live(l)) continue;
				const key = keyOf(v.file.path, l);
				const left = accepted.get(key) ?? 0;
				if (!left) continue;
				accepted.set(key, left - 1);
				l.noise = "moved";
			}
}
