import { raiseAlarms } from "./alarms.ts";
import { classifyPath, hasGeneratedMarker, isSubmodule } from "./classify.ts";
import { markMoved, viewFile } from "./noise.ts";
import { parseDiff } from "./parse.ts";
import {
	BUCKETS,
	type Bucket,
	type Count,
	type Noise,
	type Report,
	type Settings,
} from "./types.ts";

export const DEFAULT_SETTINGS: Settings = {
	threshold: 6,
	paths: [],
	mutedAlarms: [],
};

export const UNMUTABLE: ReadonlySet<string> = new Set(["secret"]);

export function analyze(
	diff: string,
	settings: Settings = DEFAULT_SETTINGS,
	expectedFiles = 0,
): Report {
	const parsed = parseDiff(diff);
	let { problem } = parsed;
	if (!problem && parsed.files.length < expectedFiles)
		problem = `The diff has only ${parsed.files.length} of ${expectedFiles} files`;

	const views = parsed.files.map((file) => {
		if (isSubmodule(file)) return viewFile(file, "dependencies", false);
		const byPath = classifyPath(file.path, settings.paths);
		const selfDeclared = byPath === "production" && hasGeneratedMarker(file);
		return viewFile(file, selfDeclared ? "generated" : byPath, selfDeclared);
	});
	markMoved(views);

	const buckets = Object.fromEntries(
		BUCKETS.map((b) => [b, { added: 0, deleted: 0 }]),
	) as Record<Bucket, Count>;
	const effective: Count = { added: 0, deleted: 0 };
	const noise: Record<Noise, number> = { moved: 0, whitespace: 0, comment: 0 };

	const files = views.map((v) => {
		const counts: Count = { added: 0, deleted: 0 };
		let own = 0;
		for (const hunk of v.hunks)
			for (const l of hunk) {
				const side = l.kind === "add" ? "added" : "deleted";
				counts[side]++;
				buckets[l.bucket][side]++;
				if (l.bucket !== "production") continue;
				if (l.noise) noise[l.noise]++;
				else {
					effective[side]++;
					own++;
				}
			}
		const { path, status } = v.file;
		return { path, status, bucket: v.bucket, counts, effective: own };
	});

	const muted = new Set(
		settings.mutedAlarms.filter((id) => !UNMUTABLE.has(id)),
	);
	const alarms = raiseAlarms(views, effective, buckets.tests.added)
		.filter((a) => !muted.has(a.id))
		.sort((a, b) => rank(b.weight) - rank(a.weight));
	const score = alarms.reduce(
		(n, a) => n + (a.weight === "hard" ? 0 : a.weight),
		0,
	);
	const human =
		problem !== null ||
		score >= settings.threshold ||
		alarms.some((a) => a.weight === "hard");

	return {
		verdict: human ? "human" : "no-alarm",
		score,
		threshold: settings.threshold,
		alarms,
		files,
		buckets,
		effective,
		noise,
		problem,
	};
}

const rank = (w: "hard" | number) => (w === "hard" ? 100 : w);
