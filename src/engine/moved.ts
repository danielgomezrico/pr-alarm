import { extension, INDENTED } from "./languages.ts";
import type { FileView, Line } from "./types.ts";

const LEAST_MOVED_CHARACTERS = 20;

type Pool = Map<string, number>;
type KeyedLine = { line: Line; key: string };

const isLive = (line: Line): boolean => line.bucket === "production" && !line.noise;

function take(pool: Pool, key: string): boolean {
	const left = pool.get(key) ?? 0;
	if (left > 0) pool.set(key, left - 1);
	return left > 0;
}

function put(pool: Pool, key: string): void {
	pool.set(key, (pool.get(key) ?? 0) + 1);
}

function liveLines(view: FileView, kind: Line["kind"]): KeyedLine[][] {
	const isIndented = INDENTED.has(extension(view.file.path));
	return view.hunks.map((hunk) =>
		hunk
			.filter((line) => line.kind === kind && isLive(line))
			.map((line) => ({ line, key: isIndented ? line.text.trimEnd() : line.text.trim() })),
	);
}

export function markMoved(views: readonly FileView[]): void {
	const removed: Pool = new Map();
	for (const { key } of views.flatMap((view) => liveLines(view, "del").flat())) put(removed, key);
	if (!removed.size) return;

	const accepted: Pool = new Map();
	for (const hunk of views.flatMap((view) => liveLines(view, "add"))) markArrivals(hunk, removed, accepted);
	for (const { line, key } of views.flatMap((view) => liveLines(view, "del").flat()))
		if (take(accepted, key)) line.noise = "moved";
}

function markArrivals(hunk: readonly KeyedLine[], removed: Pool, accepted: Pool): void {
	let run: KeyedLine[] = [];
	const settle = () => {
		const letters = run.reduce((sum, { key }) => sum + key.replace(/[^\p{L}\p{N}]/gu, "").length, 0);
		const hasMoved = letters >= LEAST_MOVED_CHARACTERS;
		for (const { line, key } of run) {
			if (hasMoved) line.noise = "moved";
			put(hasMoved ? accepted : removed, key);
		}
		run = [];
	};
	for (const row of hunk) {
		if (take(removed, row.key)) run.push(row);
		else settle();
	}
	settle();
}
